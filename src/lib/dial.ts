// Calling codes: country, then [code, how many digits follow it, the digit dialled first at home,
// 1 if numbers can really start with 0, how its numbers start when the code is shared].
// Made from Google's libphonenumber data.
type Entry = [code: number, digits: string, home?: string, zero?: number, starts?: string]
const DIAL: Record<string, Entry> = {
 AC: [247, '5'],
 AD: [376, '6, 9'],
 AE: [971, '8-9', '0'],
 AF: [93, '9', '0'],
 AG: [1, '10', '1', 0, '268'],
 AI: [1, '10', '1', 0, '264'],
 AL: [355, '8-9', '0'],
 AM: [374, '8', '0'],
 AO: [244, '9'],
 AR: [54, '10-11', '0'],
 AS: [1, '10', '1', 0, '684'],
 AT: [43, '4-13', '0'],
 AU: [61, '9', '0'],
 AW: [297, '7'],
 AX: [358, '6-10', '0', 0, '18'],
 AZ: [994, '9', '0'],
 BA: [387, '8-9', '0'],
 BB: [1, '10', '1', 0, '246'],
 BD: [880, '6-10', '0'],
 BE: [32, '8-9', '0'],
 BF: [226, '8', '', 1],
 BG: [359, '6-9', '0'],
 BH: [973, '8'],
 BI: [257, '8'],
 BJ: [229, '10', '', 1],
 BL: [590, '9', '0'],
 BM: [1, '10', '1', 0, '441'],
 BN: [673, '7'],
 BO: [591, '8', '0'],
 BQ: [599, '7', '', 0, '[347]'],
 BR: [55, '10-11', '0'],
 BS: [1, '10', '1', 0, '242'],
 BT: [975, '7-8'],
 BW: [267, '7-8'],
 BY: [375, '9', '8'],
 BZ: [501, '7'],
 CA: [1, '10', '1'],
 CC: [61, '9', '0'],
 CD: [243, '7-10', '0'],
 CF: [236, '8'],
 CG: [242, '9', '', 1],
 CH: [41, '9', '0'],
 CI: [225, '10', '', 1],
 CK: [682, '5'],
 CL: [56, '9'],
 CM: [237, '9'],
 CN: [86, '7-11', '0'],
 CO: [57, '8, 10', '0'],
 CR: [506, '8'],
 CU: [53, '6, 7, 8, 10', '0'],
 CV: [238, '7'],
 CW: [599, '7-8', '', 0, '[69]'],
 CX: [61, '9', '0'],
 CY: [357, '8'],
 CZ: [420, '9'],
 DE: [49, '5-15', '0'],
 DJ: [253, '8'],
 DK: [45, '8'],
 DM: [1, '10', '1', 0, '767'],
 DO: [1, '10', '1', 0, '8001|8[024]9'],
 DZ: [213, '8-9', '0'],
 EC: [593, '8-9', '0'],
 EE: [372, '7-8'],
 EG: [20, '8-10', '0'],
 EH: [212, '9', '0'],
 ER: [291, '7', '0'],
 ES: [34, '9'],
 ET: [251, '9', '0'],
 FI: [358, '5-10', '0', 0, '1[03-79]|[2-9]'],
 FJ: [679, '7'],
 FK: [500, '5'],
 FM: [691, '7'],
 FO: [298, '6'],
 FR: [33, '9', '0'],
 GA: [241, '7-8', '', 1],
 GB: [44, '9-10', '0'],
 GD: [1, '10', '1', 0, '473'],
 GE: [995, '9', '0'],
 GF: [594, '9', '0'],
 GG: [44, '10', '0'],
 GH: [233, '9', '0'],
 GI: [350, '8'],
 GL: [299, '6'],
 GM: [220, '7, 9'],
 GN: [224, '8-9'],
 GP: [590, '9', '0'],
 GQ: [240, '9'],
 GR: [30, '10'],
 GT: [502, '8'],
 GU: [1, '10', '1', 0, '671'],
 GW: [245, '9'],
 GY: [592, '7'],
 HK: [852, '8'],
 HN: [504, '8'],
 HR: [385, '8-9', '0'],
 HT: [509, '8'],
 HU: [36, '8-9', '06'],
 ID: [62, '7-12', '0'],
 IE: [353, '7-10', '0'],
 IL: [972, '8, 9, 11, 12', '0'],
 IM: [44, '10', '0'],
 IN: [91, '10', '0'],
 IO: [246, '7'],
 IQ: [964, '8-10', '0'],
 IR: [98, '6, 7, 10', '0'],
 IS: [354, '7, 9'],
 IT: [39, '6-12', '', 1],
 JE: [44, '10', '0'],
 JM: [1, '10', '1', 0, '658|876'],
 JO: [962, '8-9', '0'],
 JP: [81, '9-10', '0'],
 KE: [254, '7-9', '0'],
 KG: [996, '9', '0'],
 KH: [855, '8-9', '0'],
 KI: [686, '5, 8', '0'],
 KM: [269, '7'],
 KN: [1, '10', '1', 0, '869'],
 KP: [850, '8, 10', '0'],
 KR: [82, '5, 6, 8, 9, 10', '0'],
 KW: [965, '8'],
 KY: [1, '10', '1', 0, '345'],
 KZ: [7, '10', '8', 0, '7'],
 LA: [856, '8-10', '0'],
 LB: [961, '7-8', '0'],
 LC: [1, '10', '1', 0, '758'],
 LI: [423, '7, 9', '0'],
 LK: [94, '9', '0'],
 LR: [231, '7-9', '0'],
 LS: [266, '8'],
 LT: [370, '8', '0'],
 LU: [352, '4-11'],
 LV: [371, '8'],
 LY: [218, '9', '0'],
 MA: [212, '9', '0', 0, '[5-8]'],
 MC: [377, '8-9', '0'],
 MD: [373, '8', '0'],
 ME: [382, '8', '0'],
 MF: [590, '9', '0'],
 MG: [261, '9', '0'],
 MH: [692, '7', '1'],
 MK: [389, '8', '0'],
 ML: [223, '8'],
 MM: [95, '6-10', '0'],
 MN: [976, '8-10', '0'],
 MO: [853, '8'],
 MP: [1, '10', '1', 0, '670'],
 MQ: [596, '9', '0'],
 MR: [222, '8'],
 MS: [1, '10', '1', 0, '664'],
 MT: [356, '8'],
 MU: [230, '7-8'],
 MV: [960, '7'],
 MW: [265, '7, 9', '0'],
 MX: [52, '10'],
 MY: [60, '8-10', '0'],
 MZ: [258, '8-9'],
 NA: [264, '8-9', '0'],
 NC: [687, '6'],
 NE: [227, '8'],
 NF: [672, '6'],
 NG: [234, '10', '0'],
 NI: [505, '8'],
 NL: [31, '9, 11', '0'],
 NO: [47, '8', '', 0, '[02-689]|7[0-8]'],
 NP: [977, '8, 10', '0'],
 NR: [674, '7'],
 NU: [683, '4, 7'],
 NZ: [64, '8-10', '0'],
 OM: [968, '8'],
 PA: [507, '7-8'],
 PE: [51, '8-9', '0'],
 PF: [689, '8'],
 PG: [675, '7-8'],
 PH: [63, '6, 8, 9, 10', '0'],
 PK: [92, '9-10', '0'],
 PL: [48, '7, 9'],
 PM: [508, '6, 9', '0'],
 PR: [1, '10', '1', 0, '787|939'],
 PS: [970, '8-9', '0'],
 PT: [351, '9'],
 PW: [680, '7'],
 PY: [595, '7-9', '0'],
 QA: [974, '8'],
 RE: [262, '9', '0'],
 RO: [40, '6, 9', '0'],
 RS: [381, '7-12', '0'],
 RU: [7, '10', '8', 0, '[3489]'],
 RW: [250, '8-9', '0', 1],
 SA: [966, '9', '0'],
 SB: [677, '5, 7'],
 SC: [248, '7'],
 SD: [249, '9', '0'],
 SE: [46, '7-9', '0'],
 SG: [65, '8'],
 SH: [290, '4-5', '', 0, '[2569]'],
 SI: [386, '8', '0'],
 SJ: [47, '8', '', 0, '79'],
 SK: [421, '6, 7, 9', '0'],
 SL: [232, '8', '0'],
 SM: [378, '8, 10', '', 1],
 SN: [221, '9'],
 SO: [252, '6-9', '0'],
 SR: [597, '6-7'],
 SS: [211, '9', '0'],
 ST: [239, '7'],
 SV: [503, '8'],
 SX: [1, '10', '1', 0, '721'],
 SY: [963, '8-9', '0'],
 SZ: [268, '8'],
 TA: [290, '4', '', 0, '8'],
 TC: [1, '10', '1', 0, '649'],
 TD: [235, '8'],
 TG: [228, '8'],
 TH: [66, '8-9', '0'],
 TJ: [992, '9', '', 1],
 TK: [690, '4-7'],
 TL: [670, '7-8'],
 TM: [993, '8', '8'],
 TN: [216, '8'],
 TO: [676, '5, 7'],
 TR: [90, '10', '0'],
 TT: [1, '10', '1', 0, '868'],
 TV: [688, '5-7'],
 TW: [886, '8-9', '0'],
 TZ: [255, '9', '0'],
 UA: [380, '9', '0'],
 UG: [256, '9', '0'],
 US: [1, '10', '1'],
 UY: [598, '8', '0'],
 UZ: [998, '9'],
 VA: [39, '6-11', '', 1, '06698'],
 VC: [1, '10', '1', 0, '784'],
 VE: [58, '10', '0'],
 VG: [1, '10', '1', 0, '284'],
 VI: [1, '10', '1', 0, '340'],
 VN: [84, '9-10', '0'],
 VU: [678, '5, 7'],
 WF: [681, '6'],
 WS: [685, '5, 6, 7, 10'],
 XK: [383, '8-12', '0'],
 YE: [967, '7-9', '0'],
 YT: [262, '9', '0'],
 ZA: [27, '5-9', '0'],
 ZM: [260, '9', '0'],
 ZW: [263, '9', '0']
}
// Where several countries share a code, the one it is known for.
const KNOWN_FOR: Record<number, string> = {1: 'US', 7: 'RU', 39: 'IT', 44: 'GB', 47: 'NO', 61: 'AU', 212: 'MA', 262: 'RE', 290: 'SH', 358: 'FI', 590: 'GP', 599: 'CW'}

export type Tel = { country: string; typed: string }
const names = new Intl.DisplayNames('en', { type: 'region' })
export const COUNTRIES = Object.entries(DIAL).map(([id, [code]]) => ({ id, code: `+${code}`, name: names.of(id) ?? id, known: KNOWN_FOR[code] === id })).sort((a, b) => a.name.localeCompare(b.name))
export const codeOf = (country: string) => `+${DIAL[country][0]}`
export const nameOf = (country: string) => names.of(country) ?? country

const allowed = (country: string) => {
  const [code, digits] = DIAL[country], most = 15 - String(code).length // no number in the world is longer than 15
  const [from, to] = digits.split('-').map(Number)
  return (to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : digits.split(',').map(Number)).filter((n) => n <= most)
}

/** The digits after the country code, without the 0 people dial first at home. */
function national({ country, typed }: Tel) {
  const [, , home = '', zero] = DIAL[country]
  let d = typed.replace(/\D/g, '')
  if (home === '0' && !zero) return d.replace(/^0+/, '')
  if (home && d.startsWith(home) && !allowed(country).includes(d.length) && allowed(country).includes(d.length - home.length)) d = d.slice(home.length)
  return d
}
const spaced = (d: string) => {
  if (d.length < 6) return d
  const tail = d.slice(-4), head = d.slice(0, -4), first = head.length % 3
  return [first ? head.slice(0, first) : '', ...(head.slice(first).match(/\d{3}/g) ?? []), tail].filter(Boolean).join(' ')
}

export const telOk = (t: Tel) => {
  const d = national(t)
  return allowed(t.country).includes(d.length) && (!!DIAL[t.country][3] || d[0] !== '0')
}
/** "+233 24 123 4567": what is saved, and what a phone can call from anywhere. */
export const telText = (t: Tel) => `${codeOf(t.country)} ${spaced(national(t))}`
export const telTidy = (t: Tel): Tel => (telOk(t) ? { ...t, typed: spaced(national(t)) } : t)
export const telHelp = (country: string) => {
  const n = allowed(country), home = DIAL[country][2] === '0' && !DIAL[country][3]
  const many = n.length > 4 ? `at least ${n[0]}` : n.length > 1 ? `${n.slice(0, -1).join(', ')} or ${n[n.length - 1]}` : String(n[0])
  return `${many} digits after ${codeOf(country)}.${home ? ' You can keep the 0 in front.' : ''}`
}

/** Reads what was typed, pasted or filled in by the phone. A number with its own code picks the country. */
export function readTel(text: string, now: string): Tel {
  const clean = text.replace(/[^\d+ ]/g, '')
  if (!/^\s*(\+|00)/.test(clean)) return { country: now, typed: clean.replace(/\+/g, '').slice(0, 20) }
  const d = clean.replace(/\D/g, '').replace(clean.trim().startsWith('+') ? /^$/ : /^00/, '')
  for (const n of [3, 2, 1]) {
    const code = Number(d.slice(0, n)), rest = d.slice(n)
    const same = d.length >= n ? Object.keys(DIAL).filter((c) => DIAL[c][0] === code) : []
    if (!same.length) continue
    const starts = same.find((c) => DIAL[c][4] && new RegExp(`^(?:${DIAL[c][4]})`).test(rest))
    const country = starts ?? (same.includes(now) && !DIAL[now][4] ? now : KNOWN_FOR[code] ?? same[0])
    return telTidy({ country, typed: rest })
  }
  return { country: now, typed: clean.trim().slice(0, 20) } // still typing the code
}

let guess: string | undefined
/** The country this device seems to be in: from its clock, then its language. */
export function homeCountry(): string | undefined {
  if (guess) return guess
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  type Zoned = Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] }
  try {
    guess = Object.keys(DIAL).find((c) => { const l = new Intl.Locale('und', { region: c }) as Zoned; return (l.getTimeZones?.() ?? l.timeZones ?? []).includes(zone) })
  } catch { /* an older browser */ }
  guess ??= ({ 'Africa/Accra': 'GH', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Europe/London': 'GB', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/Paris': 'FR', 'Africa/Johannesburg': 'ZA' } as Record<string, string>)[zone]
  guess ??= (navigator.languages ?? [navigator.language]).map((l) => /-([A-Z]{2})\b/.exec(l)?.[1]).find((r) => r && DIAL[r])
  return guess
}
export const newTel = (): Tel => ({ country: homeCountry() ?? 'GH', typed: '' })
/** Where someone lives, going by the code on their number; else where their device seems to be. */
export const countryOf = (phone?: string | null) => (phone?.trim().startsWith('+') ? readTel(phone, homeCountry() ?? 'GH').country : homeCountry())
