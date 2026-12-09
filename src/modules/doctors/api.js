import { get, post, put } from '../../services/apiClient.js'

export const doctorsApi = {
  list: () => get('/doctors'),
  create: (doctor) => post('/doctors', doctor),
  update: (id, doctor) => put(`/doctors/${id}`, doctor),
}