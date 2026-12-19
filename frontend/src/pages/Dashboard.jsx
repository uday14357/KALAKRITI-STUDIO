import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShoppingBag,
  Clock,
  IndianRupee,
  Users,
  Plus,
  UserPlus,
  AlertTriangle,
  CalendarClock,
  ArrowRight,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import OrderFormModal from '../components/OrderFormModal'
import CustomerFormModal from '../components/CustomerFormModal'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { daysFromToday, extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters'

const DATE_PRESETS = [
  { key: 'all', label: 'All Time' },
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
]

function getPresetRange(preset) {
  const now = new Date()
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (preset === 'today') return { start_date: fmt(now), end_date: fmt(now) }
  if (preset === '7d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 6)
    return { start_date: fmt(start), end_date: fmt(now) }
  }
  if (preset === '30d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 29)
    return { start_date: fmt(start), end_date: fmt(now) }
  }
  return {}
}

export default function Dashboard() {
  const { user, currencySymbol } = useAuth()
  const navigate = useNavigate()
  const [preset, setPreset] = useState('all')
  const [summary, setSummary] = useState(null)
  const [recentOrders, setRecentOrders] = useState([])
  const [upcoming, setUpcoming] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [showCustomerModal, setShowCustomerModal] = useState(false)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    const params = getPresetRange(preset)
    try {
      const [sumRes, recRes, upRes] = await Promise.all([
        api.get('/dashboard/summary/', { params }),
        api.get('/dashboard/recent-orders/', { params }),
        api.get('/dashboard/upcoming-deliveries/'),
      ])
      setSummary(sumRes.data)
      setRecentOrders(recRes.data)
      setUpcoming(upRes.data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard summary.'))
    } finally {
      setLoading(false)
    }
  }, [preset])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">
            Welcome back, {user?.full_name?.split(' ')[0] || 'Owner'}
          </h1>
          <p className="mt-1 text-sm text-mutedtext">
            Here is your live boutique snapshot across orders, deliveries, customers, and payments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowCustomerModal(true)} className="btn-secondary">
            <UserPlus className="h-4 w-4" />
            Add Customer
          </button>
          <button type="button" onClick={() => setShowOrderModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {DATE_PRESETS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setPreset(item.key)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              preset === item.key
                ? 'border-rosebrown bg-rosebrown text-white'
                : 'border-softborder bg-white text-darkbrown hover:bg-beige/40'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading studio overview..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Orders"
              value={summary?.total_orders ?? 0}
              helper={`${summary?.delivered_orders ?? 0} delivered · ${summary?.cancelled_orders ?? 0} cancelled`}
              icon={ShoppingBag}
            />
            <StatCard
              label="Pending Orders"
              value={summary?.pending_orders ?? 0}
              helper="Excludes delivered & cancelled"
              icon={Clock}
            />
            <StatCard
              label="Today's Sales"
              value={formatCurrency(summary?.todays_sales ?? 0, currencySymbol)}
              helper="Actual payments received today"
              icon={IndianRupee}
              highlight
            />
            <StatCard
              label="Total Customers"
              value={summary?.total_customers ?? 0}
              helper={`Outstanding: ${formatCurrency(summary?.outstanding_balance ?? 0, currencySymbol)}`}
              icon={Users}
            />
          </div>

          {/* Low stock banner */}
          {(summary?.low_stock_count ?? 0) > 0 && (
            <Link
              to="/inventory?stock=low_or_out"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 text-sm text-amber-900 transition-colors hover:bg-amber-100/80"
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
                <span>
                  <strong>{summary.low_stock_count}</strong> fabric item
                  {summary.low_stock_count === 1 ? ' is' : 's are'} running low or out of stock.
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                Review Inventory <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          )}

          {/* Main Grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recent Orders */}
            <div className="card lg:col-span-2">
              <div className="flex items-center justify-between border-b border-softborder px-5 py-4">
                <div>
                  <h2 className="font-heading text-lg font-semibold text-darkbrown">Recent Orders</h2>
                  <p className="text-xs text-mutedtext">Latest stitching orders placed in your studio</p>
                </div>
                <Link to="/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-rosebrown hover:underline">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={ShoppingBag}
                    title="No orders yet"
                    description="Create your first stitching order to track measurements, delivery dates, and payments."
                    action={
                      <button type="button" onClick={() => setShowOrderModal(true)} className="btn-primary">
                        <Plus className="h-4 w-4" />
                        Create First Order
                      </button>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-softborder bg-cream/50 text-xs font-semibold uppercase tracking-wide text-mutedtext">
                          <th className="px-5 py-3">Order ID</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Dress</th>
                          <th className="px-4 py-3">Delivery</th>
                          <th className="px-4 py-3 text-right">Total</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-softborder/70">
                        {recentOrders.map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => navigate(`/orders/${order.id}`)}
                            className="cursor-pointer transition-colors hover:bg-cream/40"
                          >
                            <td className="whitespace-nowrap px-5 py-3.5 font-medium text-rosebrown">
                              {order.order_number}
                            </td>
                            <td className="px-4 py-3.5 font-medium text-darkbrown">{order.customer_name}</td>
                            <td className="px-4 py-3.5 text-mutedtext">{order.dress_type}</td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-mutedtext">
                              {formatDate(order.delivery_date)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-darkbrown">
                              {formatCurrency(order.total_amount, currencySymbol)}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge status={order.status} size="xs" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="divide-y divide-softborder sm:hidden">
                    {recentOrders.map((order) => (
                      <Link
                        key={order.id}
                        to={`/orders/${order.id}`}
                        className="flex items-center justify-between gap-3 p-4 hover:bg-cream/40"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-rosebrown">{order.order_number}</p>
                          <p className="truncate font-medium text-darkbrown">{order.customer_name}</p>
                          <p className="text-xs text-mutedtext">
                            {order.dress_type} · Due {formatDate(order.delivery_date)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-sm font-semibold text-darkbrown">
                            {formatCurrency(order.total_amount, currencySymbol)}
                          </span>
                          <StatusBadge status={order.status} size="xs" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Attention & Upcoming */}
            <div className="space-y-6">
              <div className="card">
                <div className="flex items-center justify-between border-b border-softborder px-5 py-4">
                  <h2 className="font-heading text-lg font-semibold text-darkbrown">Needs Attention</h2>
                  <AlertTriangle className="h-4 w-4 text-rosebrown" />
                </div>
                <div className="p-4">
                  {(summary?.orders_requiring_attention || []).length === 0 ? (
                    <p className="py-4 text-center text-xs text-mutedtext">
                      No overdue or urgent orders due in the next 2 days.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {summary.orders_requiring_attention.map((o) => {
                        const diff = daysFromToday(o.delivery_date)
                        return (
                          <Link
                            key={o.id}
                            to={`/orders/${o.id}`}
                            className="block rounded-xl border border-softborder bg-cream/40 p-3 transition-colors hover:border-rosebrown/40"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-darkbrown">{o.order_number}</span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  diff < 0 ? 'text-red-700' : 'text-amber-700'
                                }`}
                              >
                                {diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Due today' : `Due in ${diff}d`}
                              </span>
                            </div>
                            <p className="mt-0.5 text-sm font-medium text-darkbrown">{o.customer_name}</p>
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className="text-xs text-mutedtext">{o.dress_type}</span>
                              <StatusBadge status={o.status} size="xs" />
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between border-b border-softborder px-5 py-4">
                  <h2 className="font-heading text-lg font-semibold text-darkbrown">Upcoming Deliveries</h2>
                  <CalendarClock className="h-4 w-4 text-rosebrown" />
                </div>
                <div className="p-4">
                  {upcoming.length === 0 ? (
                    <p className="py-4 text-center text-xs text-mutedtext">No upcoming deliveries in the next 14 days.</p>
                  ) : (
                    <ul className="divide-y divide-softborder/70">
                      {upcoming.slice(0, 5).map((o) => (
                        <li key={o.id} className="py-2.5 first:pt-0 last:pb-0">
                          <Link to={`/orders/${o.id}`} className="flex items-center justify-between gap-2 hover:opacity-80">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-darkbrown">{o.customer_name}</p>
                              <p className="text-xs text-mutedtext">
                                {o.order_number} · {o.dress_type}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-medium text-rosebrown">
                              {formatDate(o.delivery_date)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between border-b border-softborder px-5 py-4">
                  <h2 className="font-heading text-lg font-semibold text-darkbrown">Recent Customers</h2>
                  <Link to="/customers" className="text-xs font-semibold text-rosebrown hover:underline">
                    View all
                  </Link>
                </div>
                <div className="p-4">
                  {(summary?.recent_customers || []).length === 0 ? (
                    <p className="py-4 text-center text-xs text-mutedtext">No customers added yet.</p>
                  ) : (
                    <ul className="divide-y divide-softborder/70">
                      {summary.recent_customers.map((c) => (
                        <li key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                          <Link to={`/customers/${c.id}`} className="flex items-center justify-between gap-2 hover:opacity-80">
                            <span className="truncate text-sm font-medium text-darkbrown">{c.full_name}</span>
                            <span className="shrink-0 text-xs text-mutedtext">{c.phone}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <OrderFormModal open={showOrderModal} onClose={() => setShowOrderModal(false)} onSaved={loadDashboard} />
      <CustomerFormModal open={showCustomerModal} onClose={() => setShowCustomerModal(false)} onSaved={loadDashboard} />
    </div>
  )
}
