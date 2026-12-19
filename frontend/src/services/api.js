import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

function getCookie(name) {
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) return parts.pop().split(';').shift()
  return null
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

let csrfReadyPromise = null

export async function ensureCsrfToken() {
  if (getCookie('csrftoken')) return
  if (!csrfReadyPromise) {
    csrfReadyPromise = axios
      .get(`${API_BASE_URL}/auth/csrf/`, { withCredentials: true })
      .finally(() => {
        csrfReadyPromise = null
      })
  }
  await csrfReadyPromise
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase()
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    if (!getCookie('csrftoken')) {
      await ensureCsrfToken()
    }
    const token = getCookie('csrftoken')
    if (token) {
      config.headers['X-CSRFToken'] = token
    }
  }
  return config
})

export default api
