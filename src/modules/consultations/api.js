import { get, post, put } from '../../services/apiClient.js'

export const consultationsApi = {
  list: () => get('/consultations'),
  create: (consultation) => post('/consultations', consultation),
  update: (id, consultation) => put(`/consultations/${id}`, consultation),
}