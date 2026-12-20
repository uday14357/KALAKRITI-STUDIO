export default function BrandLogo({ compact = false, light = false }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          light ? 'bg-white/15 text-white' : 'bg-rosebrown text-white'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="h-6 w-6">
          <path
            d="M18 5C14.5 10.5 14.5 16.5 18 22C21.5 16.5 21.5 10.5 18 5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M18 22C13 18 8.5 18 5.5 21.5C9.5 24 14 24.5 18 22Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M18 22C23 18 27.5 18 30.5 21.5C26.5 24 22 24.5 18 22Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 27.5C14 29 22 29 24.5 27.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="18" cy="14" r="1.4" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`font-heading text-lg font-semibold tracking-tight ${light ? 'text-white' : 'text-darkbrown'}`}>
            Pallavi Boutique
          </div>
          <div className={`truncate text-[11px] ${light ? 'text-white/75' : 'text-mutedtext'}`}>
            Where Tradition Meets Creativity
          </div>
        </div>
      )}
    </div>
  )
}
