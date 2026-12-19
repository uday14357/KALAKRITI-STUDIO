import { AlertCircle, RefreshCw } from 'lucide-react'

export default function ErrorState({ message = 'Unable to load data.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center">
      <AlertCircle className="mb-3 h-7 w-7 text-red-700" />
      <p className="text-sm font-medium text-red-900">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4 text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Try Again
        </button>
      )}
    </div>
  )
}
