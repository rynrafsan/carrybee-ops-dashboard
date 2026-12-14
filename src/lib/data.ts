import raw from '../data/data.json'

export type Status = 'Delivery' | 'Return' | 'Lost'
export const STATUSES: Status[] = ['Delivery', 'Return', 'Lost']
export const STATUS_LABEL: Record<Status, string> = { Delivery: 'Delivered', Return: 'Returned', Lost: 'Lost' }

export interface CityChange { from: string; to: string; reason: string; ts: number }
export interface LogEvent { status: string; desc: string; city: string; ts: number }

export interface Order {
  id: number
  status: Status
  customerId: number
  dmId: number
  pickup: string
  delivery: string
  pickupTs: number
  closeTs: number
  hours: number
  sameCity: boolean
  slaHours: number
  breached: boolean
  pickupDay: string
  closeDay: string
  cityChange?: CityChange
  unreachableHolds: number
}

export interface DeliveryMan { id: number; name: string; area: string; joinTs: number; tenureDays: number }
export interface Customer { id: number; name: string; address: string; area: string; zone: string; city: string }

/** Timestamps in the source are naive local times; we treat them as UTC so nothing shifts. */
export function parseTs(s: string): number {
  const [d, t] = s.split(' ')
  const [y, m, day] = d.split('-').map(Number)
  const [hh, mm, ss] = (t ?? '00:00:00').split(':').map(Number)
  return Date.UTC(y, m - 1, day, hh, mm, ss)
}
export const dayKey = (ts: number) => new Date(ts).toISOString().slice(0, 10)
const HOUR = 3_600_000
export const DAY = 86_400_000

type RawOrder = [number, Status, number, number, string, string, string, string]
type RawLog = [number, string, string, string, string]
const R = raw as unknown as {
  cities: string[]
  orders: RawOrder[]
  logs: RawLog[]
  deliveryMen: [number, string, string, string][]
  customers: [number, string, string][]
}

export const CITIES: string[] = R.cities

export const LOGS = new Map<number, LogEvent[]>()
for (const [oid, status, desc, city, ts] of R.logs) {
  const ev = { status, desc, city, ts: parseTs(ts) }
  const list = LOGS.get(oid)
  if (list) list.push(ev)
  else LOGS.set(oid, [ev])
}

const CC_RE = /Delivery City: (\w+) -> (\w+)\. Reason: (.*)$/
function cityChangeOf(oid: number): CityChange | undefined {
  const ev = LOGS.get(oid)?.find((e) => e.desc.includes('City Change'))
  if (!ev) return undefined
  const m = ev.desc.match(CC_RE)
  if (!m) return undefined
  const reason = m[3].trim()
  return { from: m[1], to: m[2], reason: reason.charAt(0).toUpperCase() + reason.slice(1), ts: ev.ts }
}

export const ORDERS: Order[] = R.orders.map(([id, status, customerId, dmId, pickup, delivery, p, c]) => {
  const pickupTs = parseTs(p)
  const closeTs = parseTs(c)
  const hours = (closeTs - pickupTs) / HOUR
  const sameCity = pickup === delivery
  const slaHours = sameCity ? 24 : 48
  return {
    id, status, customerId, dmId, pickup, delivery, pickupTs, closeTs, hours, sameCity, slaHours,
    breached: hours > slaHours,
    pickupDay: dayKey(pickupTs),
    closeDay: dayKey(closeTs),
    cityChange: cityChangeOf(id),
    unreachableHolds: (LOGS.get(id) ?? []).filter((e) => e.desc.includes('Customer Unreachable')).length,
  }
})
export const ORDER_BY_ID = new Map(ORDERS.map((o) => [o.id, o]))

/** Latest final-status timestamp in the data: the reference "today" for tenure and recency. */
export const MAX_CLOSE_TS = Math.max(...ORDERS.map((o) => o.closeTs))
export const MIN_PICKUP_TS = Math.min(...ORDERS.map((o) => o.pickupTs))
export const MAX_PICKUP_TS = Math.max(...ORDERS.map((o) => o.pickupTs))

export const DELIVERY_MEN: DeliveryMan[] = R.deliveryMen.map(([id, name, area, j]) => {
  const joinTs = parseTs(j)
  return { id, name, area, joinTs, tenureDays: Math.floor((MAX_CLOSE_TS - joinTs) / DAY) }
})
export const DM_BY_ID = new Map(DELIVERY_MEN.map((d) => [d.id, d]))

export const CUSTOMERS: Customer[] = R.customers.map(([id, name, address]) => {
  const [area, zone, city] = address.split(',').map((s) => s.trim())
  return { id, name, address, area, zone, city }
})
export const CUSTOMER_BY_ID = new Map(CUSTOMERS.map((c) => [c.id, c]))

export const ALL_DAYS: string[] = (() => {
  const out: string[] = []
  const start = Date.UTC(2026, 2, 1)
  for (let t = start; t <= MAX_PICKUP_TS; t += DAY) out.push(dayKey(t))
  return out
})()
