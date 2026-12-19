const STATUS_STYLES = {
  // Order statuses
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Stitching: 'bg-[#F3E9E2] text-[#7A513E] border-[#E2CFC2]',
  'Quality Check': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Delivered: 'bg-stone-100 text-stone-700 border-stone-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
  // Payment statuses
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200',
  Unpaid: 'bg-red-50 text-red-700 border-red-200',
  // Inventory statuses
  'In Stock': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Low Stock': 'bg-amber-50 text-amber-800 border-amber-200',
  'Out of Stock': 'bg-red-50 text-red-700 border-red-200',
  // Availability
  Available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Archived: 'bg-stone-100 text-stone-600 border-stone-200',
}

export default function StatusBadge({ status, size = 'sm' }) {
  const classes = STATUS_STYLES[status] || 'bg-cream text-darkbrown border-softborder'
  const sizing = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border font-medium ${sizing} ${classes}`}>
      {status}
    </span>
  )
}
