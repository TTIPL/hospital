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
