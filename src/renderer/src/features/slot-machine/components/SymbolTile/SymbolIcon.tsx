import type { ReactElement } from 'react'
import type { SymbolId } from '@shared/game'

/**
 * Inline SVG icons for the three symbols. Emoji render differently on every
 * OS and not at all where no colour emoji font is installed (e.g. Linux/WSL),
 * so the reels use drawn icons that look the same everywhere and work offline.
 * Drawn on a 24px grid in currentColor and sized in em, so the caller's
 * font-size and color control them.
 */
const PATHS: Record<SymbolId, ReactElement> = {
  // Agent: a robot head
  agent: (
    <>
      <rect x="4" y="7" width="16" height="13" rx="3" />
      <path d="M12 7V4" />
      <circle cx="12" cy="3" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="9" cy="13" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="15" cy="13" r="1.6" fill="currentColor" stroke="none" />
      <path d="M9.5 17h5M2 12v3M22 12v3" />
    </>
  ),
  // Token: a cut gem
  token: (
    <>
      <path d="M12 2.5 21.5 12 12 21.5 2.5 12Z" />
      <path d="M12 7.5 16.5 12 12 16.5 7.5 12Z" fill="currentColor" stroke="none" opacity="0.4" />
    </>
  ),
  // Prompt: a speech bubble with lines of text
  prompt: (
    <>
      <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M7.5 9h9M7.5 12.5h6" />
    </>
  )
}

export function SymbolIcon({ symbol }: { symbol: SymbolId }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[symbol]}
    </svg>
  )
}
