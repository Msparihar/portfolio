// Shared geometry for the desktop sticky note and the Projects window, so the
// window's first open leaves a right-hand gutter the note can sit in.

export const NOTE_WIDTH = 156;
const ICONSTRIP_WIDTH = 64; // matches --dt-iconstrip-width in globals.css
const NOTE_GAP = 16;        // breathing room between the note and the window
const WINDOW_MARGIN = 12;   // left margin of the window from the screen edge

// Narrowest Projects window that still shows two columns of cards
// (Ghibli: 248 sidebar + 48 padding + 2 × 220 cards + gap).
export const MIN_PROJECTS_WINDOW_WIDTH = 760;

/** Distance from the screen's right edge to the note's right edge. */
export function getNoteRightOffset(worldId) {
  // Ghibli has no icon strip on the right; other worlds do.
  return worldId === 'ghibli' ? 20 : ICONSTRIP_WIDTH + 16;
}

/** Horizontal space the note needs on the right, including a gap. */
export function getNoteGutter(worldId) {
  return getNoteRightOffset(worldId) + NOTE_WIDTH + NOTE_GAP;
}

/** True when a Projects window of the minimum width fits beside the note. */
export function noteFitsRight(worldId, viewportWidth) {
  return viewportWidth - getNoteGutter(worldId) - WINDOW_MARGIN >= MIN_PROJECTS_WINDOW_WIDTH;
}

/**
 * First-open size and position for the Projects window: as wide as the
 * world's default allows, but never under the note. Returns null when the
 * viewport is too narrow for both (the note then moves bottom-left and the
 * window uses the normal centred layout).
 */
export function getProjectsWindowLayout(worldId, viewportWidth, viewportHeight, defaultSize) {
  if (!noteFitsRight(worldId, viewportWidth)) return null;
  const available = viewportWidth - getNoteGutter(worldId);
  const width = Math.min(defaultSize.width, available - WINDOW_MARGIN);
  const bottomMargin = worldId === 'ghibli' ? 86 : 12;
  const height = worldId === 'ghibli'
    ? Math.min(defaultSize.height, Math.max(200, viewportHeight - 48 - bottomMargin))
    : defaultSize.height;
  const x = Math.max(WINDOW_MARGIN, Math.round((available - width) / 2));
  const y = Math.max(48, Math.min(
    Math.round((viewportHeight - height) / 2),
    viewportHeight - height - bottomMargin,
  ));
  return { size: { width, height }, position: { x, y } };
}
