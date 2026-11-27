/** Replaces the browser's blue focus ring and text highlight with the app's own shades. */
export function applyFocusRing(colour: string, highlight: string): void {
  if (typeof document === 'undefined' || document.getElementById('bn-focus')) return;
  const style = document.createElement('style');
  style.id = 'bn-focus';
  style.textContent = [
    `:focus-visible { outline: 2px solid ${colour} !important; outline-offset: 2px; }`,
    // Text fields already show focus with a heavier border.
    'input:focus-visible, textarea:focus-visible { outline: none !important; }',
    `::selection { background: ${highlight}; }`,
    `input, textarea { caret-color: ${colour}; }`,
  ].join('\n');
  document.head.append(style);
}
