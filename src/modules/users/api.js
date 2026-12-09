import { get, post, put } from '../../services/apiClient.js'

export const usersApi = {
  list: () => get('/users'),
  create: (user) => post('/users', user),
  update: (id, user) => put(`/users/${id}`, user),
}