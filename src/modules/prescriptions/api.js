import { get, post, put } from '../../services/apiClient.js'

export const prescriptionsApi = {
  list: () => get('/prescriptions'),
  create: (prescription) => post('/prescriptions', prescription),
  update: (id, prescription) => put(`/prescriptions/${id}`, prescription),
}