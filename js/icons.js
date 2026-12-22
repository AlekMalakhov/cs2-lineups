// Glyphs are drawn on a 24 unit grid so the map pins and the buttons share them.
export const GLYPH = {
  smoke: '<path d="M7 17.5h10a3.6 3.6 0 0 0 .5-7.1A5.4 5.4 0 0 0 7.2 9.2 4.2 4.2 0 0 0 7 17.5z"/>',
  molotov: '<path d="M12 3.5c.6 3.4 5.2 5.2 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.2 1.2-3.3 2-4.6.5 1.4 1.3 2 2 2.1.4-2.6-.4-5 1.2-7.500z"/>',
  flash: '<path d="M12 3v3.500M12 17.500V21M3 12h3.500M17.5 12H21M5.6 5.600l2.5 2.500M15.9 15.900l2.5 2.500M18.4 5.600l-2.5 2.500M8.1 15.900l-2.5 2.5"/><circle cx="12" cy="12" r="2"/>',
  he: '<circle cx="11.5" cy="14.5" r="5.8"/><path d="M9.5 8.7V5.5h4v3.2M13.5 5.5l4.5 1.5v4.5"/>',
};
const I = {
  star: '<path d="M12 3.500l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.900l-5.3 3 1.2-6L3.4 9.800l6-.7z"/>',
  check: '<path d="M5 12.500l4.5 4.500L19 7"/>',
  part: '<path d="M5 12h14"/>',
  none: '<circle cx="12" cy="12" r="8"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.700l1-1"/>',
  big: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  back: '<path d="M14.5 5.500L8 12l6.5 6.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.500L4.5 8.700M4.5 4v4.700h4.7"/>',
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${GLYPH[n] || I[n]}</svg>`;
