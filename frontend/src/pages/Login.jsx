import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { extractErrorMessage } from '../utils/formatters'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (user) return <Navigate to="/" replace />

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.')
      return
    }
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Left branding panel on desktop */}
      <div className="hidden w-1/2 flex-col justify-between bg-darkbrown p-12 text-cream lg:flex">
        <BrandLogo light />
        <div className="max-w-md space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-beige">
            Boutique Management Workspace
          </p>
          <h1 className="font-heading text-4xl font-semibold leading-tight text-white">
            Where Tradition Meets Creativity.
          </h1>
          <p className="text-sm leading-relaxed text-beige/85">
            Manage customers, body measurements, stitching orders, design collections, fabric inventory, delivery
            schedules, and payment records from one calm, centralized studio workspace.
          </p>
        </div>
        <p className="text-xs text-beige/60">Private owner portal · Kalakriti Studio</p>
      </div>

      {/* Right login form */}
      <div className="flex w-full items-center justify-center p-6 sm:p-10 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo />
          </div>

          <div className="card p-7 sm:p-9">
            <div className="mb-6">
              <h2 className="font-heading text-2xl font-semibold text-darkbrown">Owner Sign In</h2>
              <p className="mt-1 text-sm text-mutedtext">
                Sign in with your boutique owner account to continue.
              </p>
            </div>

            {error && (
              <div
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField label="Email Address" htmlFor="login-email" required>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mutedtext" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@kalakritistudio.com"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </FormField>

              <FormField label="Password" htmlFor="login-password" required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mutedtext" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-mutedtext hover:text-darkbrown"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FormField>

              <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full py-3">
                {submitting ? 'Signing in...' : 'Sign In to Studio'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-mutedtext">
              Need an owner account? Create one via Django CLI (<code className="rounded bg-cream px-1.5 py-0.5 text-darkbrown">create_owner</code>).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
