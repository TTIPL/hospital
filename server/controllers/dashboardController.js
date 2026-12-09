import { resourceModel } from '../models/resourceModel.js'

function parseRecordDate(value, today) {
  if (!value) return null
  if (String(value).startsWith('Today')) return today
  if (String(value).startsWith('Yesterday')) {
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    return yesterday
  }
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value))
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function isSameDay(left, right) {
  return left && left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

export async function getDashboard(req, res, next) {
  try {
    if (req.user?.role === 'Doctor') {
      if (!req.user.doctorId) return res.status(403).json({ error: 'This doctor account is not linked to a doctor profile' })
      const [appointments, doctor] = await Promise.all([
        resourceModel.findAll('appointments', null, req.user.doctorId),
        resourceModel.findById('doctors', req.user.doctorId),
      ])
      const today = new Date()
      const todayAppointments = appointments.filter((appointment) =>
        appointment.status !== 'Cancelled'
        && isSameDay(parseRecordDate(appointment.date, today), today))
      return res.json({
        totalAppointmentsToday: todayAppointments.length,
        appointmentsByDoctor: [{
          id: doctor?.id || req.user.doctorId,
          doctor: doctor?.name || req.user.name,
          specialty: doctor?.specialty || '',
          count: todayAppointments.length,
        }],
      })
    }

    const [appointments, doctors] = await Promise.all([
      resourceModel.findAll('appointments'),
      resourceModel.findAll('doctors'),
    ])
    const today = new Date()
    const todayAppointments = appointments.filter((appointment) =>
      appointment.status !== 'Cancelled'
      && isSameDay(parseRecordDate(appointment.date, today), today))
    const appointmentsByDoctor = doctors
      .map((doctor) => ({
        id: doctor.id,
        doctor: doctor.name,
        specialty: doctor.specialty || '',
        count: todayAppointments.filter((appointment) => appointment.doctorId === doctor.id).length,
      }))
      .sort((left, right) => left.doctor.localeCompare(right.doctor))

    res.json({
      totalAppointmentsToday: todayAppointments.length,
      appointmentsByDoctor,
    })
  } catch (error) {
    next(error)
  }
}