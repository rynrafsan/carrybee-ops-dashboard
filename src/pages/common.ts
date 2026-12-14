import { ALL_DAYS, type Order } from '../lib/data'
import { summarize, groupBy, type Summary } from '../lib/metrics'

export function cityStats(orders: Order[], dim: 'delivery' | 'pickup' = 'delivery'): Map<string, Summary> {
  const g = groupBy(orders, (o) => (dim === 'delivery' ? o.delivery : o.pickup))
  const m = new Map<string, Summary>()
  for (const [k, v] of g) m.set(k, summarize(v))
  return m
}

/** Days covered by the current slice (by pickup day), with empty days kept so the axis stays honest. */
export function daysIn(orders: Order[], from: string, to: string) {
  return ALL_DAYS.filter((d) => d >= from && d <= to)
}

export function dailySeries(orders: Order[], days: string[]) {
  const g = groupBy(orders, (o) => o.pickupDay)
  return days.map((d) => summarize(g.get(d) ?? []))
}

/** Weekly buckets (7-day blocks from the first day in range) for KPI sparklines. */
export function weekly(orders: Order[], days: string[]): Summary[] {
  const out: Summary[] = []
  for (let i = 0; i < days.length; i += 7) {
    const block = new Set(days.slice(i, i + 7))
    const list = orders.filter((o) => block.has(o.pickupDay))
    if (list.length) out.push(summarize(list))
  }
  return out
}

export function rolling(values: (number | null)[], weights: number[], k = 7): (number | null)[] {
  return values.map((_, i) => {
    let num = 0, den = 0
    for (let j = Math.max(0, i - k + 1); j <= i; j++) {
      if (values[j] !== null) { num += (values[j] as number) * weights[j]; den += weights[j] }
    }
    return den ? num / den : null
  })
}
