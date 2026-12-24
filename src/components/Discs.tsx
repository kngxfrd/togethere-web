/** People, always seen through a circle. */

// The owner's raised arm, traced on the photo (percent of its width and height)
// so it can reach out of the circle. The photo is 1183 by 789.
const ARM = (() => {
  const left = [[48.75, 0], [48.7, 2], [48.55, 4], [48.7, 6.6], [49.4, 8.8], [51, 10.9], [53.3, 12.9], [54.3, 15.2], [54.85, 18], [55.05, 21], [55.1, 25], [55.1, 30], [55.2, 36]]
  const right = [[59.5, 0], [60, 2.6], [60.2, 5], [60.05, 7.8], [60, 10.2], [60.45, 12.3], [60.7, 15], [61.4, 19.2], [62.7, 23.4], [64, 28], [65, 32], [65.2, 36]]
  // Round the traced corners off with a smooth curve through the points.
  const curve = (p: number[][]) => p.slice(0, -1).flatMap((b, i) => {
    const a = p[Math.max(0, i - 1)], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]
    return Array.from({ length: 8 }, (_, k) => {
      const t = k / 8
      return [0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3))
    })
  }).concat([p[p.length - 1]])
  return `polygon(${[...curve(left), ...curve(right).reverse()].map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`
})()

/** `reach` 0..1 lets the arm out of the circle. */
export function OwnerDisc({ reach = true }: { reach?: boolean }) {
  return (
    <div className="disc owner">
      <div className="disc-in"><img src="/photos/owner.webp" alt="A man laughing at the wheel of his own car, one fist raised out of the window." /></div>
      <img className={`arm ${reach ? 'out' : ''}`} src="/photos/owner.webp" alt="" style={{ clipPath: ARM }} />
    </div>
  )
}

export function RiderDisc() {
  return <div className="disc rider"><div className="disc-in"><img src="/photos/rider.webp" alt="A smiling young man in a denim jacket, wearing a backpack." /></div></div>
}
