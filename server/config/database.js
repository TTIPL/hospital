import mysql from 'mysql2/promise'
import { existsSync } from 'node:fs'
import { columnName, lookupTables, modules } from './modules.js'
import { seedData } from '../data/seedData.js'
import { toDatabaseRecord } from '../utils/recordFields.js'
import { normalizeMobileNumber } from '../utils/mobileNumber.js'
import { hashPassword } from '../services/authService.js'

if (existsSync('.env')) process.loadEnvFile('.env')

const databaseName = process.env.DB_NAME || 'hospital_management'
const sslCa = process.env.DB_SSL_CA?.replace(/\\n/g, '\n').trim()
const connectionOptions = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  ...(sslCa ? { ssl: { ca: sslCa, rejectUnauthorized: true } } : {}),
}

if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
  throw new Error('DB_NAME may contain only letters, numbers, and underscores')
}

async function ensureLookup(table, label) {
  if (!label) return null
  const name = String(label).trim()
  if (!name) return null
  await pool.execute(`INSERT IGNORE INTO \`${table}\` (name) VALUES (?)`, [name])
  const [[row]] = await pool.execute(`SELECT id FROM \`${table}\` WHERE name = ? LIMIT 1`, [name])
  return row?.id ?? null
}

async function resolveRelations(resource, record, values) {
  const config = modules[resource]
  for (const [field, definition] of Object.entries(config.fields)) {
    if (!definition.relation) continue
    const column = columnName(field, definition)
    if (values[column] !== null && values[column] !== undefined) continue
    const { relation } = definition
    const label = record[relation.displayField] ?? record[relation.sourceField]
    if (!label) continue

    if (relation.resource) {
      const [[row]] = await pool.execute(`SELECT id FROM \`${relation.table}\` WHERE name = ? LIMIT 1`, [String(label).trim()])
      values[column] = row?.id ?? null
    } else {
      values[column] = await ensureLookup(relation.table, label)
    }
  }
  return values
}

function recordFromExistingRow(resource, row) {
  const record = typeof row.data === 'string' ? JSON.parse(row.data) : (row.data || {})
  for (const [field, definition] of Object.entries(modules[resource].fields)) {
    const column = columnName(field, definition)
    if (row[column] !== null && row[column] !== undefined) record[field] = row[column]
    if (!definition.relation) continue
    const legacyLabel = row[definition.relation.displayField]
    if (legacyLabel !== null && legacyLabel !== undefined) record[definition.relation.displayField] = legacyLabel
  }
  return record
}

async function ensureForeignKey(resource, column, targetTable) {
  const table = modules[resource].table
  const [constraints] = await pool.execute(
    `SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = ?`,
    [databaseName, table, column, targetTable],
  )
  if (constraints.length) return
  const constraint = `fk_${table}_${column}`
  await pool.query(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${constraint}\` FOREIGN KEY (\`${column}\`) REFERENCES \`${targetTable}\` (id) ON UPDATE CASCADE ON DELETE RESTRICT`)
}

async function ensureUniqueUserMobileNumbers(adminEmail) {
  const [patientAccounts] = await pool.query(
    `SELECT account.id, patient.phone
     FROM \`users\` AS account
     JOIN \`patients\` AS patient ON patient.id = account.patient_id
     WHERE (account.phone IS NULL OR TRIM(account.phone) = '')
       AND patient.phone IS NOT NULL AND TRIM(patient.phone) <> ''`,
  )
  const [doctorAccounts] = await pool.query(
    `SELECT account.id, doctor.phone
     FROM \`users\` AS account
     JOIN \`doctors\` AS doctor ON doctor.id = account.doctor_id
     WHERE (account.phone IS NULL OR TRIM(account.phone) = '')
       AND doctor.phone IS NOT NULL AND TRIM(doctor.phone) <> ''`,
  )
  for (const [source, accounts] of [['patient', patientAccounts], ['doctor', doctorAccounts]]) {
    for (const account of accounts) {
      let phone
      try {
        phone = normalizeMobileNumber(account.phone)
      } catch {
        throw new Error(`The linked ${source} mobile number for user account ${account.id} is invalid.`)
      }
      await pool.execute('UPDATE `users` SET phone = ? WHERE id = ?', [phone, account.id])
    }
  }

  if (process.env.ADMIN_PHONE) {
    const adminPhone = normalizeMobileNumber(process.env.ADMIN_PHONE)
    await pool.execute(
      'UPDATE `users` SET phone = ? WHERE email = ? AND (phone IS NULL OR TRIM(phone) = \'\')',
      [adminPhone, adminEmail],
    )
  }

  const [accounts] = await pool.query('SELECT id, phone FROM `users` WHERE phone IS NOT NULL AND TRIM(phone) <> \'\'')
  const canonicalNumbers = new Map()
  const normalizedAccounts = []
  for (const account of accounts) {
    let phone
    try {
      phone = normalizeMobileNumber(account.phone)
    } catch {
      throw new Error(`User account ${account.id} has an invalid mobile number. Correct it before starting the API.`)
    }
    const duplicateId = canonicalNumbers.get(phone)
    if (duplicateId) {
      throw new Error(`User accounts ${duplicateId} and ${account.id} share a mobile number. Correct the duplicate before starting the API.`)
    }
    canonicalNumbers.set(phone, account.id)
    normalizedAccounts.push({ id: account.id, previousPhone: account.phone, phone })
  }

  for (const account of normalizedAccounts) {
    if (account.previousPhone !== account.phone) {
      await pool.execute('UPDATE `users` SET phone = ? WHERE id = ?', [account.phone, account.id])
    }
  }

  const [indexes] = await pool.query('SHOW INDEX FROM `users`')
  const hasUniqueMobileIndex = indexes.some((index) =>
    index.Column_name === 'phone'
    && Number(index.Non_unique) === 0
    && Number(index.Seq_in_index) === 1
    && indexes.filter((candidate) => candidate.Key_name === index.Key_name).length === 1)
  if (!hasUniqueMobileIndex) {
    await pool.query('ALTER TABLE `users` ADD UNIQUE KEY `uq_users_phone` (`phone`)')
  }

  const [[{ missing }]] = await pool.query('SELECT COUNT(*) AS missing FROM `users` WHERE phone IS NULL OR TRIM(phone) = \'\'')
  if (Number(missing) > 0) {
    console.warn(`${missing} user account(s) have no mobile number and cannot sign in until one is assigned.`)
  }
}

export let pool

export async function connectDatabase() {
  const connection = await mysql.createConnection(connectionOptions)
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  await connection.end()

  pool = mysql.createPool({
    ...connectionOptions,
    database: databaseName,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
  })

  for (const table of new Set(Object.values(lookupTables))) {
    await pool.query(`CREATE TABLE IF NOT EXISTS \`${table}\` (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(160) NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`)
  }

  for (const [resource, config] of Object.entries(modules)) {
    for (const record of seedData[resource] || []) {
      for (const definition of Object.values(config.fields)) {
        if (!definition.relation || definition.relation.resource) continue
        const label = record[definition.relation.displayField] ?? record[definition.relation.sourceField]
        if (label) await ensureLookup(definition.relation.table, label)
      }
    }
  }

  await ensureLookup(lookupTables.roles, 'Patient')
  await ensureLookup(lookupTables.roles, 'Doctor')
  for (const config of Object.values(modules)) {
    for (const status of config.statusOptions || []) await ensureLookup(lookupTables.statuses, status)
  }

  for (const [resource, config] of Object.entries(modules)) {
    const fieldDefinitions = Object.entries(config.fields).map(([field, definition]) =>
      `\`${columnName(field, definition)}\` ${definition.type}${definition.required ? ' NOT NULL' : ' NULL'}`)
    await pool.query(`CREATE TABLE IF NOT EXISTS \`${config.table}\` (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      ${fieldDefinitions.join(',\n      ')},
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`)

    const [existingColumns] = await pool.query(`SHOW COLUMNS FROM \`${config.table}\``)
    const columnNames = new Set(existingColumns.map((column) => column.Field))

    for (const [field, definition] of Object.entries(config.fields)) {
      const name = columnName(field, definition)
      if (!columnNames.has(name)) {
        await pool.query(`ALTER TABLE \`${config.table}\` ADD COLUMN \`${name}\` ${definition.type} NULL`)
      }
    }

    if (resource === 'doctors' && columnNames.has('specialty_id')) {
      const specialtyColumn = existingColumns.find((column) => column.Field === 'specialty_id')
      if (specialtyColumn?.Null === 'NO') {
        await pool.query('ALTER TABLE `doctors` MODIFY COLUMN `specialty_id` BIGINT UNSIGNED NULL')
      }
    }

    if (resource === 'doctors') {
      const scheduleColumn = existingColumns.find((column) => column.Field === 'schedule')
      if (scheduleColumn && Number(scheduleColumn.Type.match(/\d+/)?.[0] || 0) < 255) {
        await pool.query('ALTER TABLE `doctors` MODIFY COLUMN `schedule` VARCHAR(255) NULL')
      }
    }

    if (resource === 'users' && !columnNames.has('password_hash')) {
      await pool.query(`ALTER TABLE \`${config.table}\` ADD COLUMN password_hash VARCHAR(190) NULL`)
    } else if (resource === 'users') {
      const passwordColumn = existingColumns.find((column) => column.Field === 'password_hash')
      if (passwordColumn && Number(passwordColumn.Type.match(/\d+/)?.[0] || 0) < 190) {
        await pool.query(`ALTER TABLE \`${config.table}\` MODIFY COLUMN password_hash VARCHAR(190) NULL`)
      }
    }

    const legacyColumns = new Set(Object.values(config.fields)
      .filter((definition) => definition.relation)
      .map((definition) => definition.relation.displayField))
    if (columnNames.has('data') || [...legacyColumns].some((column) => columnNames.has(column))) {
      const [legacyRows] = await pool.query(`SELECT * FROM \`${config.table}\``)
      const mappedColumns = Object.keys(config.fields).map((field) => columnName(field, config.fields[field]))
      const assignments = mappedColumns.map((column) => `\`${column}\` = COALESCE(\`${column}\`, ?)`).join(', ')
      for (const row of legacyRows) {
        const record = recordFromExistingRow(resource, row)
        const values = await resolveRelations(resource, record, toDatabaseRecord(resource, record))
        await pool.execute(
          `UPDATE \`${config.table}\` SET ${assignments} WHERE id = ?`,
          [...mappedColumns.map((column) => values[column]), row.id],
        )
      }

      const columnsToDrop = [...legacyColumns].filter((column) => columnNames.has(column))
      if (columnNames.has('data')) columnsToDrop.push('data')
      for (const column of columnsToDrop) {
        await pool.query(`ALTER TABLE \`${config.table}\` DROP COLUMN \`${column}\``)
      }
    }

    const [currentColumns] = await pool.query(`SHOW COLUMNS FROM \`${config.table}\``)
    const columnMetadata = new Map(currentColumns.map((column) => [column.Field, column]))
    for (const [field, definition] of Object.entries(config.fields)) {
      if (!definition.required) continue
      const name = columnName(field, definition)
      if (columnMetadata.get(name)?.Null !== 'YES') continue
      const [[{ missing }]] = await pool.query(`SELECT COUNT(*) AS missing FROM \`${config.table}\` WHERE \`${name}\` IS NULL`)
      if (Number(missing) === 0) {
        await pool.query(`ALTER TABLE \`${config.table}\` MODIFY COLUMN \`${name}\` ${definition.type} NOT NULL`)
      }
    }

    for (const definition of Object.values(config.fields)) {
      if (!definition.relation) continue
      await ensureForeignKey(resource, columnName(Object.keys(config.fields).find((field) => config.fields[field] === definition), definition), definition.relation.table)
    }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM \`${config.table}\``)
    if (Number(total) === 0) {
      const columns = Object.keys(config.fields).map((field) => columnName(field, config.fields[field]))
      const placeholders = columns.map(() => '?').join(', ')
      const columnList = columns.map((column) => `\`${column}\``).join(', ')
      let skippedSeedRows = 0
      for (const { id: _seedId, ...record } of seedData[resource] || []) {
        const values = await resolveRelations(resource, record, toDatabaseRecord(resource, record))
        const missingRequiredFields = Object.entries(config.fields)
          .filter(([field, definition]) => definition.required && values[columnName(field, definition)] == null)
          .map(([field]) => field)
        if (missingRequiredFields.length) {
          skippedSeedRows += 1
          continue
        }
        await pool.execute(
          `INSERT INTO \`${config.table}\` (${columnList}) VALUES (${placeholders})`,
          columns.map((column) => values[column]),
        )
      }
      if (skippedSeedRows > 0) {
        console.warn(`Skipped ${skippedSeedRows} ${resource} demo row(s) because required linked records are missing.`)
      }
    }
  }

  const [userColumns] = await pool.query(`SHOW COLUMNS FROM \`${modules.users.table}\``)
  if (!userColumns.some((column) => column.Field === 'password_hash')) {
    await pool.query(`ALTER TABLE \`${modules.users.table}\` ADD COLUMN password_hash VARCHAR(190) NULL`)
  } else {
    const passwordColumn = userColumns.find((column) => column.Field === 'password_hash')
    const passwordColumnLength = Number(passwordColumn.Type.match(/\d+/)?.[0] || 0)
    if (passwordColumnLength < 190) {
      await pool.query(`ALTER TABLE \`${modules.users.table}\` MODIFY COLUMN password_hash VARCHAR(190) NULL`)
    }
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'morgan.lee@wellnest.com').trim().toLowerCase()
  await ensureUniqueUserMobileNumbers(adminEmail)
  const [[admin]] = await pool.execute(`SELECT id, password_hash FROM \`${modules.users.table}\` WHERE email = ? LIMIT 1`, [adminEmail])
  if (admin && !admin.password_hash) {
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123'
    await pool.execute(`UPDATE \`${modules.users.table}\` SET password_hash = ? WHERE id = ?`, [await hashPassword(adminPassword), admin.id])
  }

  const configuredStatusId = await ensureLookup(lookupTables.statuses, 'Configured')
  const [[legacyStatus]] = await pool.execute(`SELECT id FROM \`${lookupTables.statuses}\` WHERE name = ? LIMIT 1`, ['8 departments'])
  if (legacyStatus) {
    await pool.execute(
      `UPDATE \`${modules.settings.table}\` SET \`status_id\` = ? WHERE name = ? AND \`status_id\` = ?`,
      [configuredStatusId, 'Departments & services', legacyStatus.id],
    )
    let references = 0
    for (const config of Object.values(modules)) {
      if (!config.fields.statusId) continue
      const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM \`${config.table}\` WHERE \`status_id\` = ?`, [legacyStatus.id])
      references += Number(total)
    }
    if (references === 0) await pool.execute(`DELETE FROM \`${lookupTables.statuses}\` WHERE id = ?`, [legacyStatus.id])
  }

  const receptionistRoleId = await ensureLookup(lookupTables.roles, 'Receptionist')
  const billingRoleId = await ensureLookup(lookupTables.roles, 'Billing manager')
  await pool.execute(
    `UPDATE \`${modules.reportRequests.table}\` SET assigned_role_id = CASE WHEN report_type = 'Billing' THEN ? ELSE ? END WHERE assigned_role_id IS NULL`,
    [billingRoleId, receptionistRoleId],
  )

  return { databaseName }
}

export async function closeDatabase() {
  if (pool) await pool.end()
}