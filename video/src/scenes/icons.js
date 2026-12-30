// Small hand-drawn stroke icons (24x24) used across scenes.
const PATHS = {
  bank: '<path d="M3 9.5 12 4l9 5.5M5 10v9.5h14V10M9 19.5V14h6v5.5M3 21h18"/>',
  store: '<path d="M4 10 5.2 4h13.6L20 10M5 10v9.5h14V10M9 19.5V14h6v5.5M4 10c0 1.2 1 2 2 2s2-.8 2-2c0 1.2 1 2 2 2s2-.8 2-2c0 1.2 1 2 2 2s2-.8 2-2c0 1.2 1 2 2 2s2-.8 2-2"/>',
  alert: '<path d="M12 4 2.8 20h18.4L12 4ZM12 10v4.5M12 17.2v.4"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2.2"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
  scale: '<path d="M12 4v16M6 20h12M5 8h14M7.5 8 4 14.5a3.6 3.6 0 0 0 7 0L7.5 8ZM16.5 8 13 14.5a3.6 3.6 0 0 0 7 0L16.5 8Z"/>',
  file: '<path d="M6 3.5h8l4 4V20.5H6ZM14 3.5v4h4M9 12h6M9 15.5h6M9 8.5h2"/>',
  truck: '<path d="M2.5 6h11v10h-11zM13.5 9.5h4L21 13v3h-7.5zM2.5 16h1.8M9 16h4.5M14 16h2.5"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  chat: '<path d="M4 5h16v11H10l-4.5 3.8V16H4ZM8 9h8M8 12h5"/>',
  statement: '<path d="M5 3.5h14v17H5zM8.5 8h7M8.5 11.5h7M8.5 15h4M11 6h2"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.4-5.6 7-5.6s6.4 2 7 5.6"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M2.8 19.5c.5-3.2 2.9-5 6.2-5s5.7 1.8 6.2 5M16 5.6a3.2 3.2 0 0 1 0 6M18 14.8c2 .7 3.2 2.3 3.5 4.7"/>',
  robot: '<rect x="4" y="8" width="16" height="11" rx="2.5"/><path d="M12 4.5v3.5M9 13v1.6M15 13v1.6M9 17h6M2.5 12v3M21.5 12v3M8.5 4.5h7"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.4 3 7.7 7.5 9.2 4.5-1.5 7.5-4.8 7.5-9.2V6L12 3ZM8.5 11.8l2.4 2.4 4.6-4.8"/>',
  gavel: '<path d="m13.5 4.5 6 6M11 7l6 6M9.5 8.5l6 6M14 6l-8.5 8.5 4 4L18 10M12.5 18.5H21"/>',
  link: '<path d="M10 14a4 4 0 0 1 0-5.6l2.4-2.4a4 4 0 0 1 5.6 5.6l-1.2 1.2M14 10a4 4 0 0 1 0 5.6l-2.4 2.4a4 4 0 0 1-5.6-5.6l1.2-1.2"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  rupee: '<path d="M7 4h10M7 8.5h10M7 4c4.5 0 6.5 1.6 6.5 4.5S11.5 13 7 13l7.5 7M7 13h2"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.2M12 7.8v.4"/>',
  thumb: '<path d="M7 11v9H3.5v-9H7Zm0 0 4.2-7.2c.4-.7 1.4-.8 2-.2.5.5.6 1.2.4 1.8L12.4 10h5.2a2 2 0 0 1 2 2.4l-1.4 6a2 2 0 0 1-2 1.6H7"/>',
};

export function icon(name, size = 28, stroke = "currentColor", sw = 2.2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ""}</svg>`;
}
