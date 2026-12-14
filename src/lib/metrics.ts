import type { Order, Status } from './data'
import { DM_BY_ID, DELIVERY_MEN, MAX_CLOSE_TS } from './data'

export interface Summary {
  n: number
  delivered: number
  returned: number
  lost: number
  success: number
  returnRate: number
  lostRate: number
  breached: number
  breachRate: number
  avgHours: number
  sameN: number
  sameBreached: number
  outN: number
  outBreached: number
  cityChanges: number
  cityChangeReturns: number
  unreachableHolds: number
}

const safe = (a: number, b: number) => (b > 0 ? a / b : 0)

export function summarize(orders: Order[]): Summary {
  let delivered = 0, returned = 0, lost = 0, breached = 0, hrs = 0
  let sameN = 0, sameBreached = 0, outN = 0, outBreached = 0, cityChanges = 0, ccRet = 0, unreach = 0
  for (const o of orders) {
    if (o.status === 'Delivery') delivered++
    else if (o.status === 'Return') returned++
    else lost++
    if (o.breached) breached++
    hrs += o.hours
    if (o.sameCity) { sameN++; if (o.breached) sameBreached++ } else { outN++; if (o.breached) outBreached++ }
    if (o.cityChange) { cityChanges++; if (o.status === 'Return') ccRet++ }
    unreach += o.unreachableHolds
  }
  const n = orders.length
  return {
    n, delivered, returned, lost,
    success: safe(delivered, n), returnRate: safe(returned, n), lostRate: safe(lost, n),
    breached, breachRate: safe(breached, n), avgHours: safe(hrs, n),
    sameN, sameBreached, outN, outBreached, cityChanges, cityChangeReturns: ccRet, unreachableHolds: unreach,
  }
}

export function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>()
  for (const it of items) {
    const k = key(it)
    const arr = m.get(k)
    if (arr) arr.push(it)
    else m.set(k, [it])
  }
  return m
}

export interface DmRow {
  id: number
  name: string
  area: string
  tenureDays: number
  joinTs: number
  total: number
  delivered: number
  returned: number
  lost: number
  success: number
  returnRate: number
  breachRate: number
  avgHours: number
  watch: boolean
}

export function deliveryManRows(orders: Order[]): DmRow[] {
  const g = groupBy(orders, (o) => o.dmId)
  return DELIVERY_MEN.map((d) => {
    const list = g.get(d.id) ?? []
    const s = summarize(list)
    return {
      id: d.id, name: d.name, area: d.area, tenureDays: d.tenureDays, joinTs: d.joinTs,
      total: s.n, delivered: s.delivered, returned: s.returned, lost: s.lost,
      success: s.success, returnRate: s.returnRate, breachRate: s.breachRate, avgHours: s.avgHours,
      watch: s.n > 0 && d.tenureDays > 30 && s.returnRate > 0.2,
    }
  })
}

/** Top N per city by delivered orders; ties broken by success rate, then id (same rule as SQL Q4). */
export function topPerCity(rows: DmRow[], n = 3): Map<string, DmRow[]> {
  const g = groupBy(rows.filter((r) => r.total > 0), (r) => r.area)
  const out = new Map<string, DmRow[]>()
  for (const [city, list] of g) {
    out.set(city, [...list].sort((a, b) => b.delivered - a.delivered || b.success - a.success || a.id - b.id).slice(0, n))
  }
  return out
}

export function statusCounts(orders: Order[]): Record<Status, number> {
  const c: Record<Status, number> = { Delivery: 0, Return: 0, Lost: 0 }
  for (const o of orders) c[o.status]++
  return c
}

export function dmName(id: number) {
  return DM_BY_ID.get(id)?.name ?? `#${id}`
}

export const REFERENCE_TS = MAX_CLOSE_TS
