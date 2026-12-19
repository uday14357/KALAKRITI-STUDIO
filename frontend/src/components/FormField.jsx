export default function FormField({ label, htmlFor, required = false, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label-text">
          {label}
          {required && <span className="ml-0.5 text-rosebrown">*</span>}
        </label>
      )}
      {children}
      {error && <p className="mt-1 text-xs font-medium text-red-700">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-mutedtext">{hint}</p>}
    </div>
  )
}
