import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Pencil,
  Plus,
  Ruler,
  Phone,
  Mail,
  MapPin,
  Trash2,
  ShoppingBag,
} from 'lucide-react'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import StatusBadge from '../components/StatusBadge'
import ConfirmDialog from '../components/ConfirmDialog'
import CustomerFormModal from '../components/CustomerFormModal'
import MeasurementFormModal from '../components/MeasurementFormModal'
import OrderFormModal from '../components/OrderFormModal'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { MEASUREMENT_FIELDS } from '../utils/constants'
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters'

export default function CustomerDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currencySymbol } = useAuth()
  const toast = useToast()

  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editCustomerOpen, setEditCustomerOpen] = useState(false)
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false)
  const [editingMeasurement, setEditingMeasurement] = useState(null)
  const [deletingMeasurement, setDeletingMeasurement] = useState(null)
  const [deleteCustomerOpen, setDeleteCustomerOpen] = useState(false)
  const [newOrderOpen, setNewOrderOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  const loadCustomer = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get(`/customers/${id}/`)
      setCustomer(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load customer profile.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadCustomer()
  }, [loadCustomer])

  const handleDeleteMeasurement = async () => {
    if (!deletingMeasurement) return
    setActionLoading(true)
    try {
      await api.delete(`/measurements/${deletingMeasurement.id}/`)
      toast.success('Measurement profile removed.')
      setDeletingMeasurement(null)
      loadCustomer()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not remove measurement profile.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteCustomer = async () => {
    setActionLoading(true)
    try {
      await api.delete(`/customers/${id}/`)
      toast.success('Customer deleted.')
      navigate('/customers', { replace: true })
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Cannot delete a customer with existing orders.'))
      setDeleteCustomerOpen(false)
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) return <LoadingState label="Loading customer profile..." />
  if (error) return <ErrorState message={error} onRetry={loadCustomer} />
  if (!customer) return null

  const summary = customer.orders_summary || {}

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div>
        <Link to="/customers" className="inline-flex items-center gap-1.5 text-xs font-medium text-mutedtext hover:text-rosebrown">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Link>
        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">{customer.full_name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mutedtext">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-rosebrown" />
                {customer.phone}
              </span>
              {customer.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-rosebrown" />
                  {customer.email}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditCustomerOpen(true)} className="btn-secondary">
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
            <button type="button" onClick={() => setNewOrderOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              New Order
            </button>
          </div>
        </div>
      </div>

      {/* Payment & Order Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Total Orders</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-darkbrown">{summary.total_orders ?? 0}</p>
          <p className="text-xs text-mutedtext">{summary.active_orders ?? 0} active</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Total Billed</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-darkbrown">
            {formatCurrency(summary.total_billed ?? 0, currencySymbol)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Total Paid</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-emerald-700">
            {formatCurrency(summary.total_paid ?? 0, currencySymbol)}
          </p>
        </div>
        <div className="card border-rosebrown/30 bg-[#FDF9F5] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Outstanding</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-rosebrown">
            {formatCurrency(summary.outstanding_balance ?? 0, currencySymbol)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Personal Info & Preferences */}
        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-heading text-lg font-semibold text-darkbrown">Profile & Preferences</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Address</dt>
                <dd className="mt-0.5 flex items-start gap-1.5 text-darkbrown">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mutedtext" />
                  <span>{customer.address || 'No address saved'}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Design Preferences</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-darkbrown">
                  {customer.preferences || 'No design preferences recorded.'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Special Instructions / Notes</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-darkbrown">{customer.notes || 'None'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Client Since</dt>
                <dd className="mt-0.5 text-mutedtext">{formatDate(customer.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-softborder pt-4">
              <button
                type="button"
                onClick={() => setDeleteCustomerOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Customer Record
              </button>
            </div>
          </div>
        </div>

        {/* Measurements & Orders */}
        <div className="space-y-6 lg:col-span-2">
          {/* Saved Measurements */}
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-softborder px-5 py-4">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-rosebrown" />
                <h2 className="font-heading text-lg font-semibold text-darkbrown">Saved Measurements</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingMeasurement(null)
                  setMeasurementModalOpen(true)
                }}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Measurement
              </button>
            </div>

            <div className="p-5">
              {(customer.measurements || []).length === 0 ? (
                <p className="py-6 text-center text-sm text-mutedtext">
                  No measurements saved yet. Add a measurement profile to reuse across orders.
                </p>
              ) : (
                <div className="space-y-4">
                  {customer.measurements.map((m) => (
                    <div key={m.id} className="rounded-xl border border-softborder bg-cream/35 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-darkbrown">{m.label}</p>
                            <StatusBadge status={m.garment_type} size="xs" />
                            {m.is_default && (
                              <span className="rounded-full bg-rosebrown/15 px-2 py-0.5 text-[10px] font-semibold text-rosebrown">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-mutedtext">
                            Updated {formatDate(m.updated_at)} · Unit: {m.unit}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMeasurement(m)
                              setMeasurementModalOpen(true)
                            }}
                            className="btn-secondary px-2.5 py-1 text-xs"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingMeasurement(m)}
                            className="btn-danger px-2.5 py-1 text-xs"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {MEASUREMENT_FIELDS.filter((f) => m[f.key] !== null && m[f.key] !== undefined && m[f.key] !== '').map(
                          (f) => (
                            <div key={f.key} className="rounded-lg border border-softborder/80 bg-white px-3 py-2">
                              <p className="text-[11px] text-mutedtext">{f.label}</p>
                              <p className="text-sm font-semibold text-darkbrown">
                                {Number(m[f.key])} {m.unit}
                              </p>
                            </div>
                          )
                        )}
                      </div>
                      {m.notes && <p className="mt-2.5 text-xs text-mutedtext">Notes: {m.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Previous Orders */}
          <div className="card">
            <div className="flex items-center gap-2 border-b border-softborder px-5 py-4">
              <ShoppingBag className="h-4 w-4 text-rosebrown" />
              <h2 className="font-heading text-lg font-semibold text-darkbrown">Order History</h2>
            </div>
            {(customer.recent_orders || []).length === 0 ? (
              <p className="p-8 text-center text-sm text-mutedtext">No orders placed by this customer yet.</p>
            ) : (
              <div className="divide-y divide-softborder/80">
                {customer.recent_orders.map((order) => (
                  <Link
                    key={order.id}
                    to={`/orders/${order.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-cream/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-rosebrown">
                        {order.order_number} · <span className="text-darkbrown">{order.dress_type}</span>
                      </p>
                      <p className="text-xs text-mutedtext">
                        Ordered {formatDate(order.order_date)} · Delivery {formatDate(order.delivery_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right text-xs">
                        <p className="font-semibold text-darkbrown">
                          {formatCurrency(order.total_amount, currencySymbol)}
                        </p>
                        <p className="text-mutedtext">
                          Bal: {formatCurrency(order.remaining_balance, currencySymbol)}
                        </p>
                      </div>
                      <StatusBadge status={order.status} size="xs" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <CustomerFormModal
        open={editCustomerOpen}
        onClose={() => setEditCustomerOpen(false)}
        customer={customer}
        onSaved={loadCustomer}
      />
      <MeasurementFormModal
        open={measurementModalOpen}
        onClose={() => setMeasurementModalOpen(false)}
        customerId={customer.id}
        measurement={editingMeasurement}
        onSaved={loadCustomer}
      />
      <OrderFormModal
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        preselectedCustomerId={customer.id}
        onSaved={loadCustomer}
      />
      <ConfirmDialog
        open={Boolean(deletingMeasurement)}
        onClose={() => setDeletingMeasurement(null)}
        onConfirm={handleDeleteMeasurement}
        title="Delete Measurement Profile"
        message={`Remove "${deletingMeasurement?.label}"? Past orders keep their own measurement snapshot.`}
        confirmLabel="Delete"
        loading={actionLoading}
      />
      <ConfirmDialog
        open={deleteCustomerOpen}
        onClose={() => setDeleteCustomerOpen(false)}
        onConfirm={handleDeleteCustomer}
        title="Delete Customer"
        message={`Delete ${customer.full_name}? Customers with existing orders cannot be deleted to preserve financial history.`}
        confirmLabel="Delete Customer"
        loading={actionLoading}
      />
    </div>
  )
}
