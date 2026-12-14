import { useMemo, useState, type ReactNode } from 'react'

export interface Col<T> {
  key: string
  label: string
  render: (r: T) => ReactNode
  sort?: (r: T) => number | string
  align?: 'left' | 'right'
  width?: string
  hideSm?: boolean
}

export function DataTable<T>({ rows, cols, rowKey, initialSort, initialDir = 'desc', pageSize, onRowClick, selectedKey, caption, dense }: {
  rows: T[]
  cols: Col<T>[]
  rowKey: (r: T) => string | number
  initialSort?: string
  initialDir?: 'asc' | 'desc'
  pageSize?: number
  onRowClick?: (r: T) => void
  selectedKey?: string | number | null
  caption: string
  dense?: boolean
}) {
  const [sortKey, setSortKey] = useState(initialSort)
  const [dir, setDir] = useState<'asc' | 'desc'>(initialDir)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    const col = cols.find((c) => c.key === sortKey)
    if (!col?.sort) return rows
    const s = col.sort
    return [...rows].sort((a, b) => {
      const va = s(a), vb = s(b)
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))
      return dir === 'asc' ? cmp : -cmp
    })
  }, [rows, cols, sortKey, dir])

  const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1
  const p = Math.min(page, pages - 1)
  const visible = pageSize ? sorted.slice(p * pageSize, (p + 1) * pageSize) : sorted

  const clickSort = (c: Col<T>) => {
    if (!c.sort) return
    if (sortKey === c.key) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(c.key); setDir(typeof c.sort(rows[0] ?? ({} as T)) === 'string' ? 'asc' : 'desc') }
    setPage(0)
  }

  return (
    <div className="table-wrap">
      <div className="table-scroll">
        <table className={`tbl ${dense ? 'dense' : ''}`}>
          <caption className="sr">{caption}</caption>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key} style={{ width: c.width }} className={`${c.align === 'right' ? 'r' : ''} ${c.hideSm ? 'hide-sm' : ''}`}
                  aria-sort={sortKey === c.key ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {c.sort ? (
                    <button type="button" className={`th-btn ${sortKey === c.key ? 'on' : ''}`} onClick={() => clickSort(c)}>
                      {c.label}
                      <span className="caret" aria-hidden>{sortKey === c.key ? (dir === 'asc' ? '▲' : '▼') : ''}</span>
                    </button>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const k = rowKey(r)
              return (
                <tr key={k} className={`${onRowClick ? 'click' : ''} ${selectedKey === k ? 'sel' : ''}`}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(r) } } : undefined}>
                  {cols.map((c) => (
                    <td key={c.key} className={`${c.align === 'right' ? 'r' : ''} ${c.hideSm ? 'hide-sm' : ''}`}>{c.render(r)}</td>
                  ))}
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr><td colSpan={cols.length} className="td-empty">No rows match the current filters. Clear a filter to see more.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pageSize && pages > 1 && (
        <div className="pager">
          <span>{p * pageSize + 1}–{Math.min(sorted.length, (p + 1) * pageSize)} of {sorted.length}</span>
          <div>
            <button type="button" className="btn ghost sm" disabled={p === 0} onClick={() => setPage(p - 1)}>Previous</button>
            <button type="button" className="btn ghost sm" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Inline magnitude bar for a 0–1 value. */
export function Meter({ value, color, max = 1 }: { value: number; color: string; max?: number }) {
  return (
    <span className="meter" aria-hidden>
      <span style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%`, background: color }} />
    </span>
  )
}
