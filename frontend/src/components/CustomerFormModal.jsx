import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Modal from './Modal'
import FormField from './FormField'
import api from '../services/api'
import { extractErrorMessage } from '../utils/formatters'
import { useToast } from '../context/ToastContext'

const customerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required'),
  phone: z.string().trim().min(7, 'Enter a valid phone number'),
  email: z.string().trim().email('Enter a valid email address').or(z.literal('')).optional(),
  address: z.string().optional(),
  preferences: z.string().optional(),
  notes: z.string().optional(),
})

export default function CustomerFormModal({ open, onClose, customer = null, onSaved }) {
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const isEdit = Boolean(customer?.id)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      email: '',
      address: '',
      preferences: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (open) {
      setServerError('')
      reset({
        full_name: customer?.full_name || '',
        phone: customer?.phone || '',
        email: customer?.email || '',
        address: customer?.address || '',
        preferences: customer?.preferences || '',
        notes: customer?.notes || '',
      })
    }
  }, [open, customer, reset])

  const onSubmit = async (values) => {
    setServerError('')
    try {
      const payload = { ...values, email: values.email || '' }
      const { data } = isEdit
        ? await api.put(`/customers/${customer.id}/`, payload)
        : await api.post('/customers/', payload)
      toast.success(isEdit ? 'Customer updated successfully.' : 'Customer added successfully.')
      onSaved?.(data)
      onClose()
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Could not save customer details.'))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Customer' : 'Add New Customer'}
      subtitle="Store reusable customer contact details and design preferences."
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{serverError}</div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full Name" htmlFor="cust-name" required error={errors.full_name?.message}>
            <input id="cust-name" className="input-field" placeholder="e.g. Priya Sharma" {...register('full_name')} />
          </FormField>
          <FormField label="Phone Number" htmlFor="cust-phone" required error={errors.phone?.message}>
            <input id="cust-phone" className="input-field" placeholder="+91 98765 43210" {...register('phone')} />
          </FormField>
        </div>

        <FormField label="Email" htmlFor="cust-email" error={errors.email?.message}>
          <input id="cust-email" type="email" className="input-field" placeholder="Optional" {...register('email')} />
        </FormField>

        <FormField label="Address" htmlFor="cust-address" error={errors.address?.message}>
          <textarea
            id="cust-address"
            rows={2}
            className="input-field"
            placeholder="Street, city, landmark (optional)"
            {...register('address')}
          />
        </FormField>

        <FormField label="Design Preferences" htmlFor="cust-pref" error={errors.preferences?.message}>
          <textarea
            id="cust-pref"
            rows={2}
            className="input-field"
            placeholder="Preferred necklines, fabrics, fitting style..."
            {...register('preferences')}
          />
        </FormField>

        <FormField label="Notes" htmlFor="cust-notes" error={errors.notes?.message}>
          <textarea
            id="cust-notes"
            rows={2}
            className="input-field"
            placeholder="Special instructions or reminders"
            {...register('notes')}
          />
        </FormField>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Customer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
