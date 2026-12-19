import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.info('You have been logged out.')
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-cream">
      <Sidebar open={mobileOpen} onClose={() => setMobileOpen(false)} onLogout={handleLogout} />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar onMenuClick={() => setMobileOpen(true)} onLogout={handleLogout} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="border-t border-softborder/70 px-4 py-4 text-center text-xs text-mutedtext sm:px-6 lg:px-8">
          Kalakriti Studio · Where Tradition Meets Creativity
        </footer>
      </div>
    </div>
  )
}
