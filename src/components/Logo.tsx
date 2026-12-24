/** Two speech bubbles that are also map pins, meeting at one spot on the road. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 62 30" aria-hidden="true">
      <path className="mark-l" d="M15 0A15 15 0 0 0 15 30H30V15A15 15 0 0 0 15 0Z" fill="currentColor" />
      <path className="mark-r" d="M47 0A15 15 0 0 1 47 30H32V15A15 15 0 0 1 47 0Z" fill="#ffbe0b" />
    </svg>
  )
}
export function Logo() {
  return <span className="logo"><Mark />Togethere</span>
}
