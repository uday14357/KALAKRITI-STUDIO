import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import Modal from './Modal'
import FormField from './FormField'
import api from '../services/api'
import { PAYMENT_METHODS, PAYMENT_TYPES } from '../utils/constants'
import { extractErrorMessage, formatCurrency, todayISO } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function PaymentFormModal({ open, onClose, preselectedOrder = null, orders = [], onSaved }) {
  const { currencySymbol } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    order: '',
    amount: '',
    payment_date: todayISO(),
    payment_method: 'Cash',
    payment_type: 'Installment',
    reference_number: '',
    notes: '',
    allow_overpayment: false,
    overpayment_reason: '',
    allow_duplicate: false,
  })
  const [needsOverpayConfirm, setNeedsOverpayConfirm] = useState(false)
  const [needsDupConfirm, setNeedsDupConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const availableOrders = preselectedOrder ? [preselectedOrder] : orders
  const selectedOrder = availableOrders.find((o) => String(o.id) === String(form.order)) || preselectedOrder

  useEffect(() => {
    if (!open) return
    setError('')
    setNeedsOverpayConfirm(false)
    setNeedsDupConfirm(false)
    const remaining = preselectedOrder ? Number(preselectedOrder.remaining_balance || 0) : 0
    setForm({
      order: preselectedOrder?.id || '',
      amount: remaining > 0 ? String(remaining) : '',
      payment_date: todayISO(),
      payment_method: 'Cash',
      payment_type: preselectedOrder && Number(preselectedOrder.total_paid || 0) === 0 ? 'Advance' : 'Final',
      reference_number: '',
      notes: '',
      allow_overpayment: false,
      overpayment_reason: '',
      allow_duplicate: false,
    })
  }, [open, preselectedOrder])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.order) {
      setError('Please select an order.')
      return
    }
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Enter a payment amount greater than zero.')
      return
    }
    if (needsOverpayConfirm && (!form.allow_overpayment || !form.overpayment_reason.trim())) {
      setError('Please confirm overpayment and provide a reason before saving.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/payments/', form)
      toast.success('Payment recorded successfully.')
      onSaved?.(data)
      onClose()
    } catch (err) {
      const details = err?.response?.data?.details
      if (details?.code === 'overpayment_warning' || (Array.isArray(details?.code) && details.code[0] === 'overpayment_warning')) {
        setNeedsOverpayConfirm(true)
      }
      if (details?.code === 'duplicate_warning' || (Array.isArray(details?.code) && details.code[0] === 'duplicate_warning')) {
        setNeedsDupConfirm(true)
      }
      setError(extractErrorMessage(err, 'Could not record payment.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Internal payment ledger entry only. No online payment gateway is triggered."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
        )}

        <FormField label="Order" htmlFor="pay-order" required>
          <select
            id="pay-order"
            className="input-field"
            value={form.order}
            disabled={Boolean(preselectedOrder)}
            onChange={(e) => {
              const id = e.target.value
              const match = availableOrders.find((o) => String(o.id) === String(id))
              const rem = match ? Number(match.remaining_balance || 0) : 0
              setForm((prev) => ({
                ...prev,
                order: id,
                amount: rem > 0 ? String(rem) : prev.amount,
              }))
              setNeedsOverpayConfirm(false)
              setNeedsDupConfirm(false)
            }}
          >
            <option value="">Select an order...</option>
            {availableOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.order_number} — {o.customer_name} (Bal: {formatCurrency(o.remaining_balance, currencySymbol)})
              </option>
            ))}
          </select>
        </FormField>

        {selectedOrder && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-softborder bg-cream/60 p-3 text-center text-xs">
            <div>
              <p className="text-mutedtext">Order Total</p>
              <p className="mt-0.5 font-semibold text-darkbrown">
                {formatCurrency(selectedOrder.total_amount, currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-mutedtext">Paid So Far</p>
              <p className="mt-0.5 font-semibold text-emerald-700">
                {formatCurrency(selectedOrder.total_paid, currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-mutedtext">Remaining</p>
              <p className="mt-0.5 font-semibold text-rosebrown">
                {formatCurrency(selectedOrder.remaining_balance, currencySymbol)}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Amount Received" htmlFor="pay-amount" required>
            <input
              id="pay-amount"
              type="number"
              step="0.01"
              min="0.01"
              className="input-field"
              value={form.amount}
              onChange={(e) => {
                setForm({ ...form, amount: e.target.value })
                setNeedsOverpayConfirm(false)
                setNeedsDupConfirm(false)
              }}
              placeholder="0.00"
            />
          </FormField>
          <FormField label="Payment Date" htmlFor="pay-date" required>
            <input
              id="pay-date"
              type="date"
              className="input-field"
              value={form.payment_date}
              onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Payment Method" htmlFor="pay-method" required>
            <select
              id="pay-method"
              className="input-field"
              value={form.payment_method}
              onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Payment Type" htmlFor="pay-type">
            <select
              id="pay-type"
              className="input-field"
              value={form.payment_type}
              onChange={(e) => setForm({ ...form, payment_type: e.target.value })}
            >
              {PAYMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="Reference Number" htmlFor="pay-ref" hint="Optional UPI / bank transaction reference">
          <input
            id="pay-ref"
            className="input-field"
            value={form.reference_number}
            onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
            placeholder="e.g. UPI423512..."
          />
        </FormField>

        <FormField label="Notes" htmlFor="pay-notes">
          <textarea
            id="pay-notes"
            rows={2}
            className="input-field"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional notes"
          />
        </FormField>

        {needsOverpayConfirm && (
          <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="font-medium">This amount exceeds the order's remaining balance.</p>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.allow_overpayment}
                onChange={(e) => setForm({ ...form, allow_overpayment: e.target.checked })}
                className="h-4 w-4 rounded border-amber-400 text-rosebrown"
              />
              I confirm this overpayment is intentional.
            </label>
            <FormField label="Reason for Overpayment" htmlFor="pay-overpay-reason" required>
              <input
                id="pay-overpay-reason"
                className="input-field"
                value={form.overpayment_reason}
                onChange={(e) => setForm({ ...form, overpayment_reason: e.target.value })}
                placeholder="e.g. Customer added extra rush fee or store credit"
              />
            </FormField>
          </div>
        )}

        {needsDupConfirm && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.allow_duplicate}
                onChange={(e) => setForm({ ...form, allow_duplicate: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-amber-400 text-rosebrown"
              />
              <span>
                A matching payment was recorded moments ago. Check this box to confirm this is a separate payment.
              </span>
            </label>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Recording...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
