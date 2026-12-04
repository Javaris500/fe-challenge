import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

/** Open overlays, bottom to top. Only the top one reacts to Tab and Esc. */
const stack: HTMLElement[] = []

/**
 * While `active`, keeps Tab inside `ref`, calls `onEscape` on Esc, and returns
 * focus to the element that had it when the trap opened.
 * Mark an element with `data-autofocus` to choose the initial focus.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape?: () => void
): void {
  const escapeRef = useRef(onEscape)
  escapeRef.current = onEscape

  useEffect(() => {
    const node = ref.current
    if (!active || !node) return

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusables = (): HTMLElement[] =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0
      )

    stack.push(node)
    const initial = node.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0]
    initial?.focus()

    const onKeyDown = (event: KeyboardEvent): void => {
      if (stack[stack.length - 1] !== node) return
      if (event.key === 'Escape') {
        if (escapeRef.current) {
          event.preventDefault()
          escapeRef.current()
        }
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (!node.contains(current)) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && current === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && current === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return (): void => {
      document.removeEventListener('keydown', onKeyDown)
      const at = stack.indexOf(node)
      if (at >= 0) stack.splice(at, 1)
      if (opener && opener.isConnected) opener.focus()
    }
  }, [active, ref])
}
