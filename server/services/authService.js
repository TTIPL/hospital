import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { pool } from '../config/database.js'
import { modules } from '../config/modules.js'
import { normalizeMobileNumber } from '../utils/mobileNumber.js'

const scrypt = promisify(scryptCallback)
const tokenLifetimeSeconds = 60 * 60 * 12

function tokenSecret() {
  return process.env.AUTH_SECRET || 'local-development-secret-change-before-deploying'
}

function createToken(user) {
  const now = Math.floor(Date.now() / 1000)
  const payload = Buffer.from(JSON.stringify({
    sub: user.id,
    phone: user.phone,
    email: user.email,
    name: user.name,
    role: user.role,
    patientId: user.patientId || null,
    doctorId: user.doctorId || null,
    iat: now,
    exp: now + tokenLifetimeSeconds,
  })).toString('base64url')
  const signature = createHmac('sha256', tokenSecret()).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function verifyToken(token) {
  const [payload, signature] = String(token || '').split('.')
  if (!payload || !signature) return null
  const expected = createHmac('sha256', tokenSecret()).update(payload).digest()
  let actual
  try { actual = Buffer.from(signature, 'base64url') } catch { return null }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null

  try {
    const user = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (!user.sub || user.exp <= Math.floor(Date.now() / 1000)) return null
    return user
  } catch {
    return null
  }
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = await scrypt(String(password), salt, 64)
  return `${salt}:${derived.toString('hex')}`
}

async function passwordMatches(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false
  const [salt, hash] = storedHash.split(':')
  const expected = Buffer.from(hash, 'hex')
  const actual = await scrypt(String(password), salt, expected.length)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function loginUser(phone, password) {
  const users = modules.users
  const mobileNumber = normalizeMobileNumber(phone)
  const [rows] = await pool.execute(
    `SELECT user.id, user.name, user.phone, user.email, user.password_hash, user.patient_id, user.doctor_id, role.name AS role, status.name AS status
     FROM \`${users.table}\` AS user
     LEFT JOIN roles AS role ON role.id = user.role_id
     LEFT JOIN statuses AS status ON status.id = user.status_id
     WHERE user.phone = ? LIMIT 1`,
    [mobileNumber],
  )
  const row = rows[0]
  if (!row || row.status !== 'Active' || !await passwordMatches(password, row.password_hash)) return null
  if (row.password_hash.length < 161) {
    await pool.execute(
      `UPDATE \`${users.table}\` SET password_hash = ? WHERE id = ?`,
      [await hashPassword(password), row.id],
    )
  }
  const user = {
    id: `${users.prefix}-${String(row.id).padStart(4, '0')}`,
    name: row.name,
    phone: row.phone,
    email: row.email,
    role: row.role,
    patientId: row.patient_id ? `PT-${String(row.patient_id).padStart(4, '0')}` : null,
    doctorId: row.doctor_id ? `DR-${String(row.doctor_id).padStart(4, '0')}` : null,
  }
  return { token: createToken(user), user }
}

export async function registerPatient(input) {
  const name = String(input.name || '').trim()
  const email = String(input.email || '').trim().toLowerCase() || null
  const password = String(input.password || '')
  const phone = normalizeMobileNumber(input.phone)
  const age = Number(input.age)
  const genderId = Number(input.genderId)
  const address = String(input.address || '').trim()
  if (!name || !password || !Number.isInteger(age) || age < 0 || !Number.isInteger(genderId)) {
    const error = new Error('Name, mobile number, password, valid age, and gender are required')
    error.status = 400
    throw error
  }
  if (password.length < 8) {
    const error = new Error('Password must be at least 8 characters')
    error.status = 400
    throw error
  }

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const [[existingUser]] = await connection.execute('SELECT id FROM users WHERE phone = ? LIMIT 1', [phone])
    if (existingUser) {
      const error = new Error('An account with this mobile number already exists')
      error.status = 409
      throw error
    }
    const [[gender]] = await connection.execute('SELECT id FROM genders WHERE id = ?', [genderId])
    if (!gender) {
      const error = new Error('Select a valid gender')
      error.status = 400
      throw error
    }
    const [[role]] = await connection.execute('SELECT id FROM roles WHERE name = ? LIMIT 1', ['Patient'])
    const [[activeStatus]] = await connection.execute('SELECT id FROM statuses WHERE name = ? LIMIT 1', ['Active'])
    if (!role || !activeStatus) throw new Error('Patient account lookups have not been initialized')

    const [patientResult] = await connection.execute(
      'INSERT INTO patients (name, email, phone, age, gender_id, address, status_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, phone || null, age, genderId, address || null, activeStatus.id],
    )
    const passwordHash = await hashPassword(password)
    const [userResult] = await connection.execute(
      'INSERT INTO users (name, phone, email, role_id, last_active, status_id, patient_id, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, phone, email, role.id, 'Just now', activeStatus.id, patientResult.insertId, passwordHash],
    )
    await connection.commit()

    const user = {
      id: `US-${String(userResult.insertId).padStart(4, '0')}`,
      name,
      phone,
      email,
      role: 'Patient',
      patientId: `PT-${String(patientResult.insertId).padStart(4, '0')}`,
    }
    return { token: createToken(user), user }
  } catch (error) {
    await connection.rollback()
    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('An account with this mobile number already exists')
      conflict.status = 409
      throw conflict
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function changeUserPassword(userId, currentPassword, newPassword) {
  const numericId = Number(String(userId).replace(/^US-/, ''))
  if (!Number.isSafeInteger(numericId) || !currentPassword || !newPassword || String(newPassword).length < 8) {
    const error = new Error('Enter your current password and a new password of at least 8 characters')
    error.status = 400
    throw error
  }
  const [[user]] = await pool.execute('SELECT id, password_hash FROM users WHERE id = ? LIMIT 1', [numericId])
  if (!user || !await passwordMatches(currentPassword, user.password_hash)) {
    const error = new Error('Current password is incorrect')
    error.status = 400
    throw error
  }
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(newPassword), numericId])
}