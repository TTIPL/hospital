async function request(path, options = {}) {
  const { headers: requestHeaders = {}, ...requestOptions } = options
  const token = localStorage.getItem('hospital-auth-token')
  const response = await fetch(`/api${path}`, {
    ...requestOptions,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...requestHeaders,
    },
  })
  const data = await response.json().catch(() => null)
  if (response.status === 401 && !path.startsWith('/auth/login')) {
    localStorage.removeItem('hospital-auth-token')
    window.dispatchEvent(new Event('hospital:unauthorized'))
  }
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`)
    error.status = response.status
    throw error
  }
  return data
}

export const get = (path) => request(path)
export const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) })
export const put = (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) })