export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-softborder bg-white/70 px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-cream text-rosebrown">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="font-heading text-lg font-semibold text-darkbrown">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-mutedtext">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
