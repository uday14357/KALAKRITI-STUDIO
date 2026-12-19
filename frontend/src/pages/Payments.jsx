import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Wallet, CheckCircle2, Clock, IndianRupee } from 'lucide-react'
import StatCard from '../components/StatCard'
import SearchBar from '../components/SearchBar'
import DataTable from '../components/DataTable'
import Pagination from '../components/Pagination'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import PaymentFormModal from '../components/PaymentFormModal'
import api from '../services/api'
import { PAYMENT_METHODS } from '../utils/constants'
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'

export default function Payments() {
  const { currencySymbol } = useAuth()
  const [summary, setSummary] = useState(null)
  const [payments, setPayments] = useState([])
  const [orders, setOrders] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [method, setMethod] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sumRes, payRes, ordRes] = await Promise.all([
        api.get('/payments/summary/'),
        api.get('/payments/', {
          params: {
            page,
            search: search.trim() || undefined,
            payment_method: method || undefined,
          },
        }),
        api.get('/orders/', { params: { page_size: 100 } }),
      ])
      setSummary(sumRes.data)
      setPayments(payRes.data.results || [])
      setCount(payRes.data.count || 0)
      setOrders((ordRes.data.results || []).filter((o) => o.status !== 'Cancelled'))
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load payment records.'))
    } finally {
      setLoading(false)
    }
  }, [page, search, method])

  useEffect(() => {
    const timer = setTimeout(loadData, 200)
    return () => clearTimeout(timer)
  }, [loadData])

  const columns = [
    {
      key: 'order_number',
      header: 'Order ID',
      render: (row) => (
        <Link to={`/orders/${row.order}`} className="font-semibold text-rosebrown hover:underline">
          {row.order_number}
        </Link>
      ),
    },
    {
      key: 'customer_name',
      header: 'Customer',
      render: (row) => (
        <div>
          <p className="font-medium text-darkbrown">{row.customer_name}</p>
          <p className="text-xs text-mutedtext">{row.customer_phone}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      className: 'text-right',
      cellClassName: 'text-right font-semibold text-emerald-700 whitespace-nowrap',
      render: (row) => formatCurrency(row.amount, currencySymbol),
    },
    {
      key: 'payment_type',
      header: 'Type',
      render: (row) => (
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-darkbrown">
          {row.payment_type}
        </span>
      ),
    },
    { key: 'payment_method', header: 'Method' },
    {
      key: 'payment_date',
      header: 'Date',
      render: (row) => <span className="whitespace-nowrap text-mutedtext">{formatDate(row.payment_date)}</span>,
    },
    {
      key: 'reference_number',
      header: 'Reference',
      render: (row) => <span className="text-mutedtext">{row.reference_number || '—'}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Payments</h1>
          <p className="mt-1 text-sm text-mutedtext">
            Internal payment ledger for advances, installments, and final settlements (offline/manual tracking only).
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Record Payment
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Recorded"
          value={formatCurrency(summary?.total_recorded ?? 0, currencySymbol)}
          helper="All completed payments"
          icon={IndianRupee}
          highlight
        />
        <StatCard
          label="Outstanding Balance"
          value={formatCurrency(summary?.total_outstanding ?? 0, currencySymbol)}
          helper="Across non-cancelled orders"
          icon={Clock}
        />
        <StatCard
          label="Total Advance Received"
          value={formatCurrency(summary?.total_advance ?? 0, currencySymbol)}
          icon={Wallet}
        />
        <StatCard
          label="Order Payment Status"
          value={`${summary?.paid_orders ?? 0} Paid`}
          helper={`${summary?.partially_paid_orders ?? 0} partial · ${summary?.unpaid_orders ?? 0} unpaid`}
          icon={CheckCircle2}
        />
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 border-b border-softborder p-4 md:flex-row md:items-center md:justify-between">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            placeholder="Search order ID, customer, or reference..."
            className="w-full md:max-w-sm"
          />
          <select
            className="input-field w-auto text-xs"
            value={method}
            onChange={(e) => {
              setMethod(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by payment method"
          >
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingState label="Loading payment ledger..." />
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={loadData} />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Wallet}
              title={search || method ? 'No matching payments' : 'No payment records yet'}
              description={
                search || method
                  ? 'Try clearing your search or method filter.'
                  : 'Record advances or balance settlements against customer orders.'
              }
              action={
                !search &&
                !method &&
                orders.length > 0 && (
                  <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    Record First Payment
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={payments}
              renderMobileCard={(row) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/orders/${row.order}`} className="text-xs font-semibold text-rosebrown">
                        {row.order_number}
                      </Link>
                      <p className="font-medium text-darkbrown">{row.customer_name}</p>
                    </div>
                    <p className="font-semibold text-emerald-700">
                      {formatCurrency(row.amount, currencySymbol)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between text-xs text-mutedtext">
                    <span>
                      {row.payment_type} · {row.payment_method}
                    </span>
                    <span>{formatDate(row.payment_date)}</span>
                  </div>
                  {row.reference_number && (
                    <p className="text-[11px] text-mutedtext">Ref: {row.reference_number}</p>
                  )}
                </div>
              )}
            />
            <Pagination count={count} page={page} onPageChange={setPage} />
          </>
        )}
      </div>

      <PaymentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        orders={orders}
        onSaved={loadData}
      />
    </div>
  )
}
