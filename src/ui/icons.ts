const paths: Record<string, string> = {
  gamepad:
    '<path d="M8 5h8c4 0 5 4 5.7 10.7.35 4-2.4 5.1-4.4 2.5L15.2 16H8.8l-2.1 2.2c-2 2.6-4.75 1.5-4.4-2.5C3 9 4 5 8 5Z"/><path d="M6 10.6h5M8.5 8.1v5M15 11.5h.2m2.5-2h.2" />',
  settings:
    '<path d="m10 2-.65 2.4-2.04.86-2.18-1.2-2.27 2.27 1.2 2.15-.8 2.1L1 11v2l2.36.55.84 2.06L3 17.76 5.26 20l2.17-1.17 2.02.85L10 22h4l.55-2.32 2.02-.85L18.75 20 21 17.76l-1.2-2.15.84-2.06L23 13v-2l-2.35-.58-.82-2.06L21 6.25 18.75 4l-2.18 1.17-2.02-.85L14 2z"/><circle cx="12" cy="12" r="3.25"/>',
  play: '<path fill="currentColor" stroke="none" d="M5 2.8c0-.7.8-1.1 1.4-.74l15.2 9.13a.96.96 0 0 1 0 1.62L6.4 21.94C5.8 22.3 5 21.9 5 21.2z"/>',
  movie:
    '<rect x="2" y="4" width="20" height="16" rx="1.5"/><path d="M6 4v16M18 4v16M2 9h4M2 15h4m12-6h4m-4 6h4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/>',
  headphones:
    '<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14c0-1 .6-2 2-2h2v9H5c-1.4 0-2-1-2-2zm18 0c0-1-.6-2-2-2h-2v9h2c1.4 0 2-1 2-2z"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  tape: '<rect x="2" y="5" width="20" height="14" rx="1.5"/><rect x="5" y="8" width="14" height="7" rx="2.8"/><circle cx="8.5" cy="11.5" r="1"/><circle cx="15.5" cy="11.5" r="1"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  torch: '<path d="m14 3 7 7-5 4h-3L6 21l-3-3 7-7V8zM11 7l6 6"/>',
  signal:
    '<path d="M9 9a4 4 0 0 0 0 6m6-6a4 4 0 0 1 0 6M6 6a8 8 0 0 0 0 12M18 6a8 8 0 0 1 0 12"/><circle cx="12" cy="12" r="1"/>',
  run: '<circle cx="16.5" cy="4" r="2"/><path d="m5 11 3-4 6 1 3 4h4M13 8l-4 6 5 2-1 6m-4-8-3 4H2"/>',
  duck: '<circle cx="15" cy="5" r="2"/><path d="m12 9-5 4 7 3-5 5H5m6-11 4 3h5M2 21h20"/>',
  hand: '<path d="M7 14V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6c-4 0-5-1-7-4l-3-5c-1.3-2 1-3 2-1z"/>',
  mark: '<path d="M4 20 14 4l5 3L9 22H4v-2zm10-6 6 5M4 6l5 4"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
}
export function icon(key: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">' +
    (paths[key] || '') +
    '</svg>'
  )
}
export function icons(scope: ParentNode = document) {
  for (const el of scope.querySelectorAll<HTMLElement>('i[data-icon]')) el.innerHTML = icon(el.dataset.icon!)
}
