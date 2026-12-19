export default function StatCard({ label, value, helper, icon: Icon, highlight = false }) {
  return (
    <div
      className={`card flex items-start justify-between gap-3 p-5 transition-shadow hover:shadow-soft ${
        highlight ? 'border-rosebrown/40 bg-[#FDF9F5]' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-mutedtext">{label}</p>
        <p className="mt-2 font-heading text-2xl font-semibold text-darkbrown sm:text-[28px]">{value}</p>
        {helper && <p className="mt-1 text-xs text-mutedtext">{helper}</p>}
      </div>
      {Icon && (
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            highlight ? 'bg-rosebrown text-white' : 'bg-cream text-rosebrown'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  )
}
