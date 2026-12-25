import { EmptyState } from './States';

export function DataTable({
  columns,
  rows = [],
  rowKey = (row, idx) => row?._id || row?.id || idx,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Records added to the database will appear here automatically.',
  emptyIcon,
  onRowClick,
}) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`whitespace-nowrap px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${column.headerClassName || ''}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          className="divide-y divide-slate-100 bg-white"
          aria-busy={loading || undefined}
        >
          {loading ? (
            Array.from({ length: 4 }).map((_, rowIdx) => (
              <tr key={`skeleton-${rowIdx}`}>
                {columns.map((column) => (
                  <td key={column.key} className="px-5 py-3.5">
                    <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-0">
                <EmptyState
                  icon={emptyIcon}
                  title={emptyTitle}
                  description={emptyDescription}
                  className="py-10"
                />
              </td>
            </tr>
          ) : (
            rows.map((row, rowIdx) => (
              <tr
                key={rowKey(row, rowIdx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={`transition ${
                  onRowClick
                    ? 'cursor-pointer hover:bg-slate-50 focus:bg-slate-50 focus:outline-none'
                    : 'hover:bg-slate-50/70'
                }`}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`whitespace-nowrap px-5 py-3.5 text-slate-700 ${column.className || ''}`}
                  >
                    {column.render ? column.render(row) : row?.[column.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
