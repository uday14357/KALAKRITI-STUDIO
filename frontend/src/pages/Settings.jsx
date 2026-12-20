import { useEffect, useState } from 'react'
import { Save, Shield, Database, HardDrive, CheckCircle2, AlertCircle } from 'lucide-react'
import FormField from '../components/FormField'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../utils/formatters'

export default function Settings() {
  const { user, updateUser } = useAuth()
  const toast = useToast()

  const [profile, setProfile] = useState({
    full_name: '',
    boutique_name: '',
    tagline: '',
    phone: '',
    address: '',
    default_low_stock_threshold: '5',
    currency_symbol: '₹',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    if (!user) return
    setProfile({
      full_name: user.full_name || '',
      boutique_name: user.boutique_name || 'Pallavi Boutique',
      tagline: user.tagline || 'Where Tradition Meets Creativity.',
      phone: user.phone || '',
      address: user.address || '',
      default_low_stock_threshold: String(user.default_low_stock_threshold ?? 5),
      currency_symbol: user.currency_symbol || '₹',
    })
  }, [user])

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setProfileError('')
    setSavingProfile(true)
    try {
      const { data } = await api.patch('/auth/me/', profile)
      updateUser(data.user)
      toast.success('Boutique settings updated.')
    } catch (err) {
      setProfileError(extractErrorMessage(err, 'Could not update settings.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setPasswordError('')
    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordError('New passwords do not match.')
      return
    }
    setSavingPassword(true)
    try {
      await api.post('/auth/change-password/', {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      setPasswords({ current_password: '', new_password: '', confirm_password: '' })
      toast.success('Password updated successfully.')
    } catch (err) {
      setPasswordError(extractErrorMessage(err, 'Could not update password.'))
    } finally {
      setSavingPassword(false)
    }
  }

  const isPostgres = user?.database_mode === 'postgresql'
  const isSupabaseStorage = user?.storage_mode === 'supabase'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-mutedtext">
          Configure your boutique profile, default inventory alerts, security, and check backend status.
        </p>
      </div>

      {/* System Status */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream text-rosebrown">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Database Connection</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-darkbrown">
              {isPostgres ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  PostgreSQL (Supabase) Connected
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Local SQLite Dev Mode (Awaiting DATABASE_URL)
                </>
              )}
            </p>
            {!isPostgres && (
              <p className="mt-0.5 text-xs text-mutedtext">
                Set <code className="rounded bg-cream px-1">DATABASE_URL</code> in <code className="rounded bg-cream px-1">backend/.env</code> to switch to Supabase PostgreSQL.
              </p>
            )}
          </div>
        </div>

        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream text-rosebrown">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Image Storage</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-darkbrown">
              {isSupabaseStorage ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Supabase Storage Configured
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Local Protected Dev Storage (Awaiting Credentials)
                </>
              )}
            </p>
            {!isSupabaseStorage && (
              <p className="mt-0.5 text-xs text-mutedtext">
                Set <code className="rounded bg-cream px-1">SUPABASE_URL</code> &amp;{' '}
                <code className="rounded bg-cream px-1">SUPABASE_SERVICE_ROLE_KEY</code> in{' '}
                <code className="rounded bg-cream px-1">backend/.env</code>.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Boutique Profile */}
        <form onSubmit={handleProfileSave} className="card space-y-4 p-6 lg:col-span-2">
          <h2 className="font-heading text-xl font-semibold text-darkbrown">Boutique & Owner Profile</h2>
          {profileError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {profileError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Owner Full Name" htmlFor="set-name" required>
              <input
                id="set-name"
                className="input-field"
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Email Address" htmlFor="set-email">
              <input id="set-email" className="input-field" value={user?.email || ''} disabled />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Boutique Name" htmlFor="set-boutique" required>
              <input
                id="set-boutique"
                className="input-field"
                value={profile.boutique_name}
                onChange={(e) => setProfile({ ...profile, boutique_name: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Phone Number" htmlFor="set-phone">
              <input
                id="set-phone"
                className="input-field"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Tagline" htmlFor="set-tagline">
            <input
              id="set-tagline"
              className="input-field"
              value={profile.tagline}
              onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
            />
          </FormField>

          <FormField label="Studio Address" htmlFor="set-address">
            <textarea
              id="set-address"
              rows={2}
              className="input-field"
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Default Low-Stock Threshold" htmlFor="set-thresh">
              <input
                id="set-thresh"
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={profile.default_low_stock_threshold}
                onChange={(e) => setProfile({ ...profile, default_low_stock_threshold: e.target.value })}
              />
            </FormField>
            <FormField label="Currency Symbol" htmlFor="set-currency">
              <input
                id="set-currency"
                className="input-field"
                maxLength={6}
                value={profile.currency_symbol}
                onChange={(e) => setProfile({ ...profile, currency_symbol: e.target.value })}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingProfile} className="btn-primary">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form onSubmit={handlePasswordChange} className="card space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-rosebrown" />
            <h2 className="font-heading text-xl font-semibold text-darkbrown">Security</h2>
          </div>
          {passwordError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {passwordError}
            </div>
          )}
          <FormField label="Current Password" htmlFor="pwd-current" required>
            <input
              id="pwd-current"
              type="password"
              className="input-field"
              value={passwords.current_password}
              onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
              required
            />
          </FormField>
          <FormField label="New Password" htmlFor="pwd-new" required>
            <input
              id="pwd-new"
              type="password"
              className="input-field"
              value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
              required
            />
          </FormField>
          <FormField label="Confirm New Password" htmlFor="pwd-confirm" required>
            <input
              id="pwd-confirm"
              type="password"
              className="input-field"
              value={passwords.confirm_password}
              onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
              required
            />
          </FormField>
          <button type="submit" disabled={savingPassword} className="btn-primary w-full">
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
