import { ClipboardList } from 'lucide-react'
import { prescriptionsApi } from './api.js'

export const prescriptionsModule = {
  resource: 'prescriptions', title: 'Prescriptions', subtitle: 'Review medication plans issued to patients.', singular: 'prescription', icon: ClipboardList,
  columns: ['patient', 'doctor', 'medication', 'issued', 'refill', 'status'], fields: ['patientId', 'doctorId', 'medication', 'issued', 'refill', 'statusId'],
  selects: { patientId: 'patients', doctorId: 'doctors', statusId: 'statuses' }, api: prescriptionsApi,
}