import { get, post, put } from '../../services/apiClient.js'

export const billingApi = {
  list: () => get('/billing'),
  create: (invoice) => post('/billing', invoice),
  update: (id, invoice) => put(`/billing/${id}`, invoice),
}