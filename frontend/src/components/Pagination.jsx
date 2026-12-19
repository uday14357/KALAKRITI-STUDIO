import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({ count, page, pageSize = 20, onPageChange }) {
  if (!count || count <= pageSize) return null
  const totalPages = Math.ceil(count / pageSize)
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, count)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-softborder px-4 py-3 text-sm text-mutedtext sm:flex-row">
      <p>
        Showing <span className="font-medium text-darkbrown">{start}</span>–
        <span className="font-medium text-darkbrown">{end}</span> of{' '}
        <span className="font-medium text-darkbrown">{count}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>
        <span className="px-2 text-xs font-medium text-darkbrown">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
