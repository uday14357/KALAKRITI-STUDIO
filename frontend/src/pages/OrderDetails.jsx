import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Pencil,
  Plus,
  Trash2,
  Ban,
  Ruler,
  Wallet,
  Clock,
  Phone,
  Sparkles,
} from 'lucide-react'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import StatusBadge from '../components/StatusBadge'
import ConfirmDialog from '../components/ConfirmDialog'
import OrderFormModal from '../components/OrderFormModal'
import PaymentFormModal from '../components/PaymentFormModal'
import api from '../services/api'
import { MEASUREMENT_FIELDS, ORDER_STATUSES } from '../utils/constants'
import { extractErrorMessage, formatCurrency, formatDate, formatDateTime } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function OrderDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currencySymbol } = useAuth()
  const toast = useToast()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [nextStatus, setNextStatus] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  const loadOrder = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get(`/orders/${id}/`)
      setOrder(data)
      setNextStatus(data.status)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load order details.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  const handleStatusUpdate = async (e) => {
    e.preventDefault()
    if (!nextStatus) return
    setUpdatingStatus(true)
    try {
      const { data } = await api.patch(`/orders/${id}/status/`, {
        status: nextStatus,
        note: statusNote.trim(),
      })
      setOrder(data)
      setStatusNote('')
      toast.success(`Order status updated to ${data.status}.`)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update status.'))
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleCancelOrder = async () => {
    setActionLoading(true)
    try {
      const { data } = await api.patch(`/orders/${id}/status/`, {
        status: 'Cancelled',
        note: 'Order cancelled by owner (financial history preserved)',
      })
      setOrder(data)
      setNextStatus('Cancelled')
      setCancelOpen(false)
      toast.success('Order cancelled. All payment records were preserved.')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel order.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteOrder = async () => {
    setActionLoading(true)
    try {
      await api.delete(`/orders/${id}/`)
      toast.success('Order deleted.')
      navigate('/orders', { replace: true })
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Cannot delete this order.'))
      setDeleteOpen(false)
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) return <LoadingState label="Loading order details..." />
  if (error) return <ErrorState message={error} onRetry={loadOrder} />
  if (!order) return null

  const hasPayments = (order.payments || []).length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-medium text-mutedtext hover:text-rosebrown">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>

        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">{order.order_number}</h1>
              <StatusBadge status={order.status} />
              <StatusBadge status={order.payment_status} />
            </div>
            <p className="mt-1 text-sm text-mutedtext">
              Ordered {formatDate(order.order_date)} · Delivery due{' '}
              <span className="font-medium text-darkbrown">{formatDate(order.delivery_date)}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditOpen(true)} className="btn-secondary">
              <Pencil className="h-4 w-4" />
              Edit Order
            </button>
            <button type="button" onClick={() => setPaymentOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Record Payment
            </button>
          </div>
        </div>
      </div>

      {/* Financial Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Order Total</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-darkbrown">
            {formatCurrency(order.total_amount, currencySymbol)}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Total Paid</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-emerald-700">
            {formatCurrency(order.total_paid, currencySymbol)}
          </p>
          <p className="text-xs text-mutedtext">
            {(order.payments || []).length} recorded payment{(order.payments || []).length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="card border-rosebrown/40 bg-[#FDF9F5] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Remaining Balance</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-rosebrown">
            {formatCurrency(order.remaining_balance, currencySymbol)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left / Main 2 cols */}
        <div className="space-y-6 lg:col-span-2">
          {/* Garments, Design, Measurements */}
          <div className="card">
            <div className="flex items-center gap-2 border-b border-softborder px-5 py-4">
              <Sparkles className="h-4 w-4 text-rosebrown" />
              <h2 className="font-heading text-lg font-semibold text-darkbrown">Garment Details & Measurements</h2>
            </div>

            <div className="divide-y divide-softborder">
              {(order.items || []).map((item, idx) => {
                const snap = item.measurement_snapshot || {}
                const snapFields = MEASUREMENT_FIELDS.filter((f) => snap[f.key] !== undefined && snap[f.key] !== '')
                return (
                  <div key={item.id || idx} className="space-y-4 p-5">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row">
                      <div className="flex gap-4">
                        {item.design_image_url && (
                          <img
                            src={item.design_image_url}
                            alt={item.design_name || item.dress_type}
                            className="h-20 w-20 shrink-0 rounded-xl border border-softborder object-cover"
                            loading="lazy"
                          />
                        )}
                        <div>
                          <p className="font-heading text-lg font-semibold text-darkbrown">
                            {item.dress_type} <span className="text-sm font-sans font-normal text-mutedtext">× {item.quantity}</span>
                          </p>
                          {item.design_name && (
                            <p className="text-xs font-medium text-rosebrown">Design: {item.design_name}</p>
                          )}
                          {item.fabric_details && (
                            <p className="mt-1 text-xs text-mutedtext">Fabric: {item.fabric_details}</p>
                          )}
                          {item.special_instructions && (
                            <p className="mt-1 text-xs text-darkbrown">Instructions: {item.special_instructions}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-left text-xs sm:text-right">
                        <p className="font-heading text-lg font-semibold text-darkbrown">
                          {formatCurrency(item.line_total, currencySymbol)}
                        </p>
                        <p className="text-mutedtext">
                          Stitching: {formatCurrency(item.stitching_price, currencySymbol)}
                        </p>
                        {Number(item.material_cost) > 0 && (
                          <p className="text-mutedtext">Material: {formatCurrency(item.material_cost, currencySymbol)}</p>
                        )}
                        {Number(item.additional_charges) > 0 && (
                          <p className="text-mutedtext">Extra: {formatCurrency(item.additional_charges, currencySymbol)}</p>
                        )}
                        {Number(item.discount) > 0 && (
                          <p className="text-emerald-700">Discount: -{formatCurrency(item.discount, currencySymbol)}</p>
                        )}
                      </div>
                    </div>

                    {snapFields.length > 0 && (
                      <div className="rounded-xl border border-softborder bg-cream/40 p-3.5">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-mutedtext">
                          <Ruler className="h-3.5 w-3.5 text-rosebrown" />
                          Measurements — {snap.label || item.measurement_label || 'Saved Snapshot'} ({snap.unit || 'in'})
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {snapFields.map((f) => (
                            <div key={f.key} className="rounded-lg border border-softborder/70 bg-white px-2.5 py-1.5 text-xs">
                              <span className="text-mutedtext">{f.label}: </span>
                              <span className="font-semibold text-darkbrown">{snap[f.key]}</span>
                            </div>
                          ))}
                        </div>
                        {snap.notes && <p className="mt-2 text-xs text-mutedtext">Fitting note: {snap.notes}</p>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {(order.fabric_details || order.special_instructions || order.notes || order.reference_image_url) && (
              <div className="grid gap-4 border-t border-softborder bg-cream/30 p-5 sm:grid-cols-2">
                <div className="space-y-2 text-sm">
                  {order.fabric_details && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Order Fabric Details</p>
                      <p className="text-darkbrown">{order.fabric_details}</p>
                    </div>
                  )}
                  {order.special_instructions && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Special Instructions</p>
                      <p className="text-darkbrown">{order.special_instructions}</p>
                    </div>
                  )}
                  {order.notes && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Internal Notes</p>
                      <p className="text-darkbrown">{order.notes}</p>
                    </div>
                  )}
                </div>
                {order.reference_image_url && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-mutedtext">Reference Image</p>
                    <img
                      src={order.reference_image_url}
                      alt="Order reference"
                      className="max-h-48 rounded-xl border border-softborder object-cover"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Payment History */}
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-softborder px-5 py-4">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-rosebrown" />
                <h2 className="font-heading text-lg font-semibold text-darkbrown">Payment History</h2>
              </div>
              <button type="button" onClick={() => setPaymentOpen(true)} className="btn-secondary px-3 py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Payment
              </button>
            </div>

            {!hasPayments ? (
              <p className="p-8 text-center text-sm text-mutedtext">No payments have been recorded for this order yet.</p>
            ) : (
              <div className="divide-y divide-softborder/80">
                {order.payments.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-darkbrown">
                        {formatCurrency(p.amount, currencySymbol)}{' '}
                        <span className="ml-1 rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-mutedtext">
                          {p.payment_type}
                        </span>
                      </p>
                      <p className="text-xs text-mutedtext">
                        {formatDate(p.payment_date)} · {p.payment_method}
                        {p.reference_number ? ` · Ref: ${p.reference_number}` : ''}
                      </p>
                      {p.notes && <p className="mt-0.5 text-xs text-mutedtext">{p.notes}</p>}
                      {p.is_overpayment && (
                        <p className="mt-0.5 text-xs text-amber-800">Overpayment reason: {p.overpayment_reason}</p>
                      )}
                    </div>
                    <StatusBadge status="Paid" size="xs" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar Column */}
        <div className="space-y-6">
          {/* Customer card */}
          <div className="card p-5">
            <h2 className="font-heading text-lg font-semibold text-darkbrown">Customer</h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <Link
                to={`/customers/${order.customer_details?.id}`}
                className="font-semibold text-rosebrown hover:underline"
              >
                {order.customer_details?.full_name}
              </Link>
              <p className="flex items-center gap-1.5 text-mutedtext">
                <Phone className="h-3.5 w-3.5" />
                {order.customer_details?.phone}
              </p>
              {order.customer_details?.address && (
                <p className="text-xs text-mutedtext">{order.customer_details.address}</p>
              )}
              {order.customer_details?.preferences && (
                <p className="mt-2 rounded-xl bg-cream/60 p-2.5 text-xs text-darkbrown">
                  <strong>Preferences:</strong> {order.customer_details.preferences}
                </p>
              )}
            </div>
          </div>

          {/* Update Status */}
          <div className="card p-5">
            <h2 className="font-heading text-lg font-semibold text-darkbrown">Update Status</h2>
            <form onSubmit={handleStatusUpdate} className="mt-3 space-y-3">
              <select
                className="input-field"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                aria-label="Order status"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                className="input-field"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional note (e.g. Sent for embroidery)"
              />
              <button type="submit" disabled={updatingStatus} className="btn-primary w-full">
                {updatingStatus ? 'Updating...' : 'Save Status Update'}
              </button>
            </form>
          </div>

          {/* Order Timeline */}
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-rosebrown" />
              <h2 className="font-heading text-lg font-semibold text-darkbrown">Order Timeline</h2>
            </div>
            <ol className="space-y-3 border-l-2 border-softborder pl-4">
              {(order.status_history || []).map((entry) => (
                <li key={entry.id} className="relative text-xs">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-rosebrown" />
                  <p className="font-semibold text-darkbrown">
                    {entry.from_status ? `${entry.from_status} → ${entry.to_status}` : entry.to_status}
                  </p>
                  {entry.note && <p className="mt-0.5 text-mutedtext">{entry.note}</p>}
                  <p className="mt-0.5 text-[11px] text-mutedtext/80">{formatDateTime(entry.created_at)}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* Danger Actions */}
          <div className="card space-y-2.5 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Order Actions</h2>
            {order.status !== 'Cancelled' && (
              <button type="button" onClick={() => setCancelOpen(true)} className="btn-secondary w-full text-amber-800">
                <Ban className="h-4 w-4" />
                Cancel Order
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={hasPayments}
              className="btn-danger w-full"
              title={hasPayments ? 'Orders with recorded payments cannot be deleted' : 'Delete order'}
            >
              <Trash2 className="h-4 w-4" />
              Delete Order
            </button>
            {hasPayments && (
              <p className="text-[11px] text-mutedtext">
                Deletion is disabled because payment records exist. Use Cancel Order to preserve financial history.
              </p>
            )}
          </div>
        </div>
      </div>

      <OrderFormModal open={editOpen} onClose={() => setEditOpen(false)} order={order} onSaved={loadOrder} />
      <PaymentFormModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        preselectedOrder={order}
        onSaved={loadOrder}
      />
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancelOrder}
        title="Cancel Order"
        message={`Cancel order ${order.order_number}? Existing payment records will be safely preserved in history.`}
        confirmLabel="Cancel Order"
        loading={actionLoading}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteOrder}
        title="Delete Order"
        message={`Permanently delete order ${order.order_number}? This action cannot be undone.`}
        confirmLabel="Delete Order"
        loading={actionLoading}
      />
    </div>
  )
}
