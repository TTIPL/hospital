import { resourceModel } from '../models/resourceModel.js'
import { sendAppointmentBookedMessage } from '../integrations/whatsappService.js'
import { pool } from '../config/database.js'
import { hashPassword } from '../services/authService.js'

function formatAppointmentSlot(value) {
  const match = /^(\d{2}):00-(\d{2}):00$/.exec(value || '')
  if (!match) return value
  const formatHour = (text) => {
    const hour = Number(text) % 24
    return `${String(hour % 12 || 12).padStart(2, '0')}:00 ${hour < 12 ? 'am' : 'pm'}`
  }
  return `${formatHour(match[1])} - ${formatHour(match[2])}`
}

export function createResourceController(resource) {
  return {
    async list(_req, res, next) {
      try {
        const req = _req
        if (req.user.role === 'Patient' && !['doctors', 'appointments', 'consultations', 'reportRequests', 'queries'].includes(resource)) {
          return res.status(403).json({ error: 'This section is not available to patient accounts' })
        }
        if (req.user.role === 'Doctor' && !['appointments', 'consultations', 'prescriptions', 'reports'].includes(resource)) {
          return res.status(403).json({ error: 'This section is not available to doctor accounts' })
        }
        if (req.user.role === 'Doctor' && !req.user.doctorId) return res.status(403).json({ error: 'This doctor account is not linked to a doctor profile' })
        let records = await resourceModel.findAll(
          resource,
          req.user.role === 'Patient' ? req.user.patientId : null,
          req.user.role === 'Doctor' ? req.user.doctorId : null,
        )
        if (resource === 'reportRequests' && req.user.role !== 'Patient') {
          if (req.user.role === 'Billing manager') records = records.filter((record) => record.reportType === 'Billing')
          else if (req.user.role === 'Receptionist') records = records.filter((record) => record.reportType !== 'Billing')
          else if (req.user.role !== 'Administrator') return res.status(403).json({ error: 'This report queue is not available to your role' })
        }
        res.json(records)
      } catch (error) {
        next(error)
      }
    },

    async get(req, res, next) {
      try {
        if (req.user.role === 'Patient') return res.status(403).json({ error: 'Patient accounts cannot access individual records here' })
        if (req.user.role === 'Doctor') return res.status(403).json({ error: 'Doctor accounts cannot access individual records here' })
        const record = await resourceModel.findById(resource, req.params.id)
        if (!record) return res.status(404).json({ error: 'Record not found' })
        res.json(record)
      } catch (error) {
        next(error)
      }
    },

    async create(req, res, next) {
      try {
        if (req.user.role === 'Patient' && !['appointments', 'reportRequests', 'queries'].includes(resource)) {
          return res.status(403).json({ error: 'This action is not available to patient accounts' })
        }
        if (req.user.role === 'Doctor' && !['consultations', 'prescriptions'].includes(resource)) {
          return res.status(403).json({ error: 'Doctors may only add consultations and prescriptions' })
        }
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length === 0) {
          return res.status(400).json({ error: 'Request body must contain record fields' })
        }
        const { password, ...recordBody } = req.body
        if (resource === 'users' && (!password || String(password).length < 8)) {
          return res.status(400).json({ error: 'A password of at least 8 characters is required for a new user' })
        }
        const input = req.user.role === 'Patient'
          ? { ...recordBody, patientId: req.user.patientId }
          : recordBody
        if (req.user.role === 'Doctor') {
          if (!req.user.doctorId) return res.status(403).json({ error: 'This doctor account is not linked to a doctor profile' })
          input.doctorId = req.user.doctorId
        }
        if (resource === 'reportRequests') {
          const validReportTypes = ['CT', 'MRI', 'X-ray', 'Blood report', 'Billing']
          if (!validReportTypes.includes(input.reportType)) return res.status(400).json({ error: 'Select a valid report type' })
          if (input.dateFrom && input.dateTo && input.dateFrom > input.dateTo) return res.status(400).json({ error: 'From date must be on or before To date' })
          const assignedRoleName = input.reportType === 'Billing' ? 'Billing manager' : 'Receptionist'
          const [[assignedRole]] = await pool.execute('SELECT id FROM roles WHERE name = ? LIMIT 1', [assignedRoleName])
          if (!assignedRole) return res.status(500).json({ error: 'Report routing role is not configured' })
          input.assignedRoleId = assignedRole.id
        }
        if (req.user.role === 'Patient' && ['reportRequests', 'queries'].includes(resource)) {
          const initialStatus = resource === 'reportRequests' ? 'Requested' : 'Open'
          const [[status]] = await pool.execute('SELECT id FROM statuses WHERE name = ? LIMIT 1', [initialStatus])
          input.statusId = status?.id
          if (resource === 'queries') input.created = new Date().toISOString().slice(0, 10)
        }
        const record = await resourceModel.create(resource, input)
        if (resource === 'users' && password) {
          await resourceModel.setPassword(resource, record.id, await hashPassword(password))
        }
        if (resource !== 'appointments') return res.status(201).json(record)

        const doctor = await resourceModel.findById('doctors', record.doctorId)
        let whatsapp = { sent: false, reason: 'Doctor not found' }
        if (doctor) {
          try {
            whatsapp = await sendAppointmentBookedMessage({ doctor, patient: record.patient, date: record.date, time: formatAppointmentSlot(record.time) })
          } catch (error) {
            whatsapp = { sent: false, reason: error.name === 'TimeoutError' ? 'WhatsApp request timed out' : 'WhatsApp delivery failed' }
          }
        }
        res.status(201).json({ ...record, whatsapp })
      } catch (error) {
        next(error)
      }
    },

    async update(req, res, next) {
      try {
        if (req.user.role === 'Patient') return res.status(403).json({ error: 'Patient accounts cannot edit these records' })
        if (req.user.role === 'Doctor') return res.status(403).json({ error: 'Doctor accounts cannot edit records' })
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length === 0) {
          return res.status(400).json({ error: 'Request body must contain record fields' })
        }
        const { password, ...recordBody } = req.body
        if (resource === 'users' && password && String(password).length < 8) {
          return res.status(400).json({ error: 'Password must be at least 8 characters' })
        }
        const record = await resourceModel.update(resource, req.params.id, recordBody)
        if (!record) return res.status(404).json({ error: 'Record not found' })
        if (resource === 'users' && password) {
          await resourceModel.setPassword(resource, record.id, await hashPassword(password))
        }
        res.json(record)
      } catch (error) {
        next(error)
      }
    },

    async remove(req, res, next) {
      try {
        if (req.user.role === 'Patient') return res.status(403).json({ error: 'Patient accounts cannot delete records' })
        if (req.user.role === 'Doctor') return res.status(403).json({ error: 'Doctor accounts cannot delete records' })
        const removed = await resourceModel.delete(resource, req.params.id)
        if (!removed) return res.status(404).json({ error: 'Record not found' })
        res.status(204).end()
      } catch (error) {
        next(error)
      }
    },
  }
}