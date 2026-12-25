import { pool } from '../config/database.js'
import { columnName, lookupTables, modules } from '../config/modules.js'
import { fromDatabaseRow, toDatabaseRecord } from '../utils/recordFields.js'
import { normalizeMobileNumber, normalizePatientPhone } from '../utils/mobileNumber.js'

function getModule(resource) {
  const config = modules[resource]
  if (!config) throw new Error(`Unknown resource: ${resource}`)
  return config
}

function parseId(resource, id) {
  const { prefix } = getModule(resource)
  const match = new RegExp(`^${prefix}-(\\d+)$`).exec(String(id))
  const parsed = Number(match ? match[1] : id)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

function selectClause(resource) {
  const config = getModule(resource)
  const selections = ['record.id AS id']
  const joins = []

  for (const [field, definition] of Object.entries(config.fields)) {
    const column = columnName(field, definition)
    selections.push(`record.\`${column}\` AS \`${field}\``)
    if (!definition.relation) continue
    const alias = `related_${field}`
    joins.push(`LEFT JOIN \`${definition.relation.table}\` AS \`${alias}\` ON record.\`${column}\` = \`${alias}\`.id`)
    selections.push(`\`${alias}\`.\`${definition.relation.labelColumn || 'name'}\` AS \`${definition.relation.displayField}\``)
    if (resource === 'appointments' && field === 'patientId') {
      selections.push(`\`${alias}\`.phone AS patientPhone`)
    }
  }

  if (resource === 'reportRequests') {
    joins.push('LEFT JOIN `patients` AS report_patient ON record.patient_id = report_patient.id')
    selections.push('report_patient.age AS patientAge', 'report_patient.phone AS patientPhone')
  }

  return { selections: selections.join(', '), joins: joins.join(' ') }
}

function badRequest(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

function conflict(message) {
  const error = new Error(message)
  error.status = 409
  return error
}

async function validateUserMobileNumber(value, excludeId = null) {
  const phone = normalizeMobileNumber(value)
  const query = excludeId
    ? 'SELECT id FROM `users` WHERE phone = ? AND id <> ? LIMIT 1'
    : 'SELECT id FROM `users` WHERE phone = ? LIMIT 1'
  const params = excludeId ? [phone, excludeId] : [phone]
  const [[existingUser]] = await pool.execute(query, params)
  if (existingUser) throw conflict('This mobile number is already in use')
  return phone
}

async function validateUniquePatientPhone(value, excludeId = null) {
  const phone = normalizePatientPhone(value)
  const [patients] = await pool.query('SELECT id, phone FROM `patients` WHERE phone IS NOT NULL')
  const duplicate = patients.some((patient) =>
    Number(patient.id) !== Number(excludeId)
    && String(patient.phone).replace(/\D/g, '').slice(-10) === phone)
  if (duplicate) throw conflict('A patient with this mobile number already exists')
  return phone
}

function throwUserMobileConflict(error, resource) {
  if (resource === 'users' && error.code === 'ER_DUP_ENTRY') {
    throw conflict('This mobile number is already in use')
  }
  throw error
}

async function createAppointment(record) {
  const config = getModule('appointments')
  const values = toDatabaseRecord('appointments', record)
  const doctorId = values.doctor_id
  const patientId = values.patient_id
  const appointmentDate = values.date
  const timeSlot = values.time
  const slots = new Set(Array.from({ length: 12 }, (_, index) => {
    const start = String(index * 2).padStart(2, '0')
    const end = String(index * 2 + 2).padStart(2, '0')
    return `${start}:00-${end}:00`
  }))

  if (!doctorId || !patientId || !appointmentDate || !slots.has(timeSlot)) {
    throw badRequest('Select a patient, doctor, date, and valid two-hour appointment slot')
  }

  const connection = await pool.getConnection()
  let appointmentId
  try {
    await connection.beginTransaction()
    const [[{ today, currentTime }]] = await connection.execute(
      "SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today, DATE_FORMAT(CURRENT_TIME, '%H:%i') AS currentTime",
    )
    const tomorrowDate = new Date(`${today}T00:00:00Z`)
    tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1)
    const tomorrow = tomorrowDate.toISOString().slice(0, 10)
    if (appointmentDate !== today && appointmentDate !== tomorrow) {
      throw badRequest('Appointments can only be booked for today or tomorrow')
    }
    if (appointmentDate === today && timeSlot.slice(0, 5) <= currentTime) {
      throw badRequest('This time slot has already started. Select a future slot.')
    }

    const [[doctor]] = await connection.execute(
      'SELECT schedule FROM `doctors` WHERE id = ? FOR UPDATE',
      [doctorId],
    )
    if (!doctor) throw badRequest('The selected doctor was not found')
    const availableSlots = new Set(String(doctor.schedule || '').split(',').map((slot) => slot.trim()))
    if (!availableSlots.has(timeSlot)) throw badRequest('The selected time slot is not available for this doctor')

    const [[patient]] = await connection.execute(
      'SELECT id FROM `patients` WHERE id = ? FOR UPDATE',
      [patientId],
    )
    if (!patient) throw badRequest('The selected patient was not found')
    const [[existingAppointment]] = await connection.execute(
      'SELECT id FROM `appointments` WHERE `patient_id` = ? AND `date` = ? AND `time` = ? LIMIT 1',
      [patientId, appointmentDate, timeSlot],
    )
    if (existingAppointment) {
      throw conflict('This patient already has an appointment in this time slot on this date')
    }

    const [[{ total }]] = await connection.execute(
      'SELECT COALESCE(MAX(`serial_number`), 0) AS total FROM `appointments` WHERE `doctor_id` = ? AND `date` = ? AND `time` = ?',
      [doctorId, appointmentDate, timeSlot],
    )
    values.serial_number = Number(total) + 1

    const columns = Object.entries(config.fields).map(([field, definition]) => columnName(field, definition))
    const columnList = columns.map((column) => `\`${column}\``).join(', ')
    const placeholders = columns.map(() => '?').join(', ')
    const [result] = await connection.execute(
      `INSERT INTO \`appointments\` (${columnList}) VALUES (${placeholders})`,
      columns.map((column) => values[column]),
    )
    appointmentId = result.insertId
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return resourceModel.findById('appointments', `${config.prefix}-${String(appointmentId).padStart(4, '0')}`)
}

async function updateAppointment(id, record) {
  const config = getModule('appointments')
  const numericId = parseId('appointments', id)
  if (!numericId) return null
  const existing = await resourceModel.findById('appointments', id)
  if (!existing) return null

  const values = toDatabaseRecord('appointments', { ...existing, ...record })
  if (!values.patient_id || !values.date || !values.time) {
    throw badRequest('Select a patient, date, and time slot')
  }

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const [[patient]] = await connection.execute(
      'SELECT id FROM `patients` WHERE id = ? FOR UPDATE',
      [values.patient_id],
    )
    if (!patient) throw badRequest('The selected patient was not found')
    const [[existingAppointment]] = await connection.execute(
      'SELECT id FROM `appointments` WHERE `patient_id` = ? AND `date` = ? AND `time` = ? AND id <> ? LIMIT 1',
      [values.patient_id, values.date, values.time, numericId],
    )
    if (existingAppointment) {
      throw conflict('This patient already has an appointment in this time slot on this date')
    }

    const columns = Object.keys(values)
    const assignments = columns.map((column) => `\`${column}\` = ?`).join(', ')
    await connection.execute(
      `UPDATE \`appointments\` SET ${assignments} WHERE id = ?`,
      [...columns.map((column) => values[column]), numericId],
    )
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return resourceModel.findById('appointments', id)
}

export const resourceModel = {
  async findAll(resource, patientId = null, doctorId = null) {
    const { table } = getModule(resource)
    const query = selectClause(resource)
    const patientColumn = resource === 'patients' ? 'id' : 'patient_id'
    const hasPatientScope = Boolean(patientId) && resource !== 'doctors'
    const doctorScopedResource = ['appointments', 'consultations', 'prescriptions'].includes(resource)
    const hasDoctorScope = Boolean(doctorId) && doctorScopedResource
    const scopeColumn = hasPatientScope ? patientColumn : 'doctor_id'
    const scopeValue = hasPatientScope ? patientId : doctorId
    const [rows] = hasPatientScope
      || hasDoctorScope
      ? await pool.execute(`SELECT ${query.selections} FROM \`${table}\` AS record ${query.joins} WHERE record.\`${scopeColumn}\` = ? ORDER BY record.id DESC`, [Number(String(scopeValue).replace(/^(PT|DR)-/, ''))])
      : await pool.query(`SELECT ${query.selections} FROM \`${table}\` AS record ${query.joins} ORDER BY record.id DESC`)
    return rows.map((row) => {
      const record = fromDatabaseRow(resource, row)
      if (resource === 'appointments') record.patientPhone = row.patientPhone ?? null
      if (resource === 'reportRequests' && !patientId) {
        record.patientAge = row.patientAge
        record.patientPhone = row.patientPhone
      }
      return record
    })
  },

  async findById(resource, id) {
    const { table } = getModule(resource)
    const numericId = parseId(resource, id)
    if (!numericId) return null
    const query = selectClause(resource)
    const [rows] = await pool.execute(`SELECT ${query.selections} FROM \`${table}\` AS record ${query.joins} WHERE record.id = ? LIMIT 1`, [numericId])
    return fromDatabaseRow(resource, rows[0])
  },

  async create(resource, record) {
    if (resource === 'appointments') return createAppointment(record)
    const { table } = getModule(resource)
    const config = getModule(resource)
    const columns = Object.entries(config.fields).map(([field, definition]) => columnName(field, definition))
    const values = toDatabaseRecord(resource, record)
    if (resource === 'patients') values.phone = await validateUniquePatientPhone(record.phone)
    if (resource === 'users') values.phone = await validateUserMobileNumber(record.phone)
    const columnList = columns.map((column) => `\`${column}\``).join(', ')
    const placeholders = columns.map(() => '?').join(', ')
    let result
    try {
      const [insertResult] = await pool.execute(
        `INSERT INTO \`${table}\` (${columnList}) VALUES (${placeholders})`,
        columns.map((column) => values[column]),
      )
      result = insertResult
    } catch (error) {
      throwUserMobileConflict(error, resource)
    }
    return this.findById(resource, `${config.prefix}-${String(result.insertId).padStart(4, '0')}`)
  },

  async update(resource, id, record) {
    if (resource === 'appointments') return updateAppointment(id, record)
    const { table } = getModule(resource)
    const numericId = parseId(resource, id)
    if (!numericId) return null
    const existing = await this.findById(resource, id)
    if (!existing) return null
    const { id: _id, ...changes } = record
    const values = toDatabaseRecord(resource, { ...existing, ...changes })
    if (resource === 'patients' && Object.hasOwn(changes, 'phone')) {
      values.phone = await validateUniquePatientPhone(changes.phone, numericId)
    }
    if (resource === 'users') values.phone = await validateUserMobileNumber(values.phone, numericId)
    const columns = Object.keys(values)
    const assignments = columns.map((column) => `\`${column}\` = ?`).join(', ')
    try {
      await pool.execute(
        `UPDATE \`${table}\` SET ${assignments} WHERE id = ?`,
        [...columns.map((column) => values[column]), numericId],
      )
    } catch (error) {
      throwUserMobileConflict(error, resource)
    }
    return this.findById(resource, id)
  },

  async delete(resource, id) {
    const { table } = getModule(resource)
    const numericId = parseId(resource, id)
    if (!numericId) return false
    const [result] = await pool.execute(`DELETE FROM \`${table}\` WHERE id = ?`, [numericId])
    return result.affectedRows > 0
  },

  async setPassword(resource, id, passwordHash) {
    if (resource !== 'users') return false
    const numericId = parseId(resource, id)
    if (!numericId) return false
    const [result] = await pool.execute('UPDATE `users` SET password_hash = ? WHERE id = ?', [passwordHash, numericId])
    return result.affectedRows > 0
  },

  async count(resource) {
    const { table } = getModule(resource)
    const [[row]] = await pool.query(`SELECT COUNT(*) AS total FROM \`${table}\``)
    return Number(row.total)
  },

  async findOptions(type, resource) {
    if (modules[type]) {
      const { table, prefix } = modules[type]
      const patientOptions = type === 'patients'
      const [rows] = await pool.query(`SELECT id, name${patientOptions ? ', phone' : ''} FROM \`${table}\` ORDER BY name`)
      if (patientOptions) {
        return rows.map((row) => ({
          id: `${prefix}-${String(row.id).padStart(4, '0')}`,
          name: row.name,
          phone: row.phone,
        }))
      }
      return rows.map((row) => ({ id: `${prefix}-${String(row.id).padStart(4, '0')}`, name: row.name }))
    }

    const table = lookupTables[type]
    if (!table) return null
    if (type === 'statuses' && modules[resource]?.statusOptions?.length) {
      const allowed = modules[resource].statusOptions
      const placeholders = allowed.map(() => '?').join(', ')
      const [rows] = await pool.execute(`SELECT id, name FROM \`${table}\` WHERE name IN (${placeholders}) ORDER BY name`, allowed)
      return rows
    }
    const [rows] = await pool.query(`SELECT id, name FROM \`${table}\` ORDER BY name`)
    return rows
  },

  async createOption(type, name) {
    const table = lookupTables[type]
    if (!table || !String(name || '').trim()) return null
    await pool.execute(`INSERT IGNORE INTO \`${table}\` (name) VALUES (?)`, [String(name).trim()])
    const [rows] = await pool.execute(`SELECT id, name FROM \`${table}\` WHERE name = ? LIMIT 1`, [String(name).trim()])
    return rows[0] || null
  },
}