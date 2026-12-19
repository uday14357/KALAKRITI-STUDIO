import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, Bell, ChevronDown, Settings, LogOut, AlertTriangle, CalendarClock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { formatDate } from '../utils/formatters'

const PAGE_TITLES = {
  '/': 'Overview',
  '/orders': 'Orders',
  '/customers': 'Customers',
  '/designs': 'Designs Collection',
  '/inventory': 'Inventory',
  '/payments': 'Payments',
  '/settings': 'Settings',
}

function resolvePageTitle(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  if (pathname.startsWith('/orders/')) return 'Order Details'
  if (pathname.startsWith('/customers/')) return 'Customer Profile'
  return 'Kalakriti Studio'
}

export default function Navbar({ onMenuClick, onLogout }) {
  const { user } = useAuth()
  const location = useLocation()
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [alerts, setAlerts] = useState({ attention: [], lowStock: 0 })
  const notifRef = useRef(null)
  const profileRef = useRef(null)

  const pageTitle = resolvePageTitle(location.pathname)
  const alertCount = alerts.attention.length + (alerts.lowStock > 0 ? 1 : 0)

  useEffect(() => {
    let active = true
    api
      .get('/dashboard/summary/')
      .then(({ data }) => {
        if (!active) return
        setAlerts({
          attention: data.orders_requiring_attention || [],
          lowStock: data.low_stock_count || 0,
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [location.pathname])

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const initials = (user?.full_name || 'KS')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-softborder bg-cream/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg border border-softborder bg-white p-2 text-darkbrown hover:bg-beige/40 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="truncate font-heading text-lg font-semibold text-darkbrown sm:text-xl">{pageTitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications based strictly on real DB records */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-softborder bg-white text-darkbrown transition-colors hover:bg-beige/40"
            aria-label="Alerts and upcoming deliveries"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rosebrown px-1 text-[10px] font-semibold text-white">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-softborder bg-white p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between px-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Studio Alerts</p>
              </div>
              {alertCount === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-mutedtext">
                  All caught up. No urgent deliveries or low-stock alerts right now.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {alerts.lowStock > 0 && (
                    <Link
                      to="/inventory?stock=low_or_out"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl bg-amber-50/80 p-2.5 text-xs text-amber-900 hover:bg-amber-100/80"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-semibold">
                          {alerts.lowStock} fabric item{alerts.lowStock === 1 ? '' : 's'} low or out of stock
                        </p>
                        <p className="opacity-80">Review inventory to reorder supplies.</p>
                      </div>
                    </Link>
                  )}
                  {alerts.attention.slice(0, 4).map((order) => (
                    <Link
                      key={order.id}
                      to={`/orders/${order.id}`}
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl p-2.5 text-xs text-darkbrown hover:bg-cream"
                    >
                      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-rosebrown" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {order.order_number} · {order.customer_name}
                        </p>
                        <p className="text-mutedtext">
                          Due {formatDate(order.delivery_date)} · {order.status}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Owner profile menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-xl border border-softborder bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-beige/30"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-beige text-xs font-semibold text-darkbrown">
              {initials}
            </div>
            <div className="hidden max-w-[140px] sm:block">
              <p className="truncate text-xs font-semibold text-darkbrown">{user?.full_name || 'Owner'}</p>
              <p className="truncate text-[11px] text-mutedtext">{user?.boutique_name || 'Kalakriti Studio'}</p>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-mutedtext sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-softborder bg-white p-1.5 shadow-lg">
              <div className="border-b border-softborder px-3 py-2">
                <p className="truncate text-xs font-semibold text-darkbrown">{user?.full_name}</p>
                <p className="truncate text-[11px] text-mutedtext">{user?.email}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-darkbrown hover:bg-cream"
              >
                <Settings className="h-4 w-4 text-mutedtext" />
                Settings
              </Link>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false)
                  onLogout()
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
