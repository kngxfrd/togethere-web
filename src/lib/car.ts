/** What a car looks like, worked out from what its owner typed ("Blue Toyota Vitz"). */
export type Body = 'hatch' | 'sedan' | 'suv' | 'pickup' | 'van' | 'truck'
export type Paint = { name: string; hex: string }

/** The colours offered as swatches, most common on the road first. */
export const PAINTS: Paint[] = [
  { name: 'White', hex: '#f2f3f4' }, { name: 'Black', hex: '#1e2024' }, { name: 'Silver', hex: '#c3c7cc' }, { name: 'Grey', hex: '#787d85' },
  { name: 'Blue', hex: '#2359b8' }, { name: 'Navy', hex: '#1d2c52' }, { name: 'Red', hex: '#bf1f27' }, { name: 'Wine', hex: '#6b1a2b' },
  { name: 'Green', hex: '#23623f' }, { name: 'Gold', hex: '#b99a5b' }, { name: 'Brown', hex: '#63452f' }, { name: 'Beige', hex: '#d8c8a8' },
  { name: 'Orange', hex: '#dd6418' }, { name: 'Yellow', hex: '#f0b80f' },
]
const ALSO: Record<string, string> = {
  gray: 'Grey', ash: 'Grey', charcoal: 'Grey', graphite: 'Grey', gunmetal: 'Grey', cream: 'Beige', champagne: 'Gold', bronze: 'Brown', maroon: 'Wine', burgundy: 'Wine', purple: '#573a7d', pink: '#d987a4', teal: '#1f6f74', turquoise: '#2f9aa0',
}
/** The plain names people use. One of these in the text always wins over the model. */
export const BODIES: [Body, string][] = [['sedan', 'Saloon'], ['hatch', 'Hatchback'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['van', 'Van'], ['truck', 'Truck']]
const SAID: [Body, RegExp][] = [['sedan', /\b(saloon|salon|sedan)\b/], ['hatch', /\bhatch(back)?\b/], ['suv', /\b(suv|4x4|jeep)\b/], ['pickup', /\bpick-?up\b/], ['van', /\b(mini)?(van|bus)\b/], ['truck', /\b(truck|lorry)\b/]]
const MODELS: [Body, RegExp][] = [
  ['truck', /canter|\bnpr\b|\bnkr\b|\bnqr\b|\bdyna\b|\bbongo\b|\bporter\b|\brhino\b|\bhino\b|\bk ?2[57]00\b|actros|atego|\bdaf\b|\bscania\b|sinotruk|howo|\btata ace\b/],
  ['pickup', /hilux|ranger|navara|\bl200\b|triton|amarok|d-?max|f-?150|silverado|tacoma|tundra|gladiator|cybertruck|pick-?up/],
  ['van', /sienna|odyssey|hiace|urvan|caravan|sprinter|transit|vito|voxy|\bnoah\b|alphard|carnival|sedona|starex|\bh-?1\b|kangoo|berlingo|\bvan\b|minibus|sharan|touran|ertiga|innova|zafira/],
  ['suv', /rav ?-?4|cr-?v|hr-?v|tucson|santa ?fe|creta|venue|palisade|sportage|sorento|seltos|x-?trail|qashqai|juke|rogue|pathfinder|patrol|murano|duster|captur|prado|land ?cruiser|highlander|fortuner|4-?runner|venza|c-?hr|escape|kuga|explorer|edge|ecosport|tiguan|touareg|t-?roc|\bq[357]\b|\bx[1-7]\b|\bg[lc][abces]\b|\bml\b|jeep|wrangler|cherokee|compass|vitara|brezza|pajero|outlander|\basx\b|forester|cx-?\d|range ?rover|defender|discovery|evoque|macan|cayenne|\bsuv\b|nexon|scorpio|thar|2008|3008|5008/],
  ['hatch', /vitz|yaris|aygo|starlet|glanza|picanto|morning|\brio\b|\bi10\b|\bi20\b|i30|getz|swift|baleno|celerio|alto|wagon ?r|ignis|fiesta|focus|\bka\b|polo|golf|\bup\b|clio|twingo|megane|kwid|sandero|micra|march|\bnote\b|\bleaf\b|\bfit\b|jazz|demio|mazda ?2|spark|matiz|aveo|\b20[5-8]\b|\bc[1-3]\b|corsa|astra|fiat|panda|punto|\bmini\b|fabia|ibiza|prius|auris|tiago|hatch/],
]
const bare = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** The first colour word in the text, with the colour it means. */
export function paintOf(text: string): (Paint & { word: string }) | null {
  for (const w of bare(text).split(/[^a-z]+/)) {
    const p = PAINTS.find((x) => x.name.toLowerCase() === w)
    if (p) return { ...p, word: w }
    const a = ALSO[w]
    if (a) { const q = PAINTS.find((x) => x.name === a); return { name: w[0].toUpperCase() + w.slice(1), hex: q?.hex ?? a, word: w } }
  }
  return null
}
export const bodyOf = (text: string): Body => [...SAID, ...MODELS].find(([, re]) => re.test(bare(text)))?.[0] ?? 'sedan'
/** Splits "Blue Geely Coolray SUV" into the parts the form asks for, and puts them back. */
export function split(text: string) {
  const all = modelOf(text), last = BODIES.find(([, n]) => all.toLowerCase().endsWith(` ${n.toLowerCase()}`))
  return { paint: paintOf(text)?.name ?? '', model: last ? all.slice(0, -last[1].length - 1).trim() : all, body: last?.[0] ?? null }
}
export const join = ({ paint, model, body }: { paint: string; model: string; body: Body | null }) =>
  [paintOf(model) ? '' : paint, model.trim(), body && bodyOf(model) !== body ? BODIES.find(([b]) => b === body)![1] : ''].filter(Boolean).join(' ').slice(0, 60)
export const carOk = (text: string) => !!paintOf(text) && modelOf(text).length > 1
export const modelOf = (text: string) => { const p = paintOf(text); return (p ? text.replace(new RegExp(`\\b${p.word}\\b`, 'i'), '') : text).replace(/\s+/g, ' ').trim() }
