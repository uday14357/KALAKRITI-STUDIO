import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Sparkles,
  Package,
  Wallet,
  Settings,
  LogOut,
  X,
} from 'lucide-react'
import BrandLogo from './BrandLogo'

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/designs', label: 'Designs Collection', icon: Sparkles },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onClose, onLogout }) {
  const navContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-softborder px-5 py-5">
        <BrandLogo />
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-mutedtext hover:bg-cream hover:text-darkbrown lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-rosebrown text-white shadow-sm'
                  : 'text-darkbrown/80 hover:bg-cream hover:text-darkbrown'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-softborder p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-mutedtext transition-colors hover:bg-red-50 hover:text-red-800"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-softborder lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-darkbrown/40 backdrop-blur-[1px]" onClick={onClose} />
          <aside className="relative z-50 w-72 max-w-[85vw] border-r border-softborder shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  )
}
