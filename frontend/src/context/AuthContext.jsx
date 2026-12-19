import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { ensureCsrfToken } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me/')
      setUser(data.user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    ensureCsrfToken().catch(() => {}).finally(fetchMe)
  }, [fetchMe])

  const login = async (email, password) => {
    await ensureCsrfToken()
    const { data } = await api.post('/auth/login/', { email, password })
    setUser(data.user)
    return data.user
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout/')
    } finally {
      setUser(null)
    }
  }

  const updateUser = (nextUser) => {
    setUser(nextUser)
  }

  const currencySymbol = user?.currency_symbol || '₹'

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser: fetchMe, updateUser, currencySymbol }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
