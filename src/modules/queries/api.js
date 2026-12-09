import { get, post } from '../../services/apiClient.js'

export const queriesApi = {
  list: () => get('/queries'),
  create: (query) => post('/queries', query),
}