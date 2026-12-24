/** Four seats from above, each one half of the logo. `mine` is yours. */
export function SeatPlan({ mine }: { mine: 0 | 3 }) {
  return <div className={`plan me-${mine}`} aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i === mine ? 'mine' : ''} />)}</div>
}
