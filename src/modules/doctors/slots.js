const formatHour = (hour) => {
  const normalizedHour = hour % 24
  const period = normalizedHour < 12 ? 'am' : 'pm'
  const displayHour = normalizedHour % 12 || 12
  return `${String(displayHour).padStart(2, '0')}:00 ${period}`
}

export const appointmentSlots = Array.from({ length: 12 }, (_, index) => {
  const startHour = index * 2
  const endHour = startHour + 2
  return {
    value: `${String(startHour).padStart(2, '0')}:00-${String(endHour).padStart(2, '0')}:00`,
    label: `${formatHour(startHour)} - ${formatHour(endHour)}`,
  }
})

export function parseSchedule(schedule) {
  if (!schedule) return []
  const selected = new Set(String(schedule).split(',').map((slot) => slot.trim()))
  return appointmentSlots.filter((slot) => selected.has(slot.value)).map((slot) => slot.value)
}

function localDateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function slotsForDate(schedule, date, now = new Date()) {
  const available = new Set(parseSchedule(schedule))
  const today = localDateValue(now)
  return appointmentSlots.filter((slot) => {
    if (!available.has(slot.value)) return false
    if (date !== today) return true
    const startMinutes = Number(slot.value.slice(0, 2)) * 60
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    return startMinutes > currentMinutes
  })
}

export function formatSchedule(schedule) {
  const labels = new Map(appointmentSlots.map((slot) => [slot.value, slot.label]))
  return parseSchedule(schedule).map((slot) => labels.get(slot)).join(', ')
}

export function formatAppointmentSlot(value) {
  return appointmentSlots.find((slot) => slot.value === value)?.label || value
}

export function formatAppointmentTicket({ date, time, serialNumber }) {
  if (!date || !time || !serialNumber) return '—'
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : date
  return `${formattedDate} · ${formatAppointmentSlot(time)} · #${serialNumber}`
}
