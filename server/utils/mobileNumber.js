export function normalizeMobileNumber(value) {
  const formatted = String(value ?? '').trim()
  const normalized = formatted.replace(/[()\s.-]/g, '')

  if (!/^\+?[1-9]\d{7,14}$/.test(normalized)) {
    const error = new Error('Enter a valid mobile number with country code (8 to 15 digits)')
    error.status = 400
    throw error
  }

  return normalized.startsWith('+') ? normalized : `+${normalized}`
}

export function normalizePatientPhone(value) {
  const phone = String(value ?? '')
  if (!/^\d{10}$/.test(phone)) {
    const error = new Error('Enter exactly 10 digits without a country code')
    error.status = 400
    throw error
  }
  return phone
}
