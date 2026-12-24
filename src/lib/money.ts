import { USED_IN } from './currencies'

/** "$12", "GH₵120", "CA$9.50": short, but never one plain "$" for two currencies. */
export function money(n: number, currency: string) {
  const v = Number(n), whole = Number.isInteger(v)
  const show = (currencyDisplay: 'symbol' | 'narrowSymbol') => new Intl.NumberFormat('en', {
    style: 'currency', currency, currencyDisplay, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  })
  const parts = show('symbol').formatToParts(v)
  if (parts.find((p) => p.type === 'currency')?.value !== currency) return show('symbol').format(v)
  // No short symbol: use the local one unless other currencies share it.
  const local = show('narrowSymbol')
  const mark = local.formatToParts(v).find((p) => p.type === 'currency')?.value ?? currency
  return ['$', '£', '¥', 'kr', 'Rs', '₤', 'K', 'L', 'Fr'].includes(mark) ? show('symbol').format(v) : local.format(v)
}

/** A sensible amount to move by: 0.1 at 3, 1 at 80, 100 at 25,000. */
export const stepOf = (n: number) => (n < 5 ? 0.1 : n < 20 ? 0.5 : n < 1000 ? 1 : n < 10_000 ? 10 : n < 100_000 ? 100 : 1000)
export const tidy = (n: number) => { const s = stepOf(n); return Math.max(0.1, Math.round(Math.round(n / s) * s * 100) / 100) }

const names = new Intl.DisplayNames('en', { type: 'currency' })
export const CURRENCIES = Object.keys(USED_IN).map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name))
export const currencyIn = (country: string) => CURRENCIES.find((c) => USED_IN[c.code].split(' ').includes(country))?.code

/** A first guess, from the language and region the browser is set to. */
export function guessCurrency() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (zone === 'Africa/Accra') return 'GHS'
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = /-([A-Z]{2})\b/.exec(tag)?.[1]
    const found = region && currencyIn(region)
    if (found) return found
  }
  return 'USD'
}
