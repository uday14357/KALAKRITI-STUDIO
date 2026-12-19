import { useCallback, useEffect, useState } from 'react'
import { Plus, Sparkles, Pencil, Trash2, Upload, Eye, Image as ImageIcon } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import ConfirmDialog from '../components/ConfirmDialog'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import Pagination from '../components/Pagination'
import api from '../services/api'
import { DESIGN_CATEGORIES } from '../utils/constants'
import { extractErrorMessage, formatCurrency } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const EMPTY_DESIGN = {
  name: '',
  category: 'Blouse',
  description: '',
  estimated_price: '',
  is_available: true,
}

export default function Designs() {
  const { currencySymbol } = useAuth()
  const toast = useToast()

  const [designs, setDesigns] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_DESIGN)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const fetchDesigns = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/designs/', {
        params: {
          page,
          category: category || undefined,
          search: search.trim() || undefined,
        },
      })
      setDesigns(data.results || [])
      setCount(data.count || 0)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load designs collection.'))
    } finally {
      setLoading(false)
    }
  }, [page, category, search])

  useEffect(() => {
    const timer = setTimeout(fetchDesigns, 200)
    return () => clearTimeout(timer)
  }, [fetchDesigns])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_DESIGN)
    setImageFile(null)
    setImagePreview('')
    setUploadProgress(0)
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (design) => {
    setEditing(design)
    setForm({
      name: design.name,
      category: design.category,
      description: design.description || '',
      estimated_price: String(design.estimated_price ?? ''),
      is_available: Boolean(design.is_available),
    })
    setImageFile(null)
    setImagePreview(design.image_url || '')
    setUploadProgress(0)
    setFormError('')
    setFormOpen(true)
  }

  const handleImagePick = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) {
      setFormError('Please select a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image must be 5 MB or smaller.')
      return
    }
    setFormError('')
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!form.name.trim()) {
      setFormError('Please enter a design name.')
      return
    }
    if (form.estimated_price !== '' && Number(form.estimated_price) < 0) {
      setFormError('Estimated stitching price cannot be negative.')
      return
    }

    const fd = new FormData()
    fd.append('name', form.name.trim())
    fd.append('category', form.category)
    fd.append('description', form.description)
    fd.append('estimated_price', form.estimated_price || '0')
    fd.append('is_available', String(form.is_available))
    if (imageFile) {
      fd.append('image', imageFile)
    }

    setSaving(true)
    setUploadProgress(0)
    try {
      const config = {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded * 100) / evt.total))
        },
      }
      if (editing) {
        await api.put(`/designs/${editing.id}/`, fd, config)
        toast.success('Design updated successfully.')
      } else {
        await api.post('/designs/', fd, config)
        toast.success('Design added to collection.')
      }
      setFormOpen(false)
      fetchDesigns()
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Could not save design.'))
    } finally {
      setSaving(false)
      setUploadProgress(0)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await api.delete(`/designs/${deleting.id}/`)
      toast.success('Design removed from collection.')
      setDeleting(null)
      fetchDesigns()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete design.'))
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-darkbrown sm:text-3xl">Designs Collection</h1>
          <p className="mt-1 text-sm text-mutedtext">
            Curate dress designs to quickly reference and attach when creating customer orders.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Add New Design
        </button>
      </div>

      {/* Category Filters & Search */}
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory('')
              setPage(1)
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              category === ''
                ? 'border-rosebrown bg-rosebrown text-white'
                : 'border-softborder bg-white text-darkbrown hover:bg-beige/40'
            }`}
          >
            All
          </button>
          {DESIGN_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat)
                setPage(1)
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                category === cat
                  ? 'border-rosebrown bg-rosebrown text-white'
                  : 'border-softborder bg-white text-darkbrown hover:bg-beige/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search designs..."
          className="w-full md:w-72"
        />
      </div>

      {loading ? (
        <LoadingState label="Loading designs gallery..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchDesigns} />
      ) : designs.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={search || category ? 'No matching designs' : 'Your design gallery is empty'}
          description={
            search || category
              ? 'Try clearing your search or category filter.'
              : 'Upload blouse, kurti, lehenga, and saree design photos to reuse across customer orders.'
          }
          action={
            !search &&
            !category && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" />
                Upload First Design
              </button>
            )
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {designs.map((design) => (
              <div key={design.id} className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream">
                  {design.image_url ? (
                    <img
                      src={design.image_url}
                      alt={design.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-mutedtext/50">
                      <ImageIcon className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute right-2.5 top-2.5">
                    <StatusBadge status={design.is_available ? 'Available' : 'Archived'} size="xs" />
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-rosebrown">{design.category}</p>
                  <h3 className="mt-0.5 truncate font-heading text-lg font-semibold text-darkbrown">{design.name}</h3>
                  <p className="mt-1 text-sm font-semibold text-darkbrown">
                    {formatCurrency(design.estimated_price, currencySymbol)}
                    <span className="ml-1 text-xs font-normal text-mutedtext">est. stitching</span>
                  </p>
                  <div className="mt-auto flex items-center gap-2 border-t border-softborder pt-3">
                    <button
                      type="button"
                      onClick={() => setViewing(design)}
                      className="btn-secondary flex-1 px-2.5 py-1.5 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(design)}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                      aria-label={`Edit ${design.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(design)}
                      className="btn-danger px-2.5 py-1.5 text-xs"
                      aria-label={`Delete ${design.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="card">
            <Pagination count={count} page={page} onPageChange={setPage} />
          </div>
        </>
      )}

      {/* Add / Edit Design Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Design' : 'Add New Design'}
        subtitle="Upload an image (JPG, PNG, WebP up to 5 MB) securely through the backend."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</div>
          )}

          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-softborder bg-cream/50 p-4 sm:flex-row">
            <div className="flex h-24 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-softborder bg-white">
              {imagePreview ? (
                <img src={imagePreview} alt="Design preview" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-7 w-7 text-mutedtext/50" />
              )}
            </div>
            <div className="flex-1 text-center sm:text-left">
              <label className="btn-secondary cursor-pointer text-xs">
                <Upload className="h-4 w-4" />
                {imagePreview ? 'Change Image' : 'Upload Design Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleImagePick}
                />
              </label>
              <p className="mt-1.5 text-xs text-mutedtext">JPG, PNG, or WebP · Max 5 MB</p>
            </div>
          </div>

          {saving && uploadProgress > 0 && uploadProgress < 100 && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-cream">
                <div className="h-full bg-rosebrown transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p className="text-right text-[11px] text-mutedtext">Uploading... {uploadProgress}%</p>
            </div>
          )}

          <FormField label="Design Name" htmlFor="des-name" required>
            <input
              id="des-name"
              className="input-field"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Royal Zari Bridal Blouse"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" htmlFor="des-cat" required>
              <select
                id="des-cat"
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {DESIGN_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Estimated Stitching Price" htmlFor="des-price">
              <input
                id="des-price"
                type="number"
                min="0"
                step="0.01"
                className="input-field"
                value={form.estimated_price}
                onChange={(e) => setForm({ ...form, estimated_price: e.target.value })}
                placeholder="0.00"
              />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="des-desc">
            <textarea
              id="des-desc"
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Neckline, sleeve pattern, embroidery notes..."
            />
          </FormField>

          <label className="flex items-center gap-2 text-sm text-darkbrown">
            <input
              type="checkbox"
              checked={form.is_available}
              onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
              className="h-4 w-4 rounded border-softborder text-rosebrown"
            />
            Available for selection in new orders
          </label>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Design'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Design Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || ''}
        subtitle={viewing ? `${viewing.category} · ${viewing.is_available ? 'Available' : 'Archived'}` : ''}
        size="md"
      >
        {viewing && (
          <div className="space-y-4">
            {viewing.image_url ? (
              <img
                src={viewing.image_url}
                alt={viewing.name}
                className="max-h-80 w-full rounded-xl border border-softborder object-contain bg-cream"
              />
            ) : (
              <div className="flex h-48 items-center justify-center rounded-xl bg-cream text-mutedtext">
                <ImageIcon className="h-10 w-10" />
              </div>
            )}
            <div className="flex items-center justify-between rounded-xl bg-cream/60 px-4 py-3 text-sm">
              <span className="text-mutedtext">Estimated Stitching Price</span>
              <span className="font-heading text-xl font-semibold text-darkbrown">
                {formatCurrency(viewing.estimated_price, currencySymbol)}
              </span>
            </div>
            {viewing.description && <p className="whitespace-pre-wrap text-sm text-darkbrown">{viewing.description}</p>}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Design"
        message={`Delete "${deleting?.name}" from your collection? Existing orders will retain their records.`}
        confirmLabel="Delete Design"
        loading={deleteLoading}
      />
    </div>
  )
}
