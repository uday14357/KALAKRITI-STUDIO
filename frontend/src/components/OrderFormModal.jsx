import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, Upload, UserPlus, X } from 'lucide-react'
import Modal from './Modal'
import FormField from './FormField'
import CustomerFormModal from './CustomerFormModal'
import MeasurementFormModal from './MeasurementFormModal'
import api from '../services/api'
import { DRESS_TYPES, ORDER_STATUSES, PAYMENT_METHODS } from '../utils/constants'
import { extractErrorMessage, formatCurrency, todayISO } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const newBlankItem = () => ({
  dress_type: 'Blouse',
  design: '',
  measurement: '',
  fabric_details: '',
  special_instructions: '',
  quantity: 1,
  stitching_price: '',
  material_cost: '0',
  additional_charges: '0',
  discount: '0',
})

function calcLineTotal(item) {
  const qty = Math.max(Number(item.quantity) || 1, 1)
  const stitch = Math.max(Number(item.stitching_price) || 0, 0)
  const mat = Math.max(Number(item.material_cost) || 0, 0)
  const extra = Math.max(Number(item.additional_charges) || 0, 0)
  const disc = Math.max(Number(item.discount) || 0, 0)
  return Math.max(qty * (stitch + mat + extra) - disc, 0)
}

export default function OrderFormModal({ open, onClose, order = null, preselectedCustomerId = '', onSaved }) {
  const { currencySymbol } = useAuth()
  const toast = useToast()
  const isEdit = Boolean(order?.id)

  const [customers, setCustomers] = useState([])
  const [designs, setDesigns] = useState([])
  const [measurements, setMeasurements] = useState([])
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [showNewMeasurement, setShowNewMeasurement] = useState(false)
  const [measurementTargetIdx, setMeasurementTargetIdx] = useState(0)

  const [customerId, setCustomerId] = useState('')
  const [orderDate, setOrderDate] = useState(todayISO())
  const [deliveryDate, setDeliveryDate] = useState('')
  const [status, setStatus] = useState('Pending')
  const [fabricDetails, setFabricDetails] = useState('')
  const [specialInstructions, setSpecialInstructions] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState([newBlankItem()])
  const [advancePayment, setAdvancePayment] = useState('0')
  const [advanceMethod, setAdvanceMethod] = useState('Cash')
  const [advanceRef, setAdvanceRef] = useState('')
  const [refImageFile, setRefImageFile] = useState(null)
  const [refImagePreview, setRefImagePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    api.get('/customers/?page_size=100').then(({ data }) => setCustomers(data.results || data)).catch(() => {})
    api.get('/designs/?page_size=100&is_available=true').then(({ data }) => setDesigns(data.results || data)).catch(() => {})

    if (order) {
      setCustomerId(order.customer || '')
      setOrderDate(order.order_date || todayISO())
      setDeliveryDate(order.delivery_date || '')
      setStatus(order.status || 'Pending')
      setFabricDetails(order.fabric_details || '')
      setSpecialInstructions(order.special_instructions || '')
      setNotes(order.notes || '')
      setRefImageFile(null)
      setRefImagePreview(order.reference_image_url || '')
      setItems(
        (order.items || []).length > 0
          ? order.items.map((it) => ({
              dress_type: it.dress_type || 'Blouse',
              design: it.design || '',
              measurement: it.measurement || '',
              fabric_details: it.fabric_details || '',
              special_instructions: it.special_instructions || '',
              quantity: it.quantity || 1,
              stitching_price: String(it.stitching_price ?? '0'),
              material_cost: String(it.material_cost ?? '0'),
              additional_charges: String(it.additional_charges ?? '0'),
              discount: String(it.discount ?? '0'),
            }))
          : [newBlankItem()]
      )
      setAdvancePayment('0')
    } else {
      const plus7 = new Date()
      plus7.setDate(plus7.getDate() + 7)
      const defDelivery = `${plus7.getFullYear()}-${String(plus7.getMonth() + 1).padStart(2, '0')}-${String(
        plus7.getDate()
      ).padStart(2, '0')}`
      setCustomerId(preselectedCustomerId || '')
      setOrderDate(todayISO())
      setDeliveryDate(defDelivery)
      setStatus('Pending')
      setFabricDetails('')
      setSpecialInstructions('')
      setNotes('')
      setItems([newBlankItem()])
      setAdvancePayment('0')
      setAdvanceMethod('Cash')
      setAdvanceRef('')
      setRefImageFile(null)
      setRefImagePreview('')
    }
  }, [open, order, preselectedCustomerId])

  useEffect(() => {
    if (!open || !customerId) {
      setMeasurements([])
      return
    }
    api
      .get(`/customers/${customerId}/measurements/`)
      .then(({ data }) => setMeasurements(Array.isArray(data) ? data : data.results || []))
      .catch(() => setMeasurements([]))
  }, [open, customerId])

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(customerId)),
    [customers, customerId]
  )

  const orderTotal = useMemo(() => items.reduce((sum, it) => sum + calcLineTotal(it), 0), [items])
  const remainingAfterAdvance = useMemo(
    () => Math.max(orderTotal - (Number(advancePayment) || 0), 0),
    [orderTotal, advancePayment]
  )

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const handleDesignSelect = (idx, designId) => {
    const design = designs.find((d) => String(d.id) === String(designId))
    if (!design) {
      updateItem(idx, { design: '' })
      return
    }
    updateItem(idx, {
      design: design.id,
      dress_type: design.category || items[idx].dress_type,
      stitching_price: items[idx].stitching_price || String(design.estimated_price || '0'),
    })
  }

  const handleRefImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('Reference image must be 5 MB or smaller.')
      return
    }
    setRefImageFile(file)
    setRefImagePreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!customerId) {
      setError('Please select a customer or add a new one.')
      return
    }
    if (!deliveryDate) {
      setError('Please choose an expected delivery date.')
      return
    }
    if (deliveryDate < orderDate) {
      setError('Delivery date cannot be earlier than the order date.')
      return
    }
    if (!isEdit && Number(advancePayment || 0) > orderTotal) {
      setError(`Advance payment cannot exceed the order total (${formatCurrency(orderTotal, currencySymbol)}).`)
      return
    }

    const formattedItems = items.map((it) => ({
      dress_type: it.dress_type,
      design: it.design || null,
      measurement: it.measurement || null,
      fabric_details: it.fabric_details || '',
      special_instructions: it.special_instructions || '',
      quantity: Math.max(Number(it.quantity) || 1, 1),
      stitching_price: String(Number(it.stitching_price) || 0),
      material_cost: String(Number(it.material_cost) || 0),
      additional_charges: String(Number(it.additional_charges) || 0),
      discount: String(Number(it.discount) || 0),
    }))

    setSaving(true)
    try {
      let resp
      if (refImageFile) {
        const fd = new FormData()
        fd.append('customer', customerId)
        fd.append('order_date', orderDate)
        fd.append('delivery_date', deliveryDate)
        fd.append('status', status)
        fd.append('fabric_details', fabricDetails)
        fd.append('special_instructions', specialInstructions)
        fd.append('notes', notes)
        fd.append('items', JSON.stringify(formattedItems))
        if (!isEdit) {
          fd.append('advance_payment', String(Number(advancePayment) || 0))
          fd.append('advance_payment_method', advanceMethod)
          fd.append('advance_reference_number', advanceRef)
        }
        fd.append('reference_image', refImageFile)
        resp = isEdit
          ? await api.put(`/orders/${order.id}/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
          : await api.post('/orders/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      } else {
        const payload = {
          customer: customerId,
          order_date: orderDate,
          delivery_date: deliveryDate,
          status,
          fabric_details: fabricDetails,
          special_instructions: specialInstructions,
          notes,
          items: formattedItems,
          ...(!isEdit
            ? {
                advance_payment: String(Number(advancePayment) || 0),
                advance_payment_method: advanceMethod,
                advance_reference_number: advanceRef,
              }
            : {}),
        }
        resp = isEdit ? await api.put(`/orders/${order.id}/`, payload) : await api.post('/orders/', payload)
      }

      toast.success(isEdit ? 'Order updated successfully.' : `Order ${resp.data.order_number} created.`)
      onSaved?.(resp.data)
      onClose()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save order. Please check all fields.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={isEdit ? `Edit Order ${order.order_number}` : 'Create New Order'}
        subtitle="Add customer, garment items, measurements, pricing, and delivery schedule."
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
          )}

          {/* Customer Information */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-semibold text-darkbrown">1. Customer Information</h3>
              <button
                type="button"
                onClick={() => setShowNewCustomer(true)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add New Customer
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Select Customer" htmlFor="ord-customer" required>
                <select
                  id="ord-customer"
                  className="input-field"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Choose an existing customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Customer Phone" htmlFor="ord-phone">
                <input
                  id="ord-phone"
                  className="input-field"
                  value={selectedCustomer?.phone || ''}
                  disabled
                  placeholder="Auto-filled on selection"
                />
              </FormField>
            </div>
          </section>

          {/* Garment Items & Measurements */}
          <section className="space-y-3 border-t border-softborder pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-semibold text-darkbrown">2. Dress & Measurements</h3>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, newBlankItem()])}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Garment Item
              </button>
            </div>

            <div className="space-y-4">
              {items.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-softborder bg-cream/40 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">
                      Garment #{idx + 1} · Line Total:{' '}
                      <span className="text-darkbrown">{formatCurrency(calcLineTotal(item), currencySymbol)}</span>
                    </p>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField label="Dress Type" required>
                      <select
                        className="input-field"
                        value={item.dress_type}
                        onChange={(e) => updateItem(idx, { dress_type: e.target.value })}
                      >
                        {DRESS_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Saved Design">
                      <select
                        className="input-field"
                        value={item.design}
                        onChange={(e) => handleDesignSelect(idx, e.target.value)}
                      >
                        <option value="">Custom / None</option>
                        {designs.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.category} · {formatCurrency(d.estimated_price, currencySymbol)})
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Measurements">
                      <div className="flex gap-1.5">
                        <select
                          className="input-field"
                          value={item.measurement}
                          onChange={(e) => updateItem(idx, { measurement: e.target.value })}
                          disabled={!customerId}
                        >
                          <option value="">{customerId ? 'Select saved...' : 'Select customer first'}</option>
                          {measurements.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label} ({m.garment_type})
                            </option>
                          ))}
                        </select>
                        {customerId && (
                          <button
                            type="button"
                            onClick={() => {
                              setMeasurementTargetIdx(idx)
                              setShowNewMeasurement(true)
                            }}
                            className="btn-secondary shrink-0 px-2.5"
                            title="Add new measurement profile"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </FormField>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <FormField label="Qty">
                      <input
                        type="number"
                        min="1"
                        className="input-field"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Stitching Price">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.stitching_price}
                        onChange={(e) => updateItem(idx, { stitching_price: e.target.value })}
                        placeholder="0"
                      />
                    </FormField>
                    <FormField label="Material Cost">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.material_cost}
                        onChange={(e) => updateItem(idx, { material_cost: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Extra Charges">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.additional_charges}
                        onChange={(e) => updateItem(idx, { additional_charges: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Discount">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.discount}
                        onChange={(e) => updateItem(idx, { discount: e.target.value })}
                      />
                    </FormField>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <FormField label="Item Fabric Details">
                      <input
                        className="input-field"
                        value={item.fabric_details}
                        onChange={(e) => updateItem(idx, { fabric_details: e.target.value })}
                        placeholder="e.g. 1.5m Raw silk with cotton lining"
                      />
                    </FormField>
                    <FormField label="Item Instructions">
                      <input
                        className="input-field"
                        value={item.special_instructions}
                        onChange={(e) => updateItem(idx, { special_instructions: e.target.value })}
                        placeholder="e.g. Deep V-back with tassels"
                      />
                    </FormField>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dates, Reference Image, Notes */}
          <section className="space-y-4 border-t border-softborder pt-5">
            <h3 className="font-heading text-base font-semibold text-darkbrown">3. Schedule & Order Notes</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Order Date" htmlFor="ord-date" required>
                <input
                  id="ord-date"
                  type="date"
                  className="input-field"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                />
              </FormField>
              <FormField label="Expected Delivery Date" htmlFor="ord-delivery" required>
                <input
                  id="ord-delivery"
                  type="date"
                  className="input-field"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </FormField>
              <FormField label="Order Status" htmlFor="ord-status">
                <select
                  id="ord-status"
                  className="input-field"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Overall Fabric Details" htmlFor="ord-fabric">
                <textarea
                  id="ord-fabric"
                  rows={2}
                  className="input-field"
                  value={fabricDetails}
                  onChange={(e) => setFabricDetails(e.target.value)}
                  placeholder="Customer-provided or boutique fabric summary"
                />
              </FormField>
              <FormField label="Special Instructions" htmlFor="ord-inst">
                <textarea
                  id="ord-inst"
                  rows={2}
                  className="input-field"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Trial dates, embroidery notes, finishing details"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Internal Notes" htmlFor="ord-notes">
                <textarea
                  id="ord-notes"
                  rows={2}
                  className="input-field"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes for tailoring team"
                />
              </FormField>
              <FormField label="Design Reference Image" hint="JPG, PNG, or WebP up to 5 MB">
                <div className="flex items-center gap-3">
                  <label className="btn-secondary cursor-pointer text-xs">
                    <Upload className="h-4 w-4" />
                    {refImagePreview ? 'Replace Image' : 'Upload Image'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleRefImageChange} />
                  </label>
                  {refImagePreview && (
                    <div className="relative h-14 w-14 overflow-hidden rounded-lg border border-softborder">
                      <img src={refImagePreview} alt="Reference preview" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setRefImageFile(null)
                          setRefImagePreview('')
                        }}
                        className="absolute right-0.5 top-0.5 rounded-full bg-darkbrown/80 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </FormField>
            </div>
          </section>

          {/* Payment Summary */}
          <section className="space-y-4 rounded-2xl border border-rosebrown/30 bg-[#FDF9F5] p-5">
            <h3 className="font-heading text-base font-semibold text-darkbrown">4. Total & Payment Summary</h3>
            {!isEdit && (
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Advance Payment" htmlFor="ord-adv">
                  <input
                    id="ord-adv"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input-field"
                    value={advancePayment}
                    onChange={(e) => setAdvancePayment(e.target.value)}
                  />
                </FormField>
                <FormField label="Payment Method" htmlFor="ord-adv-method">
                  <select
                    id="ord-adv-method"
                    className="input-field"
                    value={advanceMethod}
                    onChange={(e) => setAdvanceMethod(e.target.value)}
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Reference No." htmlFor="ord-adv-ref">
                  <input
                    id="ord-adv-ref"
                    className="input-field"
                    value={advanceRef}
                    onChange={(e) => setAdvanceRef(e.target.value)}
                    placeholder="Optional"
                  />
                </FormField>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-softborder pt-3 text-sm">
              <div>
                <p className="text-xs text-mutedtext">Order Total</p>
                <p className="font-heading text-2xl font-semibold text-darkbrown">
                  {formatCurrency(orderTotal, currencySymbol)}
                </p>
              </div>
              {!isEdit && (
                <div className="text-right">
                  <p className="text-xs text-mutedtext">Remaining Balance After Advance</p>
                  <p className="font-heading text-xl font-semibold text-rosebrown">
                    {formatCurrency(remainingAfterAdvance, currencySymbol)}
                  </p>
                </div>
              )}
              {isEdit && (
                <p className="max-w-xs text-xs text-mutedtext">
                  Record additional payments from the Order Details or Payments page to keep full payment history.
                </p>
              )}
            </div>
          </section>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving Order...' : isEdit ? 'Save Order Changes' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>

      <CustomerFormModal
        open={showNewCustomer}
        onClose={() => setShowNewCustomer(false)}
        onSaved={(newCust) => {
          setCustomers((prev) => [newCust, ...prev])
          setCustomerId(newCust.id)
        }}
      />

      {customerId && (
        <MeasurementFormModal
          open={showNewMeasurement}
          onClose={() => setShowNewMeasurement(false)}
          customerId={customerId}
          defaultGarmentType={items[measurementTargetIdx]?.dress_type || 'Blouse'}
          onSaved={(newM) => {
            setMeasurements((prev) => [newM, ...prev])
            updateItem(measurementTargetIdx, { measurement: newM.id })
          }}
        />
      )}
    </>
  )
}
