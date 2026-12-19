import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Package, Pencil, History, AlertTriangle } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import DataTable from '../components/DataTable'
import Pagination from '../components/Pagination'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import api from '../services/api'
import { FABRIC_CATEGORIES, INVENTORY_UNITS } from '../utils/constants'
import { extractErrorMessage, formatCurrency, formatDateTime } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const TXN_LABELS = {
  ADD: 'Stock Added',
  USAGE: 'Used in Order',
  ADJUST_IN: 'Adjustment (+)',
  ADJUST_OUT: 'Adjustment (-)',
}

const EMPTY_ITEM = {
  fabric_name: '',
  fabric_category: 'Silk',
  colour: '',
  quantity: '',
  unit: 'meter',
  purchase_price: '0',
  supplier_name: '',
  minimum_stock_threshold: '5',
  notes: '',
}

export default function Inventory() {
  const { user, currencySymbol } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [items, setItems] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [stockFilter, setStockFilter] = useState(searchParams.get('stock') || '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_ITEM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [txnModalItem, setTxnModalItem] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [txnLoading, setTxnLoading] = useState(false)
  const [txnForm, setTxnForm] = useState({ transaction_type: 'ADD', quantity_change: '', notes: '' })
  const [txnError, setTxnError] = useState('')
  const [txnSaving, setTxnSaving] = useState(false)

  const fetchItems = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/inventory/', {
        params: {
          page,
          search: search.trim() || undefined,
          fabric_category: category || undefined,
          stock_status: stockFilter || undefined,
        },
      })
      setItems(data.results || [])
      setCount(data.count || 0)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load inventory.'))
    } finally {
      setLoading(false)
    }
  }, [page, search, category, stockFilter])

  useEffect(() => {
    const timer = setTimeout(fetchItems, 200)
    return () => clearTimeout(timer)
  }, [fetchItems])

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...EMPTY_ITEM,
      minimum_stock_threshold: String(user?.default_low_stock_threshold ?? 5),
    })
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({
      fabric_name: item.fabric_name,
      fabric_category: item.fabric_category,
      colour: item.colour || '',
      quantity: String(item.quantity),
      unit: item.unit,
      purchase_price: String(item.purchase_price),
      supplier_name: item.supplier_name || '',
      minimum_stock_threshold: String(item.minimum_stock_threshold),
      notes: item.notes || '',
    })
    setFormError('')
    setFormOpen(true)
  }

  const handleSaveItem = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!form.fabric_name.trim()) {
      setFormError('Fabric name is required.')
      return
    }
    if (Number(form.quantity) < 0) {
      setFormError('Quantity cannot be negative.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.put(`/inventory/${editing.id}/`, form)
        toast.success('Inventory item updated.')
      } else {
        await api.post('/inventory/', form)
        toast.success('Inventory item added.')
      }
      setFormOpen(false)
      fetchItems()
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Could not save inventory item.'))
    } finally {
      setSaving(false)
    }
  }

  const openTransactions = async (item) => {
    setTxnModalItem(item)
    setTxnForm({ transaction_type: 'ADD', quantity_change: '', notes: '' })
    setTxnError('')
    setTxnLoading(true)
    try {
      const { data } = await api.get(`/inventory/${item.id}/transactions/`)
      setTransactions(Array.isArray(data) ? data : [])
    } catch {
      setTransactions([])
    } finally {
      setTxnLoading(false)
    }
  }

  const handleAddTransaction = async (e) => {
    e.preventDefault()
    if (!txnModalItem) return
    setTxnError('')
    if (!txnForm.quantity_change || Number(txnForm.quantity_change) <= 0) {
      setTxnError('Enter a quantity greater than zero.')
      return
    }
    setTxnSaving(true)
    try {
      const { data } = await api.post(`/inventory/${txnModalItem.id}/transactions/`, txnForm)
      toast.success('Stock updated and recorded in history.')
      setTxnModalItem(data.item)
      setTransactions((prev) => [data.transaction, ...prev])
      setTxnForm({ transaction_type: 'ADD', quantity_change: '', notes: '' })
      fetchItems()
    } catch (err) {
      setTxnError(extractErrorMessage(err, 'Could not record stock update.'))
    } finally {
      setTxnSaving(false)
    }
  }

  const columns = [
    {
      key: 'fabric_name',
      header: 'Fabric Name',
      render: (row) => (
        <div>
          <p className="font-medium text-darkbrown">{row.fabric_name}</p>
          {row.is_low_stock && (
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
              <AlertTriangle className="h-3 w-3" />
              Alert threshold: {Number(row.minimum_stock_threshold)} {row.unit}
            </p>
          )}
        </div>
      ),
    },
    { key: 'fabric_category', header: 'Type' },
    { key: 'colour', header: 'Colour', render: (row) => row.colour || '—' },
    {
      key: 'quantity',
      header: 'Available',
      render: (row) => (
        <span className="font-semibold text-darkbrown">
          {Number(row.quantity)} <span className="text-xs font-normal text-mutedtext">{row.unit}</span>
        </span>
      ),
    },
    {
      key: 'purchase_price',
      header: 'Purchase Price',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (row) => formatCurrency(row.purchase_price, currencySymbol),
    },
    { key: 'supplier_name', header: 'Supplier', render: (row) => row.supplier_name || '—' },
    {
      key: 'stock_status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.stock_status} size="xs" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <button type="button" onClick={() => openTransactions(row)} className="btn-secondary px-2.5 py-1.5 text-xs">
            <History className="h-3.5 w-3.5" />
            Stock
          </button>
          <button type="button" onClick={() => openEdit(row)} className="btn-secondary px-2.5 py-1.5 text-xs">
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
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Inventory</h1>
          <p className="mt-1 text-sm text-mutedtext">
            Track fabrics and materials manually with low-stock alerts and full movement history.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Add Inventory Item
        </button>
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 border-b border-softborder p-4 md:flex-row md:items-center md:justify-between">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            placeholder="Search fabric name, colour, or supplier..."
            className="w-full md:max-w-sm"
          />
          <div className="flex flex-wrap gap-2">
            <select
              className="input-field w-auto text-xs"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by fabric category"
            >
              <option value="">All Categories</option>
              {FABRIC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              className="input-field w-auto text-xs"
              value={stockFilter}
              onChange={(e) => {
                const val = e.target.value
                setStockFilter(val)
                setPage(1)
                if (val) setSearchParams({ stock: val })
                else setSearchParams({})
              }}
              aria-label="Filter by stock status"
            >
              <option value="">All Stock Status</option>
              <option value="low_or_out">Low / Out of Stock</option>
              <option value="low">Low Stock Only</option>
              <option value="out">Out of Stock</option>
              <option value="in_stock">In Stock</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading fabric inventory..." />
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={fetchItems} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Package}
              title={search || category || stockFilter ? 'No matching inventory items' : 'No inventory items yet'}
              description={
                search || category || stockFilter
                  ? 'Try adjusting your filters.'
                  : 'Add fabrics, linings, laces, and trims to keep track of available stock.'
              }
              action={
                !search &&
                !category &&
                !stockFilter && (
                  <button type="button" onClick={openCreate} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    Add First Fabric
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={items}
              renderMobileCard={(row) => (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-darkbrown">{row.fabric_name}</p>
                      <p className="text-xs text-mutedtext">
                        {row.fabric_category}
                        {row.colour ? ` · ${row.colour}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={row.stock_status} size="xs" />
                  </div>
                  <div className="flex items-center justify-between text-xs text-mutedtext">
                    <span>
                      Qty:{' '}
                      <strong className="text-darkbrown">
                        {Number(row.quantity)} {row.unit}
                      </strong>
                    </span>
                    <span>Price: {formatCurrency(row.purchase_price, currencySymbol)}</span>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => openTransactions(row)} className="btn-secondary px-2.5 py-1 text-xs">
                      <History className="h-3.5 w-3.5" />
                      Stock History
                    </button>
                    <button type="button" onClick={() => openEdit(row)} className="btn-secondary px-2.5 py-1 text-xs">
                      Edit
                    </button>
                  </div>
                </div>
              )}
            />
            <Pagination count={count} page={page} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Add / Edit Inventory Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Inventory Item' : 'Add Inventory Item'}
        subtitle="Set a minimum stock threshold to trigger low-stock alerts."
        size="md"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Fabric Name" htmlFor="inv-name" required>
              <input
                id="inv-name"
                className="input-field"
                value={form.fabric_name}
                onChange={(e) => setForm({ ...form, fabric_name: e.target.value })}
                placeholder="e.g. Banarasi Raw Silk"
              />
            </FormField>
            <FormField label="Category" htmlFor="inv-cat" required>
              <select
                id="inv-cat"
                className="input-field"
                value={form.fabric_category}
                onChange={(e) => setForm({ ...form, fabric_category: e.target.value })}
              >
                {FABRIC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Colour" htmlFor="inv-colour">
              <input
                id="inv-colour"
                className="input-field"
                value={form.colour}
                onChange={(e) => setForm({ ...form, colour: e.target.value })}
                placeholder="e.g. Maroon"
              />
            </FormField>
            <FormField label="Quantity" htmlFor="inv-qty" required>
              <input
                id="inv-qty"
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="0"
              />
            </FormField>
            <FormField label="Unit" htmlFor="inv-unit">
              <select
                id="inv-unit"
                className="input-field"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              >
                {INVENTORY_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Purchase Price" htmlFor="inv-price">
              <input
                id="inv-price"
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.purchase_price}
                onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
              />
            </FormField>
            <FormField label="Low-Stock Threshold" htmlFor="inv-thresh">
              <input
                id="inv-thresh"
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.minimum_stock_threshold}
                onChange={(e) => setForm({ ...form, minimum_stock_threshold: e.target.value })}
              />
            </FormField>
            <FormField label="Supplier Name" htmlFor="inv-supp">
              <input
                id="inv-supp"
                className="input-field"
                value={form.supplier_name}
                onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
                placeholder="Optional"
              />
            </FormField>
          </div>

          <FormField label="Notes" htmlFor="inv-notes">
            <textarea
              id="inv-notes"
              rows={2}
              className="input-field"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Width, quality, reorder notes..."
            />
          </FormField>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement & History Modal */}
      <Modal
        open={Boolean(txnModalItem)}
        onClose={() => setTxnModalItem(null)}
        title={txnModalItem ? `Stock History — ${txnModalItem.fabric_name}` : 'Stock History'}
        subtitle={
          txnModalItem
            ? `Available: ${Number(txnModalItem.quantity)} ${txnModalItem.unit} · Status: ${txnModalItem.stock_status}`
            : ''
        }
        size="lg"
      >
        {txnModalItem && (
          <div className="space-y-5">
            <form onSubmit={handleAddTransaction} className="space-y-3 rounded-xl border border-softborder bg-cream/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">Record Stock Change</p>
              {txnError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{txnError}</div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Action">
                  <select
                    className="input-field"
                    value={txnForm.transaction_type}
                    onChange={(e) => setTxnForm({ ...txnForm, transaction_type: e.target.value })}
                  >
                    <option value="ADD">Add Stock (+)</option>
                    <option value="USAGE">Record Usage (-)</option>
                    <option value="ADJUST_IN">Adjustment (+)</option>
                    <option value="ADJUST_OUT">Adjustment (-)</option>
                  </select>
                </FormField>
                <FormField label={`Quantity (${txnModalItem.unit})`} required>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input-field"
                    value={txnForm.quantity_change}
                    onChange={(e) => setTxnForm({ ...txnForm, quantity_change: e.target.value })}
                    placeholder="0.00"
                  />
                </FormField>
                <FormField label="Notes">
                  <input
                    className="input-field"
                    value={txnForm.notes}
                    onChange={(e) => setTxnForm({ ...txnForm, notes: e.target.value })}
                    placeholder="Reason / supplier bill"
                  />
                </FormField>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={txnSaving} className="btn-primary px-4 py-2 text-xs">
                  {txnSaving ? 'Recording...' : 'Update Stock'}
                </button>
              </div>
            </form>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-mutedtext">Movement Log</p>
              {txnLoading ? (
                <LoadingState label="Loading history..." />
              ) : transactions.length === 0 ? (
                <p className="py-6 text-center text-sm text-mutedtext">No stock movements recorded yet.</p>
              ) : (
                <div className="divide-y divide-softborder rounded-xl border border-softborder">
                  {transactions.map((t) => {
                    const isPositive = t.transaction_type === 'ADD' || t.transaction_type === 'ADJUST_IN'
                    return (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                        <div>
                          <p className="font-semibold text-darkbrown">{TXN_LABELS[t.transaction_type] || t.transaction_type}</p>
                          <p className="text-mutedtext">
                            {formatDateTime(t.created_at)}
                            {t.notes ? ` · ${t.notes}` : ''}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`font-semibold ${isPositive ? 'text-emerald-700' : 'text-red-700'}`}>
                            {isPositive ? '+' : '-'}
                            {Number(t.quantity_change)} {txnModalItem.unit}
                          </p>
                          <p className="text-mutedtext">
                            Balance: {Number(t.balance_after)} {txnModalItem.unit}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
