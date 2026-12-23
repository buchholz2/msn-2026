// Ícones do MSN 2026 — desenho próprio (grade 24×24, traço 1.9 arredondado + preenchimento suave "f").
// O preenchimento usa a cor do texto com pouca opacidade: fica encorpado sem perder a leveza do traço.
(function (g) {
  'use strict';
  const PHONE = 'M7.2 3.6h2.3c.5 0 .9.3 1 .8l.9 3.3c.1.4 0 .9-.4 1.1l-1.6 1.1a11.6 11.6 0 0 0 4.7 4.7l1.1-1.6c.2-.4.7-.5 1.1-.4l3.3.9c.5.1.8.5.8 1v2.3a2.2 2.2 0 0 1-2.4 2.2A16.4 16.4 0 0 1 5 6a2.2 2.2 0 0 1 2.2-2.4z';
  const FACE = 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
  const MIC = 'M12 3a3.2 3.2 0 0 1 3.2 3.2v5.3a3.2 3.2 0 0 1-6.4 0V6.2A3.2 3.2 0 0 1 12 3z';
  const PERSON = 'M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM2.8 19.6c.6-3.4 3-5.4 6.2-5.4s5.6 2 6.2 5.4a.8.8 0 0 1-.8.9H3.6a.8.8 0 0 1-.8-.9z';
  const IC = {
    // ---- conversa
    phone: `<path class="f" d="${PHONE}"/><path d="${PHONE}"/>`,
    phoneDown: `<g transform="rotate(135 12 12)"><path class="f" d="${PHONE}"/><path d="${PHONE}"/></g>`,
    video: '<rect class="f" x="2.5" y="6" width="13" height="12" rx="3.2"/><rect x="2.5" y="6" width="13" height="12" rx="3.2"/><path class="f" d="M15.5 10.4l4.6-2.8c.6-.4 1.4.1 1.4.8v7.2c0 .7-.8 1.2-1.4.8l-4.6-2.8z"/><path d="M15.5 10.4l4.6-2.8c.6-.4 1.4.1 1.4.8v7.2c0 .7-.8 1.2-1.4.8l-4.6-2.8"/>',
    videoOff: '<rect class="f" x="2.5" y="6" width="13" height="12" rx="3.2"/><path d="M15.5 13.5v1.3a3.2 3.2 0 0 1-3.2 3.2H5.7a3.2 3.2 0 0 1-3.2-3.2V9.2A3.2 3.2 0 0 1 5.7 6h3.6M15.5 10.4l4.6-2.8c.6-.4 1.4.1 1.4.8v7.2M3 3l18 18"/>',
    users: `<path class="f" d="${PERSON}"/><path d="${PERSON}"/><path d="M15.6 4.8a3.4 3.4 0 0 1 0 6.4M17.6 14.4c2 .6 3.3 2.3 3.6 5.2"/>`,
    user: '<path class="f" d="M12 3.8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.7 19.7c.7-3.7 3.5-5.7 7.3-5.7s6.6 2 7.3 5.7a.9.9 0 0 1-.9 1H5.6a.9.9 0 0 1-.9-1z"/><path d="M12 3.8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.7 19.7c.7-3.7 3.5-5.7 7.3-5.7s6.6 2 7.3 5.7a.9.9 0 0 1-.9 1H5.6a.9.9 0 0 1-.9-1z"/>',
    crown: '<path class="f" d="M3.5 7.5l4.7 4L12 5l3.8 6.5 4.7-4-1.7 11H5.2z"/><path d="M3.5 7.5l4.7 4L12 5l3.8 6.5 4.7-4-1.7 11H5.2z"/>',
    signal: '<path d="M4.5 19.5v-3M9.5 19.5v-6.5M14.5 19.5V9M19.5 19.5V4.5" stroke-width="2.6"/>',
    key: '<circle class="f" cx="8" cy="15.7" r="4.5"/><circle cx="8" cy="15.7" r="4.5"/><path d="M11.3 12.5l8.5-8.5M15.5 8.3l3 3"/>',
    film: '<rect class="f" x="3" y="4" width="18" height="16" rx="3.2"/><rect x="3" y="4" width="18" height="16" rx="3.2"/><path d="M8 4v16M16 4v16M3 9.3h5M3 14.7h5M16 9.3h5M16 14.7h5" stroke-width="1.6"/>',
    clock: `<path class="f" d="${FACE}"/><path d="${FACE}M12 7.2v5.2l3.3 2"/>`,
    eraser: '<path class="f" d="M9 19.5l-4.7-4.7a1.9 1.9 0 0 1 0-2.7l7.7-7.7a1.9 1.9 0 0 1 2.7 0l5.2 5.2a1.9 1.9 0 0 1 0 2.7l-7.2 7.2z"/><path d="M9 19.5l-4.7-4.7a1.9 1.9 0 0 1 0-2.7l7.7-7.7a1.9 1.9 0 0 1 2.7 0l5.2 5.2a1.9 1.9 0 0 1 0 2.7l-7.2 7.2zM8.2 8.2l7.9 7.9M9 19.5h11"/>',
    userPlus: `<path class="f" d="${PERSON}"/><path d="${PERSON}"/><path d="M19 7.5v6M16 10.5h6"/>`,
    userMinus: `<path class="f" d="${PERSON}"/><path d="${PERSON}"/><path d="M16 10.5h6"/>`,
    clip: '<path d="M20 11.2l-7.7 7.7a5.2 5.2 0 0 1-7.3-7.3l8-8a3.4 3.4 0 0 1 4.8 4.8l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3" stroke-width="2"/>',
    image: '<rect class="f" x="3" y="4" width="18" height="16" rx="4"/><rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="9.6" r="1.9" fill="currentColor" stroke="none"/><path d="M21 15.2l-4-3.9a1.4 1.4 0 0 0-2 0L7.4 19.6"/>',
    meme: '<path class="f" d="M4 6.2c3.6 1.7 12.4 1.7 16 0 0 7.4-3.2 12.3-8 12.3S4 13.6 4 6.2z"/><path d="M4 6.2c3.6 1.7 12.4 1.7 16 0 0 7.4-3.2 12.3-8 12.3S4 13.6 4 6.2z"/><circle cx="9.2" cy="11" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="11" r="1.1" fill="currentColor" stroke="none"/><path d="M9.6 14.3c1.4 1.1 3.4 1.1 4.8 0"/>',
    ban: `<path class="f" d="${FACE}"/><path d="${FACE}M5.7 5.7l12.6 12.6"/>`,
    exit: '<path class="f" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H13v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M13 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21H13M16.5 8l4 4-4 4M20.5 12H10"/>',
    smile: `<path class="f" d="${FACE}"/><path d="${FACE}"/><circle cx="9" cy="10" r="1.15" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.15" fill="currentColor" stroke="none"/><path d="M8.3 14.1a4.6 4.6 0 0 0 7.4 0"/>`,
    wink: '<circle class="f" cx="10.6" cy="13.2" r="7.9"/><circle cx="10.6" cy="13.2" r="7.9"/><circle cx="8" cy="11.7" r="1.15" fill="currentColor" stroke="none"/><path d="M12.2 11.9h2.5M7.3 15.3a4.2 4.2 0 0 0 6.6 0"/><path d="M19.3 1.9l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor" stroke="none"/>',
    game: '<path class="f" d="M7.5 7h9a5 5 0 0 1 4.9 4l.9 4.6a2.6 2.6 0 0 1-4.5 2.2l-2.2-2.3H8.4l-2.2 2.3a2.6 2.6 0 0 1-4.5-2.2L2.6 11a5 5 0 0 1 4.9-4z"/><path d="M7.5 7h9a5 5 0 0 1 4.9 4l.9 4.6a2.6 2.6 0 0 1-4.5 2.2l-2.2-2.3H8.4l-2.2 2.3a2.6 2.6 0 0 1-4.5-2.2L2.6 11a5 5 0 0 1 4.9-4zM8.2 9.5v3.2M6.6 11.1h3.2"/><circle cx="14.9" cy="12.1" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.1" cy="10.1" r="1.1" fill="currentColor" stroke="none"/>',
    velha: '<path d="M4 4l6.5 6.5M10.5 4L4 10.5" stroke-width="2.2"/><circle class="f" cx="16.7" cy="16.7" r="3.8"/><circle cx="16.7" cy="16.7" r="3.8" stroke-width="2.2"/><path d="M16 4.5l4 4M20 4.5l-4 4M4.5 16.7h5"/>',
    roda: `<path class="f" d="${FACE}"/><path d="${FACE}M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>`,
    sparkle: '<path class="f" d="M11 3.5l1.8 4.9a1 1 0 0 0 .6.6l4.9 1.8-4.9 1.8a1 1 0 0 0-.6.6L11 18.1l-1.8-4.9a1 1 0 0 0-.6-.6l-4.9-1.8 4.9-1.8a1 1 0 0 0 .6-.6z"/><path d="M11 3.5l1.8 4.9a1 1 0 0 0 .6.6l4.9 1.8-4.9 1.8a1 1 0 0 0-.6.6L11 18.1l-1.8-4.9a1 1 0 0 0-.6-.6l-4.9-1.8 4.9-1.8a1 1 0 0 0 .6-.6zM19 15.5v5M16.5 18h5"/>',
    sticker: '<path class="f" d="M7 3.5h8.4L20.5 8.6V17a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 17V7A3.5 3.5 0 0 1 7 3.5z"/><path d="M15.4 3.5H7A3.5 3.5 0 0 0 3.5 7v10A3.5 3.5 0 0 0 7 20.5h10a3.5 3.5 0 0 0 3.5-3.5V8.6zM15.4 3.5v2.6a2.5 2.5 0 0 0 2.5 2.5h2.6"/><circle cx="9.3" cy="11.2" r="1.05" fill="currentColor" stroke="none"/><circle cx="14.2" cy="11.2" r="1.05" fill="currentColor" stroke="none"/><path d="M8.7 14.6c1.8 1.5 4.4 1.5 6.2 0"/>',
    gif: '<rect class="f" x="2.5" y="5" width="19" height="14" rx="4"/><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M9.6 10.1a2.1 2.1 0 1 0 .2 3.2v-1.4H8.4M12.6 9.6v4.8M15.4 14.4V9.6h3M15.4 12h2.4" stroke-width="1.7"/>',
    nudge: '<rect class="f" x="7.5" y="3" width="9" height="18" rx="2.6"/><rect x="7.5" y="3" width="9" height="18" rx="2.6"/><path d="M11 17.5h2M4.3 8.5v7M19.7 8.5v7M1.8 10.5v3M22.2 10.5v3"/>',
    type: '<path d="M3.5 18.5L8.4 5.8h.9l4.9 12.7M5.3 14h7"/><circle class="f" cx="17.6" cy="15.6" r="2.9"/><path d="M20.5 12.6v5.9M20.5 15.6a2.9 2.9 0 1 1-5.8 0 2.9 2.9 0 0 1 5.8 0z"/>',
    send: '<path class="f" d="M4.2 4.4l16 7a.7.7 0 0 1 0 1.2l-16 7a.7.7 0 0 1-1-.8L5.4 12 3.2 5.2a.7.7 0 0 1 1-.8z"/><path d="M4.2 4.4l16 7a.7.7 0 0 1 0 1.2l-16 7a.7.7 0 0 1-1-.8L5.4 12 3.2 5.2a.7.7 0 0 1 1-.8zM5.4 12h6.6"/>',
    // ---- chamada
    mic: `<path class="f" d="${MIC}"/><path d="${MIC}M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>`,
    micOff: `<path class="f" d="${MIC}"/><path d="M15.2 10V6.2a3.2 3.2 0 0 0-6.2-1.1M8.8 9v2.5a3.2 3.2 0 0 0 5 2.6M5.5 11a6.5 6.5 0 0 0 10.6 5M18.4 12.6c.1-.5.1-1 .1-1.6M12 17.5V21M9 21h6M3.5 3.5l17 17"/>`,
    screen: '<rect class="f" x="2.5" y="4" width="19" height="13" rx="3"/><rect x="2.5" y="4" width="19" height="13" rx="3"/><path d="M8.5 21h7M12 17v4M12 13.2V7.8M9.6 10.1L12 7.7l2.4 2.4"/>',
    screenOff: '<rect class="f" x="2.5" y="4" width="19" height="13" rx="3"/><rect x="2.5" y="4" width="19" height="13" rx="3"/><path d="M8.5 21h7M12 17v4M9.5 8l5 5M14.5 8l-5 5"/>',
    headphones: '<path d="M4 15.5V12a8 8 0 0 1 16 0v3.5"/><rect class="f" x="3" y="13.5" width="5" height="7" rx="2.2"/><rect x="3" y="13.5" width="5" height="7" rx="2.2"/><rect class="f" x="16" y="13.5" width="5" height="7" rx="2.2"/><rect x="16" y="13.5" width="5" height="7" rx="2.2"/>',
    deaf: '<path d="M4 15.5V12a8 8 0 0 1 13.6-5.7M20 12v3.5"/><rect class="f" x="3" y="13.5" width="5" height="7" rx="2.2"/><rect x="3" y="13.5" width="5" height="7" rx="2.2"/><rect class="f" x="16" y="13.5" width="5" height="7" rx="2.2"/><path d="M3 3l18 18"/>',
    expand: '<path d="M14.5 3.5h6v6M9.5 20.5h-6v-6M20.5 3.5l-6.5 6.5M3.5 20.5l6.5-6.5"/>',
    more: '<circle cx="5.5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
    popout: '<path class="f" d="M6.5 6H12v6h6v5.5a3 3 0 0 1-3 3H6.5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path d="M10.5 6h-4a3 3 0 0 0-3 3v8.5a3 3 0 0 0 3 3H15a3 3 0 0 0 3-3v-4M14.5 3.5h6v6M20.5 3.5L11.5 12.5"/>',
    dock: '<path class="f" d="M6.5 6H12v6h6v5.5a3 3 0 0 1-3 3H6.5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path d="M10.5 6h-4a3 3 0 0 0-3 3v8.5a3 3 0 0 0 3 3H15a3 3 0 0 0 3-3v-4M11.5 6.5v6h6M11.5 12.5l9-9"/>',
    pip: '<path d="M10 19H5.5a3 3 0 0 1-3-3V7.5a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3V10"/><rect class="f" x="12.5" y="12.5" width="9" height="7" rx="2"/><rect x="12.5" y="12.5" width="9" height="7" rx="2"/>',
    layout: '<rect class="f" x="2.5" y="4.5" width="12.5" height="15" rx="2.8"/><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="M15 4.5v15M15 12h6.5"/>',
    eye: '<path class="f" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path class="f" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M9.6 5.8a9 9 0 0 1 2.4-.3c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.3 7.4A17.3 17.3 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.8-1.4M10 10a2.8 2.8 0 0 0 4 4M3.5 3.5l17 17"/>',
    pin: '<path class="f" d="M9 3.5h6l-.8 5.3 3.3 3.4v1.6h-11v-1.6l3.3-3.4z"/><path d="M9 3.5h6l-.8 5.3 3.3 3.4v1.6h-11v-1.6l3.3-3.4zM12 13.8V20.5"/>',
    hd: '<rect class="f" x="2.5" y="5" width="19" height="14" rx="4"/><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M6.8 9.4v5.2M10 9.4v5.2M6.8 12h3.2M13 9.4v5.2h1.6a2.6 2.6 0 0 0 0-5.2z" stroke-width="1.7"/>',
    // ---- lista e menus
    folderPlus: '<path class="f" d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.7l2 2h7.3A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.7l2 2h7.3A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5zM12 10.3v5.4M9.3 13h5.4"/>',
    folder: '<path class="f" d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.7l2 2h7.3A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.7l2 2h7.3A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
    globe: `<path class="f" d="${FACE}"/><path d="${FACE}M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z"/>`,
    palette: '<path class="f" d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.7 1.7-1.6 0-1.2-1-1.5-1-2.6 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.7 1.7-1.6 0-1.2-1-1.5-1-2.6 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.6" cy="11.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="10" cy="7.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.6" cy="7.6" r="1.2" fill="currentColor" stroke="none"/>',
    brush: '<path class="f" d="M14.5 4.5l5 5-7.3 7.3-5-5z"/><path d="M14.5 4.5l5 5-7.3 7.3-5-5zM19.5 9.5l1.1-1.1a1.8 1.8 0 0 0 0-2.5l-1.5-1.5a1.8 1.8 0 0 0-2.5 0l-1.1 1.1M7.2 11.8c-2.4 0-3.7 1.6-3.7 3.9 0 1.6-.6 2.8-1 3.3 3.4.6 7.8-.3 7.7-4.2"/>',
    volume: '<path class="f" d="M4 9.3h3.4L12 5.3v13.4l-4.6-4H4a1 1 0 0 1-1-1v-3.4a1 1 0 0 1 1-1z"/><path d="M4 9.3h3.4L12 5.3v13.4l-4.6-4H4a1 1 0 0 1-1-1v-3.4a1 1 0 0 1 1-1zM15.6 9a4.2 4.2 0 0 1 0 6M18.4 6.3a8 8 0 0 1 0 11.4"/>',
    mute: '<path class="f" d="M4 9.3h3.4L12 5.3v13.4l-4.6-4H4a1 1 0 0 1-1-1v-3.4a1 1 0 0 1 1-1z"/><path d="M4 9.3h3.4L12 5.3v13.4l-4.6-4H4a1 1 0 0 1-1-1v-3.4a1 1 0 0 1 1-1zM16 9.5l5 5M21 9.5l-5 5"/>',
    lock: '<rect class="f" x="4.5" y="10.5" width="15" height="10.5" rx="3"/><rect x="4.5" y="10.5" width="15" height="10.5" rx="3"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7M12 14.6v2.4"/>',
    sliders: '<path d="M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20"/><circle class="f" cx="15" cy="7" r="2.5"/><circle cx="15" cy="7" r="2.5"/><circle class="f" cx="9" cy="17" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke-width="2.1"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h11" stroke-width="2"/>',
    mail: '<rect class="f" x="3" y="5" width="18" height="14" rx="3.5"/><rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M3.8 7.5l7.1 5a1.9 1.9 0 0 0 2.2 0l7.1-5"/>',
    heartMail: '<rect class="f" x="3" y="5" width="18" height="14" rx="3.5"/><rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M12 15.6s-3.4-2-3.4-4.2a1.7 1.7 0 0 1 3.4-.6 1.7 1.7 0 0 1 3.4.6c0 2.2-3.4 4.2-3.4 4.2z" fill="currentColor"/>',
    edit: '<path class="f" d="M15.6 4.4a2.1 2.1 0 0 1 3 3L8.4 17.6l-4 1 1-4z"/><path d="M15.6 4.4a2.1 2.1 0 0 1 3 3L8.4 17.6l-4 1 1-4zM13.5 6.5l3 3M12.5 20.5h7"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle class="f" cx="6.5" cy="18" r="2.5"/><circle cx="6.5" cy="18" r="2.5"/><circle class="f" cx="17.5" cy="16" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    info: `<path class="f" d="${FACE}"/><path d="${FACE}M12 11v5.5"/><circle cx="12" cy="7.8" r="1.2" fill="currentColor" stroke="none"/>`,
    help: `<path class="f" d="${FACE}"/><path d="${FACE}M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none"/>`,
    shield: '<path class="f" d="M12 3l7.5 2.8v5.6c0 4.6-3.1 8.2-7.5 9.6-4.4-1.4-7.5-5-7.5-9.6V5.8z"/><path d="M12 3l7.5 2.8v5.6c0 4.6-3.1 8.2-7.5 9.6-4.4-1.4-7.5-5-7.5-9.6V5.8zM8.8 12l2.2 2.2 4.4-4.4"/>',
    family: '<circle class="f" cx="8" cy="7" r="3"/><circle cx="8" cy="7" r="3"/><circle class="f" cx="17" cy="10" r="2.3"/><circle cx="17" cy="10" r="2.3"/><path d="M2.5 19.5c.5-3.6 2.6-5.6 5.5-5.6s5 2 5.5 5.6M13.8 19.5c.4-2.7 1.6-4.4 3.2-4.4s2.9 1.7 3.4 4.4"/>',
    bell: '<path class="f" d="M12 3.5a5.6 5.6 0 0 1 5.6 5.6v3.6l1.6 3.1a.8.8 0 0 1-.7 1.2H5.5a.8.8 0 0 1-.7-1.2l1.6-3.1V9.1A5.6 5.6 0 0 1 12 3.5z"/><path d="M12 3.5a5.6 5.6 0 0 1 5.6 5.6v3.6l1.6 3.1a.8.8 0 0 1-.7 1.2H5.5a.8.8 0 0 1-.7-1.2l1.6-3.1V9.1A5.6 5.6 0 0 1 12 3.5zM9.8 20a2.4 2.4 0 0 0 4.4 0"/>',
    download: '<rect class="f" x="3" y="13" width="18" height="8" rx="3"/><path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M3 15.5v2.5A3 3 0 0 0 6 21h12a3 3 0 0 0 3-3v-2.5"/>',
    trash: '<path class="f" d="M5.5 7h13l-.9 11.6a2.6 2.6 0 0 1-2.6 2.4H9a2.6 2.6 0 0 1-2.6-2.4z"/><path d="M5.5 7h13l-.9 11.6a2.6 2.6 0 0 1-2.6 2.4H9a2.6 2.6 0 0 1-2.6-2.4zM3.5 7h17M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M10 11v6M14 11v6"/>',
    flag: '<path class="f" d="M5 4h11.5l-2.2 4.5 2.2 4.5H5z"/><path d="M5 21V4h11.5l-2.2 4.5 2.2 4.5H5"/>',
    chat: '<path class="f" d="M12 3.5c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-1 0-2-.1-2.9-.4L4.5 20.5l1.1-3.9C4 15.3 3 13.3 3 11.1 3 6.9 7 3.5 12 3.5z"/><path d="M12 3.5c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-1 0-2-.1-2.9-.4L4.5 20.5l1.1-3.9C4 15.3 3 13.3 3 11.1 3 6.9 7 3.5 12 3.5z"/><circle cx="8.3" cy="11.1" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="11.1" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.7" cy="11.1" r="1.1" fill="currentColor" stroke="none"/>',
    copy: '<rect class="f" x="8" y="8" width="12.5" height="12.5" rx="3"/><rect x="8" y="8" width="12.5" height="12.5" rx="3"/><path d="M16 8V6.5A3 3 0 0 0 13 3.5H6.5a3 3 0 0 0-3 3V13a3 3 0 0 0 3 3H8"/>',
    link: '<path d="M10 14a4.2 4.2 0 0 0 6 0l3.1-3.1a4.2 4.2 0 0 0-6-6L11.6 6.4M14 10a4.2 4.2 0 0 0-6 0l-3.1 3.1a4.2 4.2 0 0 0 6 6l1.5-1.5" stroke-width="2"/>',
    refresh: '<path d="M20 11.5A8 8 0 0 0 5.6 6.8L3.5 9M3.5 4v5h5M4 12.5a8 8 0 0 0 14.4 4.7l2.1-2.2M20.5 20v-5h-5"/>',
    hash: '<path d="M5 9h15M4 15h15M10 3.5L8 20.5M16 3.5l-2 17" stroke-width="2"/>',
    warn: '<path class="f" d="M10.3 4.2a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z"/><path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3zM12 9.5v4.2"/><circle cx="12" cy="16.8" r="1.1" fill="currentColor" stroke="none"/>',
    check: `<path class="f" d="${FACE}"/><path d="${FACE}M8 12.2l2.8 2.8L16.2 9.6"/>`,
    doc: '<path class="f" d="M7 3h7l5 5v10.5A2.5 2.5 0 0 1 16.5 21h-9.5A2.5 2.5 0 0 1 4.5 18.5v-13A2.5 2.5 0 0 1 7 3z"/><path d="M14 3H7a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 7 21h9.5a2.5 2.5 0 0 0 2.5-2.5V8zM14 3v5h5M8.5 13h7M8.5 16.5h5"/>',
    search: '<circle class="f" cx="10.5" cy="10.5" r="6.5"/><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3l5.2 5.2" stroke-width="2.1"/>',
    star: '<path class="f" d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
    offline: `<path class="f" d="${FACE}"/><path d="${FACE}M8 12h8"/>`,
    // ---- janela
    min: '<path d="M6 12h12"/>',
    max: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
    restore: '<rect x="5" y="8" width="11" height="11" rx="2.2"/><path d="M9 5h8a2 2 0 0 1 2 2v8"/>',
    close: '<path d="M7 7l10 10M17 7L7 17"/>',
  };
  // Emojis usados como ícone na interface → ícone da marca.
  const EMOJI = {
    '📞': 'phone', '🎥': 'video', '📷': 'video', '👥': 'users', '📎': 'clip', '🖼️': 'image', '🎭': 'meme', '🚫': 'ban', '🚪': 'exit',
    '🙂': 'smile', '😊': 'smile', '😉': 'wink', '🗿': 'sticker', '📳': 'nudge', '🎤': 'mic', '🎙️': 'mic', '🖥️': 'screen', '🎧': 'headphones',
    '⚙️': 'sliders', '➕': 'plus', '💌': 'heartMail', '📁': 'folder', '🔤': 'type', '🎨': 'palette', '🖌️': 'brush', '🔊': 'volume', '🔇': 'mute',
    '🔔': 'bell', '📲': 'download', '🔒': 'lock', '👪': 'family', '🛡️': 'shield', 'ℹ️': 'info', '✏️': 'edit', '🎵': 'music', '⚠️': 'warn',
    '🚩': 'flag', '🗑️': 'trash', '💬': 'chat', '📋': 'copy', '🌐': 'globe', '🔗': 'link', '🔄': 'refresh', '#️⃣': 'hash', '✅': 'check',
    '👤': 'user', '🎮': 'game', '❌': 'velha', '🎡': 'roda', '👑': 'crown', '📶': 'signal', '🔑': 'key', '🎞️': 'film', '⏱️': 'clock', '🧽': 'eraser',
    '🔎': 'search', '⬇️': 'download', '💾': 'download', '🕶️': 'eyeOff', '🎬': 'layout', '☰': 'menu', '＋': 'plus',
    '👢': 'userMinus', '📴': 'offline', '📜': 'doc', '⭐': 'star', '📡': 'globe', '🔍': 'search',
  };
  const icone = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
  // Troca um emoji solto (ou no começo de um texto) pelo ícone da marca.
  const iconeDe = e => (EMOJI[e] ? icone(EMOJI[e]) : e);
  const tirarEmojiInicial = s => {
    const m = /^(\p{Extended_Pictographic}️?(?:⃣)?|#️⃣|＋)\s*/u.exec(String(s || ''));
    return m && EMOJI[m[1]] ? { ic: EMOJI[m[1]], resto: s.slice(m[0].length) } : null;
  };
  Object.assign(g, { IC, icone, iconeDe, EMOJI_IC: EMOJI, tirarEmojiInicial });
})(this);
