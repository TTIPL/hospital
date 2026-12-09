import { get, post, put } from '../../services/apiClient.js'

export const settingsApi = {
  list: () => get('/settings'),
  create: (setting) => post('/settings', setting),
  update: (id, setting) => put(`/settings/${id}`, setting),
}