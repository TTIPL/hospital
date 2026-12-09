import { get, post, put } from '../../services/apiClient.js'

export const reportsApi = {
  list: () => get('/reports'),
  create: (report) => post('/reports', report),
  update: (id, report) => put(`/reports/${id}`, report),
}