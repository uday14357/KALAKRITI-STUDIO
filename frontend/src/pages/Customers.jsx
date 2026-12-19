import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Users, Eye, Pencil, Phone } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import DataTable from '../components/DataTable'
import Pagination from '../components/Pagination'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import CustomerFormModal from '../components/CustomerFormModal'
import api from '../services/api'
import { extractErrorMessage, formatDate } from '../utils/formatters'

export default function Customers() {
  const navigate = useNavigate()
  const [customers, setCustomers] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)

  const fetchCustomers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/customers/', {
        params: { page, search: search.trim() || undefined },
      })
      setCustomers(data.results || [])
      setCount(data.count || 0)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load customers.'))
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    const timer = setTimeout(fetchCustomers, 200)
    return () => clearTimeout(timer)
  }, [fetchCustomers])

  const columns = [
    {
      key: 'full_name',
      header: 'Customer Name',
      render: (row) => (
        <Link to={`/customers/${row.id}`} className="font-medium text-darkbrown hover:text-rosebrown">
          {row.full_name}
        </Link>
      ),
    },
    { key: 'phone', header: 'Phone Number', render: (row) => <span className="text-mutedtext">{row.phone}</span> },
    {
      key: 'email',
      header: 'Email',
      render: (row) => <span className="text-mutedtext">{row.email || '—'}</span>,
    },
    {
      key: 'total_orders',
      header: 'Total Orders',
      className: 'text-center',
      cellClassName: 'text-center',
      render: (row) => (
        <span className="inline-flex min-w-[28px] justify-center rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-darkbrown">
          {row.total_orders ?? 0}
        </span>
      ),
    },
    {
      key: 'last_order_date',
      header: 'Last Order',
      render: (row) => <span className="text-mutedtext">{formatDate(row.last_order_date)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link to={`/customers/${row.id}`} className="btn-secondary px-2.5 py-1.5 text-xs">
            <Eye className="h-3.5 w-3.5" />
            View
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditing(row)
              setModalOpen(true)
            }}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Customers</h1>
          <p className="mt-1 text-sm text-mutedtext">
            Manage boutique clients, saved body measurements, and order histories.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
          className="btn-primary w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <div className="card">
        <div className="border-b border-softborder p-4">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            placeholder="Search by customer name, phone, or email..."
            className="max-w-md"
          />
        </div>

        {loading ? (
          <LoadingState label="Loading customers..." />
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={fetchCustomers} />
          </div>
        ) : customers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title={search ? 'No matching customers' : 'No customers yet'}
              description={
                search
                  ? 'Try adjusting your search query.'
                  : 'Add your first boutique customer to save their measurements and create orders.'
              }
              action={
                !search && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null)
                      setModalOpen(true)
                    }}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Add First Customer
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={customers}
              onRowClick={(row) => navigate(`/customers/${row.id}`)}
              renderMobileCard={(row) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/customers/${row.id}`} className="font-semibold text-darkbrown">
                        {row.full_name}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-mutedtext">
                        <Phone className="h-3.5 w-3.5" />
                        {row.phone}
                      </p>
                    </div>
                    <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-darkbrown">
                      {row.total_orders ?? 0} orders
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-mutedtext">
                    <span>Last order: {formatDate(row.last_order_date)}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(row)
                          setModalOpen(true)
                        }}
                        className="font-medium text-darkbrown hover:underline"
                      >
                        Edit
                      </button>
                      <Link to={`/customers/${row.id}`} className="font-semibold text-rosebrown hover:underline">
                        View Profile
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            />
            <Pagination count={count} page={page} onPageChange={setPage} />
          </>
        )}
      </div>

      <CustomerFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        customer={editing}
        onSaved={fetchCustomers}
      />
    </div>
  )
}
