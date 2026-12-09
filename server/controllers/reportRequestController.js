import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../config/database.js'
import { resourceModel } from '../models/resourceModel.js'

const uploadDirectory = fileURLToPath(new URL('../private-reports/', import.meta.url))
const reportTypes = new Set(['CT', 'MRI', 'X-ray', 'Blood report', 'Billing'])

function patientIdNumber(user) {
  return Number(String(user.patientId || '').replace(/^PT-/, ''))
}

function canHandle(user, request) {
  if (user.role === 'Patient') return String(user.patientId) === String(request.patientId)
  if (request.reportType === 'Billing') return user.role === 'Administrator' || user.role === 'Billing manager'
  return user.role === 'Administrator' || user.role === 'Receptionist'
}

async function getRequest(id) {
  return resourceModel.findById('reportRequests', id)
}

async function setStatus(record, statusName, extra = {}) {
  const [[status]] = await pool.execute('SELECT id FROM statuses WHERE name = ? LIMIT 1', [statusName])
  if (!status) throw new Error(`Missing status configuration: ${statusName}`)
  const fields = Object.entries(extra).map(([field, value]) => `\`${field}\` = ?`)
  const values = Object.values(extra)
  await pool.execute(
    `UPDATE report_requests SET status_id = ?${fields.length ? `, ${fields.join(', ')}` : ''} WHERE id = ?`,
    [status.id, ...values, Number(String(record.id).replace(/^RR-/, ''))],
  )
  return resourceModel.findById('reportRequests', record.id)
}

export const reportRequestController = {
  async approve(req, res, next) {
    try {
      const request = await getRequest(req.params.id)
      if (!request) return res.status(404).json({ error: 'Report request not found' })
      if (req.user.role === 'Patient' || !canHandle(req.user, request)) return res.status(403).json({ error: 'You cannot approve this report request' })
      if (request.status !== 'Requested') return res.status(409).json({ error: 'Only requested reports can be approved' })
      res.json(await setStatus(request, 'Approved'))
    } catch (error) {
      next(error)
    }
  },

  async uploadPdf(req, res, next) {
    try {
      const request = await getRequest(req.params.id)
      if (!request) return res.status(404).json({ error: 'Report request not found' })
      if (req.user.role === 'Patient' || !canHandle(req.user, request)) return res.status(403).json({ error: 'You cannot submit a file for this report request' })
      if (!['Approved', 'In progress'].includes(request.status)) return res.status(409).json({ error: 'Approve the request before submitting its PDF' })

      const encoded = String(req.body?.pdfBase64 || '').replace(/^data:application\/pdf;base64,/i, '')
      if (!encoded || encoded.length > 14_000_000) return res.status(400).json({ error: 'PDF is required and must be 10 MB or smaller' })
      const buffer = Buffer.from(encoded, 'base64')
      if (buffer.length > 10 * 1024 * 1024 || buffer.subarray(0, 5).toString() !== '%PDF-') {
        return res.status(400).json({ error: 'Uploaded file must be a valid PDF no larger than 10 MB' })
      }

      await mkdir(uploadDirectory, { recursive: true })
      const filename = `${randomUUID()}.pdf`
      await writeFile(path.join(uploadDirectory, filename), buffer, { flag: 'wx' })
      const updated = await setStatus(request, 'Ready', { pdf_file_name: filename })
      res.json(updated)
    } catch (error) {
      next(error)
    }
  },

  async downloadPdf(req, res, next) {
    try {
      const request = await getRequest(req.params.id)
      if (!request || !request.pdfFileName) return res.status(404).json({ error: 'Report PDF not found' })
      if (!canHandle(req.user, request)) return res.status(403).json({ error: 'You cannot view this report' })
      const filePath = path.join(uploadDirectory, path.basename(request.pdfFileName))
      const pdf = await readFile(filePath)
      res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${request.reportType}-${request.id}.pdf"`, 'X-Content-Type-Options': 'nosniff' })
      res.send(pdf)
    } catch (error) {
      if (error.code === 'ENOENT') return res.status(404).json({ error: 'Report PDF is no longer available' })
      next(error)
    }
  },

  async close(req, res, next) {
    try {
      const request = await getRequest(req.params.id)
      if (!request) return res.status(404).json({ error: 'Report request not found' })
      if (!canHandle(req.user, request)) return res.status(403).json({ error: 'You cannot close this report request' })
      if (request.status === 'Closed') return res.json(request)
      res.json(await setStatus(request, 'Closed'))
    } catch (error) {
      next(error)
    }
  },

  async remove(req, res, next) {
    try {
      const request = await getRequest(req.params.id)
      if (!request) return res.status(404).json({ error: 'Report request not found' })
      if (req.user.role === 'Patient' || !canHandle(req.user, request)) return res.status(403).json({ error: 'You cannot delete this report request' })
      if (request.pdfFileName) {
        try { await unlink(path.join(uploadDirectory, path.basename(request.pdfFileName))) } catch (error) {
          if (error.code !== 'ENOENT') throw error
        }
      }
      await resourceModel.delete('reportRequests', request.id)
      res.status(204).end()
    } catch (error) {
      next(error)
    }
  },
}