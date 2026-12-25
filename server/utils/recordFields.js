import { columnName, modules } from '../config/modules.js'

function formatSqlDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function normalizeDate(value) {
  if (!value) return null
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text

  const today = new Date()
  if (/^today\b/i.test(text)) return formatSqlDate(today)
  if (/^yesterday\b/i.test(text)) {
    today.setDate(today.getDate() - 1)
    return formatSqlDate(today)
  }

  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? null : formatSqlDate(parsed)
}

function normalizeValue(definition, value) {
  if (value === undefined || value === null || value === '') return null
  if (definition.relation) {
    const text = String(value)
    if (definition.relation.resource) {
      const { prefix } = modules[definition.relation.resource]
      const match = new RegExp(`^${prefix}-(\\d+)$`).exec(text)
      const id = Number(match ? match[1] : text)
      return Number.isSafeInteger(id) && id > 0 ? id : null
    }
    const id = Number(text)
    return Number.isSafeInteger(id) && id > 0 ? id : null
  }
  if (definition.kind === 'date') return normalizeDate(value)
  if (definition.kind === 'integer') {
    const number = Number(value)
    return Number.isInteger(number) ? number : null
  }
  if (definition.kind === 'decimal') {
    const number = Number(String(value).replace(/[^\d.-]/g, ''))
    return Number.isFinite(number) ? number : null
  }
  return String(value)
}

export function toDatabaseRecord(resource, record) {
  const module = modules[resource]
  return Object.fromEntries(Object.entries(module.fields).map(([field, definition]) => [
    columnName(field, definition),
    normalizeValue(definition, record[field]),
  ]))
}

export function fromDatabaseRow(resource, row) {
  const module = modules[resource]
  const fields = {}
  for (const [field, definition] of Object.entries(module.fields)) {
    fields[field] = row[field] ?? row[columnName(field, definition)] ?? null
    if (!definition.relation) continue
    if (definition.relation.resource && fields[field] !== null) {
      const { prefix } = modules[definition.relation.resource]
      fields[field] = `${prefix}-${String(fields[field]).padStart(4, '0')}`
    }
    fields[definition.relation.displayField] = row[definition.relation.displayField] ?? null
  }

  if (resource === 'billing' && fields.amount !== null && fields.amount !== undefined) {
    fields.amount = `$${Number(fields.amount).toFixed(2)}`
  }

  return {
    id: `${module.prefix}-${String(row.id).padStart(4, '0')}`,
    ...fields,
    ...(resource === 'appointments' ? { patientPhone: row.patientPhone ?? null } : {}),
  }
}