import { get, post } from '../../services/apiClient.js'

export const reportRequestsApi = {
  list: () => get('/reportRequests'),
  create: (request) => post('/reportRequests', request),
  approve: (id) => post(`/reportRequests/${id}/approve`, {}),
  close: (id) => post(`/reportRequests/${id}/close`, {}),
  uploadPdf: async (id, pdfBase64) => {
    const token = localStorage.getItem('hospital-auth-token')
    const response = await fetch(`/api/reportRequests/${id}/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ pdfBase64 }),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`)
    return data
  },
  openPdf: async (id) => {
    const token = localStorage.getItem('hospital-auth-token')
    const response = await fetch(`/api/reportRequests/${id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Unable to open report PDF')
    return URL.createObjectURL(await response.blob())
  },
}