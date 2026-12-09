import { Users } from 'lucide-react'
import { patientsApi } from './api.js'

export const patientsModule = {
  resource: 'patients', title: 'Patients', subtitle: 'Keep track of patient profiles and care history.', singular: 'patient', icon: Users,
  columns: ['name', 'email', 'phone', 'age', 'address', 'lastVisit', 'status'], fields: ['name', 'email', 'phone', 'age', 'genderId', 'address', 'statusId'],
  selects: { genderId: 'genders', statusId: 'statuses' }, optionalFields: ['email', 'address'], api: patientsApi,
}