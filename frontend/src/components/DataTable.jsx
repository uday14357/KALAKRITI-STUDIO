export default function DataTable({ columns, data, keyExtractor = (row) => row.id, renderMobileCard, onRowClick }) {
  return (
    <>
      {/* Desktop / Tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-softborder bg-cream/60 text-xs font-semibold uppercase tracking-wide text-mutedtext">
              {columns.map((col) => (
                <th key={col.key} className={`whitespace-nowrap px-4 py-3.5 ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-softborder/80">
            {data.map((row) => (
              <tr
                key={keyExtractor(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-cream/40' : 'hover:bg-cream/25'}`}
              >
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3.5 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="divide-y divide-softborder md:hidden">
        {data.map((row) => (
          <div key={keyExtractor(row)} className="p-4">
            {renderMobileCard ? (
              renderMobileCard(row)
            ) : (
              <div className="space-y-1.5">
                {columns.map((col) => (
                  <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-xs font-medium text-mutedtext">{col.header}</span>
                    <div className="text-right text-darkbrown">{col.render ? col.render(row) : row[col.key]}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
