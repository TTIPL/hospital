import { get, post, put } from '../../services/apiClient.js'

export const patientsApi = {
  list: () => get('/patients'),
  create: (patient) => post('/patients', patient),
  update: (id, patient) => put(`/patients/${id}`, patient),
}