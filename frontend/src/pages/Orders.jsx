import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, ShoppingBag, Eye, Pencil } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import DataTable from '../components/DataTable'
import Pagination from '../components/Pagination'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import OrderFormModal from '../components/OrderFormModal'
import api from '../services/api'
import { ORDER_STATUSES } from '../utils/constants'
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'

export default function Orders() {
  const { currencySymbol } = useAuth()
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/orders/', {
        params: {
          page,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        },
      })
      setOrders(data.results || [])
      setCount(data.count || 0)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load orders.'))
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, search])

  useEffect(() => {
    const timer = setTimeout(fetchOrders, 200)
    return () => clearTimeout(timer)
  }, [fetchOrders])

  const openEditOrder = async (orderId) => {
    try {
      const { data } = await api.get(`/orders/${orderId}/`)
      setEditingOrder(data)
      setModalOpen(true)
    } catch {
      navigate(`/orders/${orderId}`)
    }
  }

  const columns = [
    {
      key: 'order_number',
      header: 'Order ID',
      render: (row) => (
        <Link to={`/orders/${row.id}`} className="whitespace-nowrap font-semibold text-rosebrown hover:underline">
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
    { key: 'dress_type', header: 'Dress Type' },
    {
      key: 'order_date',
      header: 'Order Date',
      render: (row) => <span className="whitespace-nowrap text-mutedtext">{formatDate(row.order_date)}</span>,
    },
    {
      key: 'delivery_date',
      header: 'Delivery Date',
      render: (row) => <span className="whitespace-nowrap font-medium text-darkbrown">{formatDate(row.delivery_date)}</span>,
    },
    {
      key: 'total_amount',
      header: 'Total',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap font-medium',
      render: (row) => formatCurrency(row.total_amount, currencySymbol),
    },
    {
      key: 'total_paid',
      header: 'Paid / Advance',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap text-emerald-700 font-medium',
      render: (row) => formatCurrency(row.total_paid, currencySymbol),
    },
    {
      key: 'remaining_balance',
      header: 'Balance',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap font-semibold',
      render: (row) => (
        <span className={Number(row.remaining_balance) > 0 ? 'text-rosebrown' : 'text-emerald-700'}>
          {formatCurrency(row.remaining_balance, currencySymbol)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link to={`/orders/${row.id}`} className="btn-secondary px-2.5 py-1.5 text-xs">
            <Eye className="h-3.5 w-3.5" />
            View
          </Link>
          <button type="button" onClick={() => openEditOrder(row.id)} className="btn-secondary px-2.5 py-1.5 text-xs">
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Orders</h1>
          <p className="mt-1 text-sm text-mutedtext">
            Track stitching orders, measurements, delivery schedules, and balances.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingOrder(null)
            setModalOpen(true)
          }}
          className="btn-primary w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          New Order
        </button>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('')
            setPage(1)
          }}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
            statusFilter === ''
              ? 'border-rosebrown bg-rosebrown text-white'
              : 'border-softborder bg-white text-darkbrown hover:bg-beige/40'
          }`}
        >
          All Orders
        </button>
        {ORDER_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setStatusFilter(s)
              setPage(1)
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === s
                ? 'border-rosebrown bg-rosebrown text-white'
                : 'border-softborder bg-white text-darkbrown hover:bg-beige/40'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="border-b border-softborder p-4">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            placeholder="Search by order ID, customer name, or phone..."
            className="max-w-md"
          />
        </div>

        {loading ? (
          <LoadingState label="Loading orders..." />
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={fetchOrders} />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ShoppingBag}
              title={search || statusFilter ? 'No matching orders' : 'No orders yet'}
              description={
                search || statusFilter
                  ? 'Try clearing your search or status filter.'
                  : 'Create your first custom stitching order to get started.'
              }
              action={
                !search &&
                !statusFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrder(null)
                      setModalOpen(true)
                    }}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Create First Order
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={orders}
              onRowClick={(row) => navigate(`/orders/${row.id}`)}
              renderMobileCard={(row) => (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/orders/${row.id}`} className="text-xs font-semibold text-rosebrown">
                        {row.order_number}
                      </Link>
                      <p className="font-semibold text-darkbrown">{row.customer_name}</p>
                      <p className="text-xs text-mutedtext">
                        {row.dress_type} · Due {formatDate(row.delivery_date)}
                      </p>
                    </div>
                    <StatusBadge status={row.status} size="xs" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-cream/60 p-2.5 text-center text-xs">
                    <div>
                      <p className="text-mutedtext">Total</p>
                      <p className="font-semibold text-darkbrown">
                        {formatCurrency(row.total_amount, currencySymbol)}
                      </p>
                    </div>
                    <div>
                      <p className="text-mutedtext">Paid</p>
                      <p className="font-semibold text-emerald-700">
                        {formatCurrency(row.total_paid, currencySymbol)}
                      </p>
                    </div>
                    <div>
                      <p className="text-mutedtext">Balance</p>
                      <p className="font-semibold text-rosebrown">
                        {formatCurrency(row.remaining_balance, currencySymbol)}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => openEditOrder(row.id)}
                      className="font-medium text-darkbrown hover:underline"
                    >
                      Edit
                    </button>
                    <Link to={`/orders/${row.id}`} className="font-semibold text-rosebrown hover:underline">
                      View Details
                    </Link>
                  </div>
                </div>
              )}
            />
            <Pagination count={count} page={page} onPageChange={setPage} />
          </>
        )}
      </div>

      <OrderFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        order={editingOrder}
        onSaved={fetchOrders}
      />
    </div>
  )
}
