import { HeartPulse } from 'lucide-react'
import { consultationsApi } from './api.js'

export const consultationsModule = {
  resource: 'consultations', title: 'Consultations', subtitle: 'Follow consultation notes and clinical progress.', singular: 'consultation', icon: HeartPulse,
  columns: ['patient', 'doctor', 'department', 'date', 'notes', 'status'], fields: ['patientId', 'doctorId', 'departmentId', 'date', 'notes', 'statusId'],
  selects: { patientId: 'patients', doctorId: 'doctors', departmentId: 'departments', statusId: 'statuses' }, api: consultationsApi,
}