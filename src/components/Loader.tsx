import './loader.css'

/** The logo's two halves drive towards each other, bump, and set off again. */
export function Loader({ label = 'Loading', quiet }: { label?: string; quiet?: boolean }) {
  return (
    <div className="loader" role="status">
      <svg viewBox="0 0 150 62" aria-hidden="true">
        <line className="loader-road" x1="0" y1="54" x2="150" y2="54" />
        <g className="loader-l"><path d="M59 14A15 15 0 0 0 59 44H74V29A15 15 0 0 0 59 14Z" fill="#15161a" /></g>
        <g className="loader-r"><path d="M91 14A15 15 0 0 1 91 44H76V29A15 15 0 0 1 91 14Z" fill="#ffbe0b" /></g>
        <g className="loader-spark"><path d="M75 8V1M66 10 62 4M84 10l4-6" /></g>
      </svg>
      <p className={quiet ? 'sr' : undefined}>{label}</p>
    </div>
  )
}
