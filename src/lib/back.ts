import { useLocation, useNavigate } from 'react-router-dom'

/** Goes to the page before this one, or to `home` if the app was opened right here or the trip was only just posted. */
export function useBack(home: string) {
  const go = useNavigate(), { key, state } = useLocation()
  return () => {
    const idx = (history.state as { idx?: number } | null)?.idx
    const posted = (state as { posted?: boolean } | null)?.posted
    if (!posted && (idx !== undefined ? idx > 0 : key !== 'default')) go(-1)
    else go(home, { replace: true })
  }
}
