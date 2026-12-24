import { useId } from 'react'
import { bodyOf, paintOf, type Body } from '../lib/car'

/* Six cars seen from the side, all nose to the right, on one 400 x 150 sheet.
   out: the painted body. glass: the windows in one piece. post: the pillars between them. */
type Shape = { wheels: [number, number]; r: number; out: string; glass: string; posts: string; doors: string; crease: string; handles: [number, number][]; front: string; back: string; mirror: [number, number]; lamp: [number, number]; load?: boolean }
const SHAPES = {
  sedan: { wheels: [90, 309], r: 28, mirror: [262, 57], lamp: [366, 82],
    out: 'M20 105C15 93 16 78 23 68C27 62 40 60 54 58C74 55 84 50 100 41C125 27 148 21 182 21C222 21 243 32 276 54C312 57 348 64 369 75C382 82 387 94 384 109C383 114 378 117 370 117H34C26 117 22 111 20 105Z',
    glass: 'M96 55C116 41 145 29 182 29C218 29 239 40 263 56C264 58 262 59 260 59L101 60C95 60 93 57 96 55Z',
    posts: 'M182 27L186 62M119 60L133 34', doors: 'M184 60C186 84 185 100 181 113M271 58C276 78 272 98 260 113M121 60C117 74 122 82 122 92', crease: 'M24 76C110 68 250 67 352 78',
    handles: [[146, 71], [212, 71]], front: 'M349 76C364 77 375 83 381 91C368 92 352 87 349 76Z', back: 'M20 78C28 74 38 73 46 74C44 82 32 86 18 86Z' },
  hatch: { wheels: [97, 301], r: 28, mirror: [264, 56], lamp: [347, 85],
    out: 'M44 104C39 90 41 74 50 60C61 42 75 29 98 24C124 19 166 18 192 21C225 25 247 37 272 56C308 59 336 66 353 78C364 86 367 97 364 109C363 114 358 117 350 117H56C49 117 46 110 44 104Z',
    glass: 'M69 54C76 41 88 32 104 30C131 26 166 26 189 29C218 32 238 42 260 57C261 60 259 61 256 61L76 62C69 62 66 59 69 54Z',
    posts: 'M173 24L178 64M103 62L108 28', doors: 'M176 62C179 84 178 100 174 113M269 60C273 80 268 98 254 113M106 62C102 72 106 80 118 88', crease: 'M46 80C120 70 240 70 336 82',
    handles: [[136, 73], [206, 73]], front: 'M330 77C344 78 355 84 361 93C348 94 334 89 330 77Z', back: 'M53 58C60 56 66 58 68 62C64 74 56 82 45 84C45 74 48 66 53 58Z' },
  suv: { wheels: [92, 309], r: 32, mirror: [274, 49], lamp: [364, 78],
    out: 'M25 100C21 84 23 62 32 44C38 31 50 23 68 20C108 14 178 13 208 16C240 19 259 31 285 50C322 53 354 59 372 71C382 78 385 92 382 107C381 112 376 115 368 115H38C30 115 27 108 25 100Z',
    glass: 'M52 46C56 34 64 28 78 26C112 21 178 21 205 24C234 27 252 36 272 51C273 54 271 55 268 55L58 56C52 56 50 51 52 46Z',
    posts: 'M181 18L186 58M108 57L112 20', doors: 'M184 56C187 80 186 96 182 111M281 54C285 76 280 95 266 111M110 56C108 68 116 74 122 84', crease: 'M27 76C110 66 260 66 356 76',
    handles: [[142, 68], [214, 68]], front: 'M347 69C362 70 374 75 380 84C368 87 351 82 347 69Z', back: 'M31 46C38 45 44 47 45 52C44 66 37 74 25 76C25 66 27 55 31 46Z' },
  pickup: { wheels: [88, 314], r: 32, mirror: [272, 49], lamp: [367, 78],
    out: 'M14 98C12 86 12 72 14 63C15 59 18 58 22 58H126C128 44 133 30 141 22C146 18 154 16 166 16H206C236 16 254 28 281 50C322 53 356 59 374 70C385 77 388 90 385 106C384 111 379 114 371 114H26C18 114 15 106 14 98Z',
    glass: 'M140 52C141 40 145 30 151 26C155 24 160 24 168 24H204C230 24 247 34 268 51C269 54 267 55 264 55H144C141 55 140 54 140 52Z',
    posts: 'M200 20L203 58', doors: 'M202 56C205 80 204 96 200 110M277 54C281 76 277 95 264 110M130 58V108', crease: 'M14 74C110 70 260 67 358 76',
    handles: [[162, 68], [222, 68]], front: 'M350 69C365 70 377 75 383 84C371 87 354 82 350 69Z', back: 'M14 64H24C27 70 27 80 24 86H13C12 78 12 70 14 64Z' },
  van: { wheels: [92, 312], r: 29, mirror: [292, 52], lamp: [363, 88],
    out: 'M22 102C18 80 20 48 29 30C34 20 42 16 56 15C110 11 192 11 224 14C258 18 282 36 303 56C334 60 356 67 370 79C380 87 383 98 380 110C379 115 374 117 366 117H36C28 117 24 111 22 102Z',
    glass: 'M44 48C46 34 50 26 62 24C112 19 192 20 220 23C250 27 270 40 289 57C290 60 288 61 285 61L50 60C44 60 43 54 44 48Z',
    posts: 'M196 16L200 64M114 62L116 16', doors: 'M198 60C201 84 200 100 196 113M298 60C302 82 296 100 282 113M115 60V96', crease: 'M24 84C110 76 260 76 356 88',
    handles: [[178, 76], [214, 76]], front: 'M346 77C360 79 371 86 377 95C364 96 350 90 346 77Z', back: 'M27 40C33 40 37 43 37 48V74C33 78 28 79 21 79C21 64 23 50 27 40Z' },
} as Record<Body, Shape>
SHAPES.truck = { wheels: [92, 322], r: 26, mirror: [378, 52], lamp: [375, 93], load: true,
  out: 'M284 108V46C284 32 291 25 304 25H338C355 25 364 33 368 49L379 84C383 94 384 102 383 110C382 115 378 117 372 117H292C287 117 284 114 284 108Z',
  glass: 'M299 71V43C299 37 302 34 308 34H336C347 34 353 39 356 49L362 71C363 74 361 76 358 76H304C301 76 299 74 299 71Z',
  posts: 'M343 30L350 80', doors: 'M296 80V112M346 76C349 90 349 102 346 113', crease: 'M286 88H378', handles: [[300, 85]],
  front: 'M368 87H382C385 92 386 97 385 101H370C367 97 367 91 368 87Z', back: 'M284 96H288V104H284Z' }
const SPOKES = [0, 72, 144, 216, 288]

/** A car in its owner's real colour and body shape. Decorative: the words beside it say the same. */
export function Car({ car, className }: { car: string; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const s = SHAPES[bodyOf(car)], paint = paintOf(car)?.hex ?? '#a9adb3'
  const y = 134 - s.r
  return (
    <svg className={className ? `car ${className}` : 'car'} viewBox="0 0 400 150" aria-hidden="true">
      <defs>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".3" stopColor="#fff" stopOpacity=".1" /><stop offset=".5" stopColor="#fff" stopOpacity=".28" /><stop offset=".56" stopColor="#000" stopOpacity=".04" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></linearGradient>
        <linearGradient id={`e${id}`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".3" /><stop offset=".12" stopColor="#000" stopOpacity="0" /><stop offset=".86" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".24" /></linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="#5f6b76" /><stop offset=".45" stopColor="#262c33" /><stop offset="1" stopColor="#12151a" /></linearGradient>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef0f2" /><stop offset="1" stopColor="#8d9298" /></linearGradient>
        <radialGradient id={`s${id}`}><stop offset="0" stopColor="#000" stopOpacity=".42" /><stop offset=".7" stopColor="#000" stopOpacity=".16" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <clipPath id={`c${id}`}><path d={s.out} /></clipPath><clipPath id={`v${id}`}><path d={s.glass} /></clipPath>
      </defs>
      <ellipse cx="202" cy="135" rx="190" ry="10" fill={`url(#s${id})`} />
      {s.load && <g><rect x="20" y="102" width="350" height="13" rx="3" fill="#17181c" /><rect x="15" y="10" width="262" height="94" rx="6" fill="#eceef0" /><rect x="15" y="10" width="262" height="94" rx="6" fill={`url(#l${id})`} opacity=".55" /><path d="M59 12v90M103 12v90M147 12v90M191 12v90M235 12v90" stroke="#000" strokeOpacity=".1" /><rect x="15" y="80" width="262" height="9" fill={paint} /><rect x="13" y="92" width="6" height="10" rx="1.5" fill="#c8202b" /></g>}
      <path d={s.out} fill={paint} />
      <g clipPath={`url(#c${id})`}>
        <path d={s.out} fill={`url(#l${id})`} /><path d={s.out} fill={`url(#e${id})`} />
        <rect y="107" width="400" height="14" fill="#101216" opacity=".82" />
        <path d={s.crease} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" /><path d={s.crease} transform="translate(0 2.4)" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="2" />
        <path d={s.doors} fill="none" stroke="#000" strokeOpacity=".34" strokeWidth="1.3" />
        {s.wheels.map((x) => <circle key={x} cx={x} cy={y} r={s.r + 5.5} fill="#0c0d10" />)}
        <path d={s.back} fill="#c8202b" /><path d={s.back} fill={`url(#l${id})`} />
        <path d={s.front} fill="#eef4f8" stroke="#000" strokeOpacity=".35" /><circle cx={s.lamp[0]} cy={s.lamp[1]} r="3.4" fill="#fff" stroke="#8fa3b3" />
      </g>
      <path d={s.out} fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="1" />
      <path d={s.glass} fill={`url(#g${id})`} stroke="#0c0d10" strokeWidth="2" />
      <g clipPath={`url(#v${id})`}><path d="M210 0h34l-52 80h-34zM252 0h10l-52 80h-10zM88 0h26L70 80H44z" fill="#fff" opacity=".13" /><path d={s.posts} fill="none" stroke="#0c0d10" strokeWidth="6.5" /></g>
      {s.handles.map(([hx, hy]) => <rect key={hx} x={hx} y={hy} width="17" height="3.6" rx="1.8" fill="#000" opacity=".42" />)}
      <path d={`M${s.mirror[0] - 9} ${s.mirror[1] + 3}c0-7 5-9 12-9 4 0 6 2 6 5s-3 6-8 6z`} fill={paint} stroke="#000" strokeOpacity=".4" />
      {s.wheels.map((x) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r={s.r} fill="#17181c" /><circle r={s.r - 1.6} fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="1.2" />
          <circle r={s.r * 0.7} fill="#2a2c31" /><circle r={s.r * 0.69} fill="none" stroke={`url(#w${id})`} strokeWidth="2.4" />
          <g className="car-spin">{SPOKES.map((a) => <path key={a} transform={`rotate(${a})`} d={`M-3.4 0L-2 ${-s.r * 0.67}H2L3.4 0Z`} fill={`url(#w${id})`} />)}</g>
          <circle r="4.6" fill="#d6d9dc" /><circle r="2" fill="#6b7077" />
        </g>
      ))}
    </svg>
  )
}
