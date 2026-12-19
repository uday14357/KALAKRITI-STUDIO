export function formatCurrency(value, symbol = '₹') {
  const num = Number(value ?? 0)
  if (Number.isNaN(num)) return `${symbol}0`
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatDate(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function todayISO() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function daysFromToday(dateStr) {
  if (!dateStr) return null
  const target = new Date(`${dateStr}T00:00:00`)
  const today = new Date(`${todayISO()}T00:00:00`)
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data
  if (!data) return err?.message || fallback
  if (typeof data === 'string') return data
  if (data.details && typeof data.details === 'object') {
    const firstKey = Object.keys(data.details)[0]
    const firstVal = data.details[firstKey]
    if (Array.isArray(firstVal) && firstVal[0]) return `${firstVal[0]}`
    if (typeof firstVal === 'string') return firstVal
  }
  if (data.error) return data.error
  if (data.detail) return data.detail
  return fallback
}
