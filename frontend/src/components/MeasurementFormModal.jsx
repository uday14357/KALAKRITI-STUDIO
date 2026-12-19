import { useEffect, useState } from 'react'
import Modal from './Modal'
import FormField from './FormField'
import api from '../services/api'
import { DRESS_TYPES, MEASUREMENT_FIELDS, MEASUREMENT_FIELDS_BY_TYPE } from '../utils/constants'
import { extractErrorMessage } from '../utils/formatters'
import { useToast } from '../context/ToastContext'

const EMPTY_FORM = {
  label: 'Standard Fit',
  garment_type: 'Blouse',
  unit: 'in',
  bust: '',
  waist: '',
  hip: '',
  shoulder: '',
  sleeve_length: '',
  armhole: '',
  neck_front: '',
  neck_back: '',
  garment_length: '',
  bottom_length: '',
  thigh: '',
  ankle: '',
  notes: '',
  is_default: false,
}

export default function MeasurementFormModal({ open, onClose, customerId, measurement = null, defaultGarmentType = 'Blouse', onSaved }) {
  const toast = useToast()
  const isEdit = Boolean(measurement?.id)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    if (measurement) {
      const next = { ...EMPTY_FORM }
      Object.keys(EMPTY_FORM).forEach((k) => {
        next[k] = measurement[k] ?? (k === 'is_default' ? false : '')
      })
      setForm(next)
    } else {
      setForm({ ...EMPTY_FORM, garment_type: defaultGarmentType || 'Blouse' })
    }
  }, [open, measurement, defaultGarmentType])

  const visibleKeys = MEASUREMENT_FIELDS_BY_TYPE[form.garment_type] || MEASUREMENT_FIELDS.map((f) => f.key)
  const visibleFields = MEASUREMENT_FIELDS.filter((f) => visibleKeys.includes(f.key))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.label.trim()) {
      setError('Please enter a label for this measurement profile.')
      return
    }
    setSaving(true)
    setError('')
    const payload = {
      label: form.label.trim(),
      garment_type: form.garment_type,
      unit: form.unit,
      notes: form.notes,
      is_default: form.is_default,
    }
    MEASUREMENT_FIELDS.forEach(({ key }) => {
      payload[key] = form[key] === '' || form[key] === null ? null : form[key]
    })

    try {
      const { data } = isEdit
        ? await api.put(`/measurements/${measurement.id}/`, payload)
        : await api.post(`/customers/${customerId}/measurements/`, payload)
      toast.success(isEdit ? 'Measurements updated.' : 'Measurements saved.')
      onSaved?.(data)
      onClose()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save measurements.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Measurements' : 'Add Body Measurements'}
      subtitle="Fields adjust automatically based on the selected garment type."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Profile Label" htmlFor="m-label" required>
            <input
              id="m-label"
              className="input-field"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="e.g. Bridal Blouse"
            />
          </FormField>
          <FormField label="Garment Type" htmlFor="m-type" required>
            <select
              id="m-type"
              className="input-field"
              value={form.garment_type}
              onChange={(e) => setForm({ ...form, garment_type: e.target.value })}
            >
              {DRESS_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Unit" htmlFor="m-unit">
            <select
              id="m-unit"
              className="input-field"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            >
              <option value="in">Inches (in)</option>
              <option value="cm">Centimeters (cm)</option>
            </select>
          </FormField>
        </div>

        <div className="rounded-xl border border-softborder bg-cream/40 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-mutedtext">
            {form.garment_type} Measurements ({form.unit})
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {visibleFields.map(({ key, label }) => (
              <FormField key={key} label={label} htmlFor={`m-${key}`}>
                <input
                  id={`m-${key}`}
                  type="number"
                  step="0.25"
                  min="0"
                  className="input-field"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  placeholder="—"
                />
              </FormField>
            ))}
          </div>
        </div>

        <FormField label="Fitting Notes" htmlFor="m-notes">
          <textarea
            id="m-notes"
            rows={2}
            className="input-field"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="e.g. Loose armhole, padded cups, side zip"
          />
        </FormField>

        <label className="flex items-center gap-2 text-sm text-darkbrown">
          <input
            type="checkbox"
            checked={form.is_default}
            onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            className="h-4 w-4 rounded border-softborder text-rosebrown focus:ring-rosebrown"
          />
          Set as default measurement profile for {form.garment_type}
        </label>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : isEdit ? 'Update Measurements' : 'Save Measurements'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
