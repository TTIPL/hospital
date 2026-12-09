import { get, post, put } from '../../services/apiClient.js'

export const appointmentsApi = {
  list: () => get('/appointments'),
  create: (appointment) => post('/appointments', appointment),
  update: (id, appointment) => put(`/appointments/${id}`, appointment),
}