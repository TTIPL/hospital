import { Stethoscope } from 'lucide-react'
import { doctorsApi } from './api.js'

export const doctorsModule = {
  resource: 'doctors', title: 'Doctors', subtitle: 'Manage your medical team and availability.', singular: 'doctor', icon: Stethoscope,
  columns: ['name', 'specialty', 'department', 'email', 'schedule', 'status'], fields: ['name', 'specialtyId', 'departmentId', 'email', 'phone', 'schedule', 'statusId'],
  selects: { specialtyId: 'specialties', departmentId: 'departments', statusId: 'statuses' }, api: doctorsApi,
}