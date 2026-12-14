import { useMemo, useRef, useState } from 'react'
import type { Summary } from '../lib/metrics'
import { mix, inkOn, type Tokens } from '../lib/theme'
import { fmtInt, fmtPct, pp, fmtHours } from '../lib/format'

export type HiveMetric = 'success' | 'breach' | 'return' | 'volume'
export const HIVE_METRICS: { value: HiveMetric; label: string }[] = [
  { value: 'success', label: 'Success rate' },
  { value: 'breach', label: 'SLA breach' },
  { value: 'return', label: 'Return rate' },
  { value: 'volume', label: 'Orders' },
]

// Cells sit on a pointy-top hex grid, placed roughly where each city lies on the map of Bangladesh.
const LAYOUT: Record<string, [number, number]> = {
  Rajshahi: [0.5, 0], Bogura: [1.5, 0], Mymensingh: [2.5, 0], Sylhet: [3.5, 0],
  Gazipur: [2, 1],
  Dhaka: [1.5, 2], Narayanganj: [2.5, 2], Cumilla: [3.5, 2],
  Khulna: [1, 3], Barishal: [2, 3], Feni: [3, 3],
  Chattogram: [3.5, 4],
}
const GHOSTS: [number, number][] = [[1, 1], [3, 1], [0.5, 2], [1.5, 4], [2.5, 4]]

const R = 54
const W = Math.sqrt(3) * R
const RH = 1.5 * R
const PAD = 6
const VBW = PAD * 2 + 4.5 * W
const VBH = PAD * 2 + 4 * RH + 2 * R

function center([col, row]: [number, number]): [number, number] {
  return [PAD + col * W + W / 2, PAD + row * RH + R]
}
function hexPath(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k - 90)
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`
  })
  return `M${pts.join('L')}Z`
}

function metricValue(m: HiveMetric, s: Summary) {
  return m === 'success' ? s.success : m === 'breach' ? s.breachRate : m === 'return' ? s.returnRate : s.n
}
function metricText(m: HiveMetric, s: Summary) {
  return m === 'volume' ? fmtInt(s.n) : fmtPct(metricValue(m, s), 0)
}

export function HiveMap({ stats, network, metric, selected, onToggle, t }: {
  stats: Map<string, Summary>
  network: Summary
  metric: HiveMetric
  selected: string[]
  onToggle: (city: string) => void
  t: Tokens
}) {
  const [hover, setHover] = useState<string | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const maxN = useMemo(() => Math.max(1, ...[...stats.values()].map((s) => s.n)), [stats])

  const colorFor = (s: Summary | undefined) => {
    if (!s || s.n === 0) return t.surface2
    if (metric === 'volume') return mix(t.seqLow, t.seqHigh, Math.sqrt(s.n / maxN))
    const higherBetter = metric === 'success'
    const diff = metricValue(metric, s) - metricValue(metric, network)
    const g = Math.max(-1, Math.min(1, (higherBetter ? diff : -diff) / 0.15))
    return g >= 0 ? mix(t.divNeutral, t.divGood, g) : mix(t.divNeutral, t.divBad, -g)
  }

  const hs = hover ? stats.get(hover) : undefined
  const hc = hover ? center(LAYOUT[hover]) : null

  return (
    <div className="hive" ref={wrap}>
      <svg viewBox={`0 0 ${VBW.toFixed(0)} ${VBH.toFixed(0)}`} className="hive-svg" role="group" aria-label="City hive map. Each hexagon is a delivery city; select one to filter the dashboard.">
        {GHOSTS.map((g, i) => {
          const [cx, cy] = center(g)
          return <path key={i} d={hexPath(cx, cy, R - 3)} className="hive-ghost" />
        })}
        {Object.entries(LAYOUT).map(([city, pos]) => {
          const [cx, cy] = center(pos)
          const s = stats.get(city)
          const fill = colorFor(s)
          const ink = inkOn(fill, t)
          const isSel = selected.includes(city)
          const dim = selected.length > 0 && !isSel
          const longName = city.length > 9
          return (
            <g key={city} className={`hive-cell ${dim ? 'dim' : ''} ${isSel ? 'sel' : ''}`} tabIndex={0} role="button" aria-pressed={isSel}
              aria-label={s ? `${city}: ${fmtInt(s.n)} orders, success ${fmtPct(s.success)}, SLA breach ${fmtPct(s.breachRate)}, return ${fmtPct(s.returnRate)}` : city}
              onMouseEnter={() => setHover(city)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(city)} onBlur={() => setHover(null)}
              onClick={() => onToggle(city)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(city) } }}>
              <path d={hexPath(cx, cy, R - 3)} fill={fill} className="hive-hex" />
              {isSel && <path d={hexPath(cx, cy, R - 4.5)} fill="none" stroke={t.honey} strokeWidth={4} />}
              <text x={cx} y={cy - 14} textAnchor="middle" fill={ink} className="hive-city" style={{ fontStretch: longName ? '80%' : '92%' }}>{city}</text>
              <text x={cx} y={cy + 9} textAnchor="middle" fill={ink} className="hive-val">{s && s.n ? metricText(metric, s) : '–'}</text>
              <text x={cx} y={cy + 26} textAnchor="middle" fill={ink} className="hive-n" opacity={0.82}>{s ? `${fmtInt(s.n)} orders` : ''}</text>
            </g>
          )
        })}
      </svg>
      {hover && hs && hc && (
        <div className="hive-tip" style={{ left: `${(hc[0] / VBW) * 100}%`, top: `${((hc[1] - R) / VBH) * 100}%` }} role="status">
          <strong>{hover}</strong>
          <dl>
            <dt>Orders</dt><dd>{fmtInt(hs.n)}</dd>
            <dt>Success</dt><dd>{fmtPct(hs.success)} <em>{pp(hs.success - network.success)}</em></dd>
            <dt>SLA breach</dt><dd>{fmtPct(hs.breachRate)} <em>{pp(hs.breachRate - network.breachRate)}</em></dd>
            <dt>Returns</dt><dd>{fmtPct(hs.returnRate)}</dd>
            <dt>Avg aging</dt><dd>{fmtHours(hs.avgHours)}</dd>
          </dl>
          <span className="hive-tip-hint">{selected.includes(hover) ? 'Select to remove filter' : 'Select to filter by this city'}</span>
        </div>
      )}
      <HiveLegend metric={metric} network={network} t={t} />
    </div>
  )
}

function HiveLegend({ metric, network, t }: { metric: HiveMetric; network: Summary; t: Tokens }) {
  if (metric === 'volume') {
    return (
      <div className="hive-legend">
        <span>Fewer orders</span>
        <span className="hl-bar" style={{ background: `linear-gradient(90deg, ${t.seqLow}, ${t.seqHigh})` }} />
        <span>More orders</span>
      </div>
    )
  }
  const label = metric === 'success' ? 'success rate' : metric === 'breach' ? 'SLA breach rate' : 'return rate'
  return (
    <div className="hive-legend">
      <span>Worse</span>
      <span className="hl-bar" style={{ background: `linear-gradient(90deg, ${t.divBad}, ${t.divNeutral} 50%, ${t.divGood})` }}>
        <i className="hl-mid" />
      </span>
      <span>Better</span>
      <span className="hl-note">than the network {label} of {fmtPct(metricValue(metric, network))}, full colour at 15 points</span>
    </div>
  )
}
