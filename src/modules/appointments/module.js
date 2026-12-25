import { CalendarDays } from 'lucide-react'
import { appointmentsApi } from './api.js'

export const appointmentsModule = {
  resource: 'appointments', title: 'Appointments', subtitle: 'View and manage upcoming patient visits.', singular: 'appointment', icon: CalendarDays,
  columns: ['patient', 'doctor', 'department', 'date', 'time', 'serialNumber', 'status'], fields: ['patientId', 'doctorId', 'date', 'time'],
  selects: { patientId: 'patients', doctorId: 'doctors', statusId: 'statuses' }, api: appointmentsApi,
}
