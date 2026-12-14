import type { Status } from './data'

export type ThemeName = 'light' | 'dark'

export interface Tokens {
  plane: string
  surface: string
  surface2: string
  ink: string
  ink2: string
  ink3: string
  line: string
  axis: string
  honey: string
  status: Record<Status, string>
  same: string
  outside: string
  goodText: string
  badText: string
  divNeutral: string
  divGood: string
  divBad: string
  seqLow: string
  seqHigh: string
}

// Status and route colours were run through the dataviz palette validator for both surfaces.
export const TOKENS: Record<ThemeName, Tokens> = {
  light: {
    plane: '#EDF0F3', surface: '#FFFFFF', surface2: '#F5F7F9',
    ink: '#14202B', ink2: '#566676', ink3: '#7F8F9E', line: '#E3E8ED', axis: '#C5CED7',
    honey: '#F5B300',
    status: { Delivery: '#13896F', Return: '#E0852F', Lost: '#C9364B' },
    same: '#2F6BD8', outside: '#C98A00',
    goodText: '#0B6B54', badText: '#A8283D',
    divNeutral: '#E6EAEE', divGood: '#0F7A62', divBad: '#B52D44',
    seqLow: '#DCE7F8', seqHigh: '#1E4FA6',
  },
  dark: {
    plane: '#0E151D', surface: '#16202B', surface2: '#1C2834',
    ink: '#E7EDF3', ink2: '#9DAEBE', ink3: '#71849A', line: '#263240', axis: '#3B4A5B',
    honey: '#F5B300',
    status: { Delivery: '#25A98A', Return: '#D28A26', Lost: '#E04A78' },
    same: '#4A86EE', outside: '#C98E12',
    goodText: '#52CBA6', badText: '#F28098',
    divNeutral: '#2A3644', divGood: '#2BB08F', divBad: '#E5546F',
    seqLow: '#1F2E42', seqHigh: '#7AAAF6',
  },
}

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function toLin(c: number) {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}
function fromLin(v: number) {
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
  return Math.round(Math.min(1, Math.max(0, s)) * 255)
}
/** Mix two colours in linear RGB (t = 0 gives a, 1 gives b). */
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a).map(toLin)
  const B = hexToRgb(b).map(toLin)
  const c = A.map((v, i) => fromLin(v + (B[i] - v) * t))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map(toLin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function inkOn(fill: string, t: Tokens) {
  return luminance(fill) > 0.32 ? '#14202B' : '#FFFFFF'
}
