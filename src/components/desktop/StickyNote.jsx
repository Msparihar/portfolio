'use client';

import { useState, useEffect } from 'react';
import { Caveat } from 'next/font/google';
import { NOTE_WIDTH, getNoteRightOffset, noteFitsRight } from './stickyNoteLayout';

const caveat = Caveat({
  weight: ['500'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

// Paper and ink per world. Ghibli gets the pale yellow note; the darker
// worlds get an aged parchment so it doesn't glare on their wallpapers.
const PAPER = {
  ghibli:       { paper: '#fdf3b5', edge: '#f3e18c', ink: '#4a4232' },
  'elden-ring': { paper: '#e9dcbc', edge: '#d6c494', ink: '#3a2c18' },
  got:          { paper: '#ece2cb', edge: '#d9caa6', ink: '#2c2418' },
};

/**
 * Desktop sticky note: "Hi, I'm Manish. Double-click anything."
 * Sits top-right, below the menu bar, under any open window. The paper lets
 * clicks pass through; only the small × is clickable. Dismissal lasts until
 * reload. The desktop already swaps to its mobile fallback below 768px, so the
 * note never renders on phones.
 */
export default function StickyNote({ worldId }) {
  const [dismissed, setDismissed] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(null);

  useEffect(() => {
    const update = () => setViewportWidth(window.innerWidth);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  if (dismissed || viewportWidth === null) return null;

  const colors = PAPER[worldId] ?? PAPER.ghibli;
  // Top-right in the gutter the Projects window leaves for it; on desktops too
  // narrow for both, bottom-left (the dock is centred and the fox is right).
  const placement = noteFitsRight(worldId, viewportWidth)
    ? { top: 'calc(var(--dt-menubar-height, 44px) + 64px)', right: getNoteRightOffset(worldId) }
    : { bottom: 24, left: 20 };

  return (
    <div
      className={caveat.className}
      role="note"
      style={{
        position: 'fixed',
        ...placement,
        width: NOTE_WIDTH,
        padding: '18px 16px 16px',
        background: `linear-gradient(180deg, ${colors.edge} 0, ${colors.paper} 14px, ${colors.paper} 100%)`,
        color: colors.ink,
        fontSize: 23,
        lineHeight: 1.15,
        transform: 'rotate(-4deg)',
        borderRadius: '2px 2px 6px 3px',
        boxShadow:
          '0 1px 1px rgba(0, 0, 0, 0.08), 0 8px 18px -6px rgba(30, 40, 20, 0.35), 0 18px 30px -18px rgba(30, 40, 20, 0.3)',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 10,
      }}
    >
      <button
        type="button"
        aria-label="Dismiss note"
        onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
        style={{
          position: 'absolute',
          top: 2,
          right: 4,
          width: 20,
          height: 20,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: colors.ink,
          opacity: 0.45,
          fontFamily: 'system-ui, sans-serif',
          fontSize: 14,
          lineHeight: '20px',
          cursor: 'pointer',
          pointerEvents: 'auto',
        }}
      >
        ×
      </button>
      <p style={{ margin: 0 }}>Hi, I&apos;m Manish.</p>
      <p style={{ margin: '4px 0 0' }}>Double-click anything.</p>
    </div>
  );
}
