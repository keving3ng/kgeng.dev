import { useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import TerminalPrompt from './TerminalPrompt'
import { buildIndexRows } from '../config/indexRows'
import { usePosts } from '../hooks/usePosts'

const OPEN_KEY = '`'

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]') !== null
}

/** The old site's command line. Nothing links to it: press ` to open it, esc to close. */
export default function HiddenTerminal() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const location = useLocation()
  const { posts } = usePosts()
  const rows = useMemo(() => buildIndexRows(posts), [posts])

  useEffect(() => {
    dialogRef.current?.close?.()
  }, [location])

  useEffect(() => {
    const openOnKey = (event: KeyboardEvent): void => {
      const dialog = dialogRef.current
      if (event.key !== OPEN_KEY || !dialog || dialog.open || isTyping(event.target)) return
      event.preventDefault()
      dialog.showModal()
    }
    window.addEventListener('keydown', openOnKey)
    return () => window.removeEventListener('keydown', openOnKey)
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-label="terminal"
      className="mb-6 w-[min(40rem,calc(100%-3rem))] rounded-2xl bg-surface p-5 text-content backdrop:bg-transparent"
    >
      <TerminalPrompt rows={rows} />
    </dialog>
  )
}
