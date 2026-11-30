/**
 * Item-Grafiken als SVG-Markup im Raster 200 × 200.
 * Einheitlich: Licht von links oben, Kontur 5 in Nachtblau, Standschatten unten rechts.
 * Diese Grafiken nutzen die Oberfläche und der Collage-Renderer.
 * GRAPHICS_VERSION steigt bei jeder sichtbaren Änderung, ältere Stände bleiben erhalten.
 */
export const GRAPHICS_VERSION = 2;

const OUTLINE = '#14213f';

export interface ItemGraphic {
  /** Innerer SVG-Inhalt für viewBox 0 0 200 200 */
  svg: string;
  /** Hauptfarbe für Vorschauen und Collage-Stimmungen */
  colour: string;
}

/** Grafikstand 1, unverändert aufbewahrt für Beiträge, die mit ihm entstanden sind. */
export const ITEM_GRAPHICS_V1: Readonly<Record<string, ItemGraphic>> = {
  'bastei-sandstein': {
    colour: '#ddbf8e',
    svg:
      `<ellipse cx="106" cy="168" rx="66" ry="11" fill="#14213f" opacity=".18"/>` +
      `<path d="M38 122c-4-28 12-52 40-62 24-14 58-12 78 4 20 14 24 44 16 66-8 22-44 34-76 30-34-2-54-14-58-38Z" fill="#d6b27a" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M44 100c12-24 40-38 70-38 22 0 40 8 50 22-30-4-72 0-120 16Z" fill="#f3e4c8"/>` +
      `<path d="M150 66c18 14 24 44 16 66-8 22-40 32-62 30 30-18 48-50 46-96Z" fill="#b08752"/>` +
      `<path d="M42 120c38-8 80-10 126-6M46 140c38-4 76-4 114 0" stroke="#a9824c" stroke-width="4" stroke-linecap="round" fill="none"/>` +
      `<ellipse cx="78" cy="128" rx="7" ry="4.5" fill="#8d6a36"/><ellipse cx="98" cy="146" rx="5" ry="3.5" fill="#8d6a36"/><ellipse cx="130" cy="128" rx="6" ry="4" fill="#7a5a2e"/><ellipse cx="66" cy="106" rx="4" ry="3" fill="#a9824c"/>` +
      `<path d="M70 72c14-8 30-12 46-12" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" fill="none"/>`,
  },
  'bastei-steinbogen': {
    colour: '#ddbf8e',
    svg:
      `<ellipse cx="106" cy="170" rx="70" ry="10" fill="#14213f" opacity=".18"/>` +
      `<path d="M30 162V112a70 70 0 0 1 140 0v50h-34v-50a36 36 0 0 0-72 0v50Z" transform="translate(7 4)" fill="#b08752" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M30 162V112a70 70 0 0 1 140 0v50h-34v-50a36 36 0 0 0-72 0v50Z" fill="#ddbf8e" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M35 95A67 67 0 0 1 83 47l3 15A52 52 0 0 0 50 98ZM33 114h12v45H33Z" fill="#f3e4c8"/>` +
      `<path d="M133 54A67 67 0 0 1 167 112v47h-16v-47A50 50 0 0 0 125 69Z" fill="#c8a46c"/>` +
      `<path d="M47 82a60 60 0 0 1 12-14" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" fill="none"/>` +
      `<path d="M68 96 37 82M78 84 56 57M122 84l22-27M132 96l31-14M30 112h34M136 112h34M30 137h34M136 137h34M47 112v25M153 137v25" stroke="${OUTLINE}" stroke-width="3.5" stroke-linecap="round" fill="none"/>` +
      `<path d="M92 77h16l9-39H83Z" fill="#f3e4c8" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>`,
  },
  'bastei-fernglas': {
    colour: '#2a3c68',
    svg:
      `<ellipse cx="104" cy="170" rx="66" ry="10" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<rect x="84" y="66" width="32" height="28" rx="6" fill="#1f2f57"/>` +
      `<rect x="91" y="44" width="18" height="26" rx="6" fill="#40598f"/>` +
      `<rect x="42" y="52" width="44" height="66" rx="10" fill="#2a3c68"/><rect x="114" y="52" width="44" height="66" rx="10" fill="#2a3c68"/>` +
      `<rect x="48" y="32" width="32" height="26" rx="6" fill="#2a3c68"/><rect x="120" y="32" width="32" height="26" rx="6" fill="#2a3c68"/>` +
      `<circle cx="64" cy="126" r="34" fill="#2a3c68"/><circle cx="136" cy="126" r="34" fill="#2a3c68"/>` +
      `<circle cx="64" cy="126" r="22" fill="#2fa3b5"/><circle cx="136" cy="126" r="22" fill="#2fa3b5"/></g>` +
      `<path d="M47 60h9v34h-9ZM119 60h9v34h-9ZM53 37h7v16h-7ZM125 37h7v16h-7Z" fill="#4a64a0"/>` +
      `<path d="M74 58h9.5v34H74ZM146 58h9.5v34H146Z" fill="#1f2f57"/>` +
      `<path d="M95 52h10M95 58h10M95 64h10" stroke="${OUTLINE}" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M37 116a30 30 0 0 1 17-18M109 116a30 30 0 0 1 17-18" stroke="#4a64a0" stroke-width="6" stroke-linecap="round" fill="none"/>` +
      `<circle cx="61" cy="123" r="15" fill="#d4eef3"/><circle cx="133" cy="123" r="15" fill="#d4eef3"/>` +
      `<path d="M52 122a10 10 0 0 1 8-9M124 122a10 10 0 0 1 8-9" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'bastei-kiefernzweig': {
    colour: '#2f7d5b',
    svg:
      `<ellipse cx="104" cy="170" rx="58" ry="9" fill="#14213f" opacity=".18"/>` +
      `<path d="M110 86l-37-33M110 86l-20-46M110 86l0-50M110 86l20-46M110 86l37-33M110 86l48-15M110 86l50 5M110 86l43 25M110 86l29 40M66 125l-24-24M66 125l-11-32" stroke="${OUTLINE}" stroke-width="10" stroke-linecap="round" fill="none"/>` +
      `<path d="M110 86l-37-33M110 86l-20-46M110 86l0-50M110 86l20-46M110 86l37-33M110 86l48-15M110 86l50 5M110 86l43 25M110 86l29 40M66 125l-24-24M66 125l-11-32" stroke="#1f5c42" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path d="M38 152C60 134 88 110 110 86" stroke="${OUTLINE}" stroke-width="14" stroke-linecap="round" fill="none"/>` +
      `<path d="M38 152C60 134 88 110 110 86" stroke="#8d6a36" stroke-width="7" stroke-linecap="round" fill="none"/>` +
      `<g transform="rotate(-30 97.5 122.5)"><ellipse cx="97.5" cy="122.5" rx="13" ry="19" fill="#b08752" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M90 109c-4 6-5 14-3 24" stroke="#d6b27a" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path d="M86 115q11 5 23 0M85 124q12 5 25 0M88 133q9 4 19 0" stroke="#7a5a2e" stroke-width="3" stroke-linecap="round" fill="none"/></g>` +
      `<path d="M110 86l-32-44M110 86l-11-54M110 86l11-54M110 86l32-44M66 125l-20-32M66 125l-5-38M66 125l12-36M110 86l46-26M110 86l53-6M110 86l50 16M110 86l39 35" stroke="${OUTLINE}" stroke-width="10" stroke-linecap="round" fill="none"/>` +
      `<path d="M110 86l46-26M110 86l53-6M110 86l50 16M110 86l39 35" stroke="#2f7d5b" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path d="M110 86l-32-44M110 86l-11-54M110 86l11-54M110 86l32-44M66 125l-20-32M66 125l-5-38M66 125l12-36" stroke="#3f9a70" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path d="M106 70l-2-10M90 70l-6-8" stroke="#fffaf0" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  },

  'bastei-kletterseil': {
    colour: '#1d4aa8',
    svg:
      `<ellipse cx="104" cy="170" rx="58" ry="9" fill="#14213f" opacity=".18"/>` +
      `<path d="M88.8 54C50.7 59.5 28.3 100.2 39.5 126C48.5 146.3 77.6 150 100 150C122.4 150 151.5 146.3 160.5 126C171.7 100.2 149.3 59.5 111.2 54" stroke="${OUTLINE}" stroke-width="18" fill="none"/>` +
      `<path d="M88.8 54C50.7 59.5 28.3 100.2 39.5 126C48.5 146.3 77.6 150 100 150C122.4 150 151.5 146.3 160.5 126C171.7 100.2 149.3 59.5 111.2 54" stroke="#173f93" stroke-width="9" fill="none"/>` +
      `<path d="M71 63l-7-3M55 75l-7-1M45 90l-7 2M40 107l-6 4M47 133l-1 7M57 140l2 7M70 144l3 7M84 146l4 6M112 147l5 6M126 145l6 5M139 141l6 4M149 136l7 2M160 111l6-5M157 94l4-6M147 78l2-7M132 65l-1-7" stroke="#f2b632" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
      `<path d="M91.2 54C61.3 60.2 43.7 105.9 52.5 135C59.5 157.8 82.4 162 100 162C117.6 162 140.5 157.8 147.5 135C156.3 105.9 138.7 60.2 108.8 54" stroke="${OUTLINE}" stroke-width="18" fill="none"/>` +
      `<path d="M91.2 54C61.3 60.2 43.7 105.9 52.5 135C59.5 157.8 82.4 162 100 162C117.6 162 140.5 157.8 147.5 135C156.3 105.9 138.7 60.2 108.8 54" stroke="#1d4aa8" stroke-width="9" fill="none"/>` +
      `<path d="M78 63l-7-2M66 77l-7 1M57 94l-7 2M53 114l-6 4M59 143l-2 7M67 151l1 7M76 156l2 7M87 158l4 6M108 159l5 5M119 157l6 4M129 153l7 3M138 146l7 0M147 118l6-5M144 99l4-6M136 80l3-7M125 66l0-7" stroke="#f2b632" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
      `<path d="M90 54C56 59.9 36 103 46 130.5C54 152.1 80 156 100 156C120 156 146 152.1 154 130.5C164 103 144 59.9 110 54" stroke="${OUTLINE}" stroke-width="18" fill="none"/>` +
      `<path d="M90 54C56 59.9 36 103 46 130.5C54 152.1 80 156 100 156C120 156 146 152.1 154 130.5C164 103 144 59.9 110 54" stroke="#2556bd" stroke-width="9" fill="none"/>` +
      `<path d="M75 63l-7-3M61 76l-7 0M51 92l-7 2M47 110l-6 4M53 138l-1 7M62 145l1 7M73 150l3 7M86 152l4 6M110 153l5 6M122 151l6 5M134 147l7 3M144 141l7 1M154 115l6-5M151 96l4-6M142 79l2-7M129 65l0-7" stroke="#f2b632" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
      `<path d="M66 66q-10 8-15 18" stroke="#fffaf0" stroke-width="4" stroke-linecap="round" fill="none"/>` +
      `<rect x="82" y="36" width="36" height="26" rx="7" fill="#f2b632" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M94 40v18M106 40v18" stroke="#c98a14" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M88 42v12" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/>`,
  },

  'freiberg-silberstufe': {
    colour: '#4a5670',
    svg:
      `<ellipse cx="106" cy="168" rx="66" ry="11" fill="#14213f" opacity=".18"/>` +
      `<path d="M34 130 44 94 70 66l34-8 34 12 24 26 4 32-18 24-44 8-44-4Z" fill="#4a5670" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M44 94 70 66l34-8-6 28-36 16Z" fill="#6b7893"/>` +
      `<path d="M138 70l24 26 4 32-18 24-30 6 14-36-2-30Z" fill="#343d52"/>` +
      `<path d="M98 86l34-16M98 86l-36 16M62 102l-4 30M104 140l30-24" stroke="#2a3245" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
      `<g stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round" fill="#aab4c5">` +
      `<polygon points="62,114 70,100 88,96 98,106 94,122 74,128"/>` +
      `<polygon points="112,124 118,112 132,108 144,116 140,130 124,134"/>` +
      `<polygon points="104,90 112,80 124,84 122,96 108,98"/></g>` +
      `<g fill="#eef2f7"><polygon points="67,113 73,103 87,100 84,111"/><polygon points="116,123 121,114 131,111 128,121"/><polygon points="107,90 113,83 121,86 115,92"/></g>` +
      `<polygon points="88,92 91,101 100,104 91,107 88,116 85,107 76,104 85,101" fill="#ffffff"/>` +
      `<polygon points="136,104 138,110 144,112 138,114 136,120 134,114 128,112 134,110" fill="#ffffff"/>` +
      `<path d="M56 86c8-10 20-18 34-20" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" fill="none"/>`,
  },

  'freiberg-grubenlampe': {
    colour: '#f2b632',
    svg:
      `<ellipse cx="104" cy="168" rx="50" ry="9" fill="#14213f" opacity=".18"/>` +
      `<circle cx="100" cy="98" r="62" fill="#f2b632" opacity=".16"/><circle cx="100" cy="98" r="46" fill="#f2b632" opacity=".2"/>` +
      `<circle cx="100" cy="38" r="10" fill="none" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M80 66l6-18h28l6 18Z" fill="#d9a43a"/>` +
      `<rect x="76" y="66" width="48" height="60" fill="#ffe7a3"/>` +
      `<rect x="70" y="60" width="60" height="10" rx="3" fill="#d9a43a"/>` +
      `<rect x="68" y="122" width="64" height="10" rx="3" fill="#d9a43a"/>` +
      `<path d="M70 132h60l4 24q-34 8-68 0Z" fill="#d9a43a"/></g>` +
      `<path d="M104 70h17.5v52H104Z" fill="#f7cd62"/>` +
      `<path d="M100 78c10 14 14 24 8 32-4 6-12 6-16 0-6-8-2-18 8-32Z" fill="#f2b632" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M100 92c5 7 6 12 3 15-2 2-4 2-6 0-3-3-2-8 3-15Z" fill="#fff6d6"/>` +
      `<path d="M88 70v52M112 70v52" stroke="${OUTLINE}" stroke-width="4"/>` +
      `<path d="M72 135h12l-1 19h-10Z" fill="#f2c868"/><path d="M116 135h12l3 19-11 1Z" fill="#b07d1e"/>` +
      `<path d="M76 140v8M86 52l-3 10" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'freiberg-bergmannshut': {
    colour: '#262a35',
    svg:
      `<ellipse cx="106" cy="166" rx="64" ry="10" fill="#14213f" opacity=".18"/>` +
      `<ellipse cx="100" cy="134" rx="64" ry="20" fill="#262a35" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M42 130c4-8 16-12 26-13l-2 10c-9 1-17 2-24 3Z" fill="#3d4352"/>` +
      `<path d="M70 46 62 128q38 18 76 0l-8-82Z" fill="#262a35" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M74 54 67 112l9 3 4-61Z" fill="#3d4352"/><path d="M123 52l7 62 5-2-7-62Z" fill="#181b23"/>` +
      `<path d="M63 112q37 18 74 0l1 16q-38 18-76 0Z" fill="#14213f"/>` +
      `<path d="M63 117q37 18 74 0" stroke="#f2b632" stroke-width="3" fill="none"/>` +
      `<ellipse cx="100" cy="46" rx="30" ry="9" fill="#3d4352" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<g stroke="${OUTLINE}" stroke-width="4" stroke-linejoin="round">` +
      `<ellipse cx="84" cy="88" rx="6.5" ry="24" transform="rotate(-38 84 112)" fill="#f8fafd"/>` +
      `<ellipse cx="84" cy="88" rx="6.5" ry="24" transform="rotate(20 84 112)" fill="#f8fafd"/>` +
      `<ellipse cx="84" cy="86" rx="6.5" ry="26" transform="rotate(-19 84 112)" fill="#2f7d5b"/>` +
      `<ellipse cx="84" cy="84" rx="7" ry="28" transform="rotate(2 84 112)" fill="#f8fafd"/>` +
      `<circle cx="84" cy="114" r="9" fill="#f2b632"/></g>` +
      `<path d="M78 58c-2 12-4 26-5 40" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'freiberg-schlaegel-eisen': {
    colour: '#7d8aa3',
    svg:
      `<ellipse cx="104" cy="168" rx="64" ry="10" fill="#14213f" opacity=".18"/>` +
      `<g transform="rotate(-40 98 102)" stroke-linejoin="round">` +
      `<path d="M92 54h14v86l-7 22-7-22Z" fill="#7d8aa3" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M95 60h4v78h-4Z" fill="#b9c3d4"/>` +
      `<rect x="88" y="40" width="22" height="18" rx="5" fill="#9aa6ba" stroke="${OUTLINE}" stroke-width="5"/></g>` +
      `<g transform="rotate(40 98 102)" stroke-linejoin="round">` +
      `<rect x="91" y="64" width="14" height="100" rx="6" fill="#b08752" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M94 70h4v88h-4Z" fill="#ddbf8e"/>` +
      `<rect x="66" y="38" width="64" height="30" rx="5" fill="#7d8aa3" stroke="${OUTLINE}" stroke-width="5"/>` +
      `<path d="M69 41h58v7H69Z" fill="#b9c3d4"/><path d="M69 59h58v6H69Z" fill="#56627a"/>` +
      `<path d="M74 45h22" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/></g>`,
  },
  'freiberg-schwibbogenkerze': {
    colour: '#f8fafd',
    svg:
      `<ellipse cx="104" cy="168" rx="50" ry="9" fill="#14213f" opacity=".18"/>` +
      `<circle cx="100" cy="54" r="30" fill="#f2b632" opacity=".2"/><circle cx="100" cy="54" r="20" fill="#f2b632" opacity=".25"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M58 146h84l-8 14H66Z" fill="#d9a43a"/>` +
      `<path d="M78 128h44l-4 20H82Z" fill="#d9a43a"/>` +
      `<rect x="86" y="72" width="28" height="60" rx="4" fill="#f8fafd"/></g>` +
      `<path d="M104 76h7.5v53H104Z" fill="#dbe3ee"/>` +
      `<path d="M100 72V62" stroke="${OUTLINE}" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M100 26c12 16 15 28 9 36-4 6-14 6-18 0-6-8-3-20 9-36Z" fill="#f2b632" stroke="${OUTLINE}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M100 42c6 9 7 15 4 19-2 3-6 3-8 0-3-4-2-10 4-19Z" fill="#fff3c4"/>` +
      `<path d="M82 131h10l-1 15h-7Z" fill="#f2c868"/><path d="M110 131h9l-3 15h-7Z" fill="#b07d1e"/>` +
      `<path d="M66 152h14" stroke="#fffaf0" stroke-width="4" stroke-linecap="round"/>`,
  },
  'bautzen-turmfahne': {
    colour: '#f2b632',
    svg:
      `<ellipse cx="102" cy="168" rx="44" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<rect x="76" y="40" width="9" height="104" fill="#4a5670"/>` +
      `<path d="M56 166l24.5-30 24.5 30Z" fill="#1d4aa8"/>` +
      `<path d="M85 54h72l-14 22 18 22H85Z" fill="#f2b632"/>` +
      `<path d="M76 66 52 76l24 10Z" fill="#f2b632"/>` +
      `<rect x="72" y="50" width="17" height="8" rx="2" fill="#c98a14"/><rect x="72" y="94" width="17" height="8" rx="2" fill="#c98a14"/>` +
      `<circle cx="80.5" cy="128" r="15" fill="#f2b632"/>` +
      `<circle cx="80.5" cy="36" r="7" fill="#f2b632"/></g>` +
      `<path d="M89 57h65l-3.5 6H89Z" fill="#ffd978"/><path d="M89 88h64l6 8H89Z" fill="#c98a14"/>` +
      `<path d="M80.5 140 60 164h20.5Z" fill="#3f6cc6"/>` +
      `<circle cx="120" cy="76" r="7" fill="#c98a14" stroke="${OUTLINE}" stroke-width="3"/>` +
      `<path d="M92 132a12 12 0 0 1-12 8" stroke="#c98a14" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path d="M70 124a11 11 0 0 1 9-9M95 61h24" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'bautzen-osterei': {
    colour: '#d2402f',
    svg:
      `<ellipse cx="104" cy="170" rx="46" ry="9" fill="#14213f" opacity=".18"/>` +
      `<path d="M100 32c30 0 52 44 52 78 0 32-24 52-52 52s-52-20-52-52c0-34 22-78 52-78Z" fill="#d2402f"/>` +
      `<path d="M62 70c8-20 22-32 38-34-14 10-24 26-30 46Z" fill="#e8674f"/>` +
      `<path d="M150 124c-2 22-20 36-44 38 22-10 36-22 44-38Z" fill="#a52a21"/>` +
      `<path d="M48 92Q100 106 152 92V124Q100 138 48 124Z" fill="#f8fafd"/>` +
      `<path d="M48 92Q100 106 152 92M48 124Q100 138 152 124" stroke="#1d4aa8" stroke-width="5" fill="none"/>` +
      `<path d="M51 117l7-12 7 12ZM72 120l7-12 7 12ZM93 121l7-12 7 12ZM114 121l7-12 7 12ZM135 117l7-12 7 12Z" fill="#d2402f"/>` +
      `<g fill="#1d4aa8"><circle cx="68.5" cy="111" r="3"/><circle cx="89.5" cy="113" r="3"/><circle cx="110.5" cy="113" r="3"/><circle cx="131.5" cy="111" r="3"/></g>` +
      `<g fill="#f8fafd"><circle cx="76" cy="80" r="3"/><circle cx="92" cy="84" r="3"/><circle cx="108" cy="84" r="3"/><circle cx="124" cy="80" r="3"/><circle cx="80" cy="142" r="3"/><circle cx="100" cy="146" r="3"/><circle cx="120" cy="142" r="3"/></g>` +
      `<path d="M100 32c30 0 52 44 52 78 0 32-24 52-52 52s-52-20-52-52c0-34 22-78 52-78Z" fill="none" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M70 62c6-10 14-18 22-22" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" fill="none"/>`,
  },
  'bautzen-wegweiser': {
    colour: '#d6b27a',
    svg:
      `<ellipse cx="104" cy="170" rx="56" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<rect x="92" y="44" width="16" height="118" fill="#b08752"/>` +
      `<path d="M88 44l12-12 12 12Z" fill="#8d6a36"/>` +
      `<path d="M48 52h98l20 16-20 16H48Z" fill="#ddbf8e"/>` +
      `<path d="M152 98H54l-20 16 20 16h98Z" fill="#d6b27a"/></g>` +
      `<path d="M95 87h4v8h-4ZM95 133h4v18h-4Z" fill="#d6b27a"/>` +
      `<polygon points="56,166 60,154 67,160 72,146 80,157 86,148 92,156 100,145 108,156 114,148 120,157 128,146 133,160 140,154 144,166" fill="#2f7d5b" stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M72 151l4 8M100 150v8" stroke="#4f9e78" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M51 55h94l3 3H51ZM38 112l17-12h94v3H55Z" fill="#f3e4c8"/>` +
      `<path d="M51 77h95l-5 4H51ZM55 124h94v3H55Z" fill="#b08752"/>` +
      `<path d="M62 66h28M112 70h24M70 108h30M116 118h22" stroke="#a9824c" stroke-width="3" stroke-linecap="round"/>` +
      `<circle cx="100" cy="68" r="3" fill="${OUTLINE}"/><circle cx="100" cy="114" r="3" fill="${OUTLINE}"/>` +
      `<path d="M56 58h30" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>`,
  },
  'bautzen-chronik': {
    colour: '#1d4aa8',
    svg:
      `<ellipse cx="104" cy="170" rx="68" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M24 84q38-12 76 2 38-14 76-2v74q-38-12-76 4-38-16-76-4Z" fill="#1d4aa8"/>` +
      `<path d="M30 74q35-12 70 4 35-16 70-4v72q-35-12-70 4-35-16-70-4Z" fill="#e6d6b4"/>` +
      `<path d="M32 64q34-12 68 2v76q-34-14-68-2Z" fill="#f6eedb"/>` +
      `<path d="M168 64q-34-12-68 2v76q34-14 68-2Z" fill="#eadcbc"/></g>` +
      `<path d="M28 158q36-12 72 4" stroke="#3f6cc6" stroke-width="3" stroke-linecap="round" fill="none"/>` +
      `<path d="M103 68q10-4 20-6v74q-10 2-20 5Z" fill="#dccaa4"/>` +
      `<path d="M56 80q17-6 34 1M56 92q17-6 34 2M40 104q25-8 50 2M40 116q25-8 50 2M40 128q14-4 30-2M110 82q25-8 50-2M110 94q25-8 50-2M128 106q16-6 32-2M128 118q16-6 32-2M110 130q18-6 36-4" stroke="#9aa3b5" stroke-width="3" stroke-linecap="round" fill="none"/>` +
      `<path d="M38 75h12v20H38ZM110 101h12v20h-12Z" fill="#d2402f"/>` +
      `<path d="M41 79h6M113 105h6" stroke="#f2b632" stroke-width="2.5" stroke-linecap="round"/>` +
      `<path d="M97 150h8l2 22-6-5-6 5Z" fill="#d2402f" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M40 62q12-4 24-5" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'bautzen-strassenschild': {
    colour: '#1d4aa8',
    svg:
      `<ellipse cx="104" cy="170" rx="46" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<rect x="93" y="110" width="14" height="54" fill="#7d8aa3"/>` +
      `<rect x="33" y="57" width="140" height="70" rx="10" fill="#0f2659"/>` +
      `<rect x="28" y="52" width="140" height="70" rx="10" fill="#1d4aa8"/></g>` +
      `<path d="M96 128h4v34h-4Z" fill="#b9c3d4"/>` +
      `<path d="M40 64h80l-80 46Z" fill="#2a59bd"/>` +
      `<rect x="36" y="60" width="124" height="54" rx="5" fill="none" stroke="#f8fafd" stroke-width="4"/>` +
      `<path d="M50 80h66M124 80h22" stroke="#f8fafd" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M50 98h50M108 98h18" stroke="#f8fafd" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="89" y="124" width="22" height="7" rx="2" fill="#56627a" stroke="${OUTLINE}" stroke-width="3"/>` +
      `<path d="M40 56.5h24" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/>`,
  },
  'meissen-porzellanschale': {
    colour: '#f8fafd',
    svg:
      `<ellipse cx="104" cy="168" rx="58" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M74 136l4 18q22 6 44 0l4-18Z" fill="#dfe6f0"/>` +
      `<ellipse cx="100" cy="72" rx="70" ry="18" fill="#e9eff7"/>` +
      `<path d="M30 72a70 18 0 0 0 140 0c-2 44-30 70-70 70S32 116 30 72Z" fill="#f8fafd"/></g>` +
      `<path d="M36 74a64 13 0 0 1 84-15 64 11 0 0 0-78 17Z" fill="#d3dcea"/>` +
      `<path d="M150 98c-6 22-22 36-44 40 26-4 48-20 56-50Z" fill="#dbe3ef"/>` +
      `<path d="M38 84a62 14 0 0 0 124 0" stroke="#1d4aa8" stroke-width="3" fill="none"/>` +
      `<path d="M46 104c12 16 28 20 40 10s26-12 36 2 28 6 34-10" stroke="#1d4aa8" stroke-width="3.5" stroke-linecap="round" fill="none"/>` +
      `<path d="M86 114c-2-10 8-14 12-8 2 4-2 7-5 5M122 116c4 8 14 6 14-1 0-4-5-5-6-2" stroke="#1d4aa8" stroke-width="3" stroke-linecap="round" fill="none"/>` +
      `<g fill="#1d4aa8"><ellipse cx="60" cy="118" rx="8" ry="3.5" transform="rotate(30 60 118)"/><ellipse cx="106" cy="104" rx="8" ry="3.5" transform="rotate(-30 106 104)"/><ellipse cx="146" cy="110" rx="7" ry="3.5" transform="rotate(-50 146 110)"/><ellipse cx="74" cy="128" rx="7" ry="3" transform="rotate(10 74 128)"/>` +
      `<circle cx="70" cy="106" r="2.5"/><circle cx="114" cy="126" r="2.5"/><circle cx="132" cy="102" r="2.5"/></g>` +
      `<path d="M50 66q20-8 46-8" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
};

/**
 * Grafikstand 2: Kletterseil, Bergmannshut und Porzellanschale überarbeitet,
 * damit sie auch bei 64 Pixeln eindeutig sind. Alle übrigen Items wie in Stand 1.
 */
const REVISED: Record<string, ItemGraphic> = {
  'bastei-kletterseil': {
    colour: '#1d4aa8',
    svg:
      `<ellipse cx="104" cy="172" rx="62" ry="10" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<ellipse cx="100" cy="138" rx="58" ry="24" fill="#1d4aa8"/>` +
      `<ellipse cx="100" cy="134" rx="40" ry="13" fill="#14213f"/>` +
      `<ellipse cx="100" cy="114" rx="56" ry="23" fill="#2556bd"/>` +
      `<ellipse cx="100" cy="110" rx="38" ry="12" fill="#14213f"/>` +
      `<ellipse cx="100" cy="90" rx="54" ry="22" fill="#2f62cc"/>` +
      `<ellipse cx="100" cy="87" rx="36" ry="11" fill="#173f93"/></g>` +
      `<path d="M52 92q8-8 22-12M50 116q8-8 22-12M48 140q8-8 22-12" stroke="#fffaf0" stroke-width="4" stroke-linecap="round" fill="none"/>` +
      `<path d="M70 104l6 4M92 108l4 5M118 108l3 5M138 102l1 6M70 128l6 4M94 132l4 5M120 132l3 5M140 126l1 6M74 152l5 3M98 155l4 4M124 154l3 4" stroke="#f2b632" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M128 72c0-22 6-40 18-40s18 18 18 40-6 34-18 34-18-12-18-34Z" fill="none" stroke="${OUTLINE}" stroke-width="13"/>` +
      `<path d="M128 72c0-22 6-40 18-40s18 18 18 40-6 34-18 34-18-12-18-34Z" fill="none" stroke="#c7ced9" stroke-width="6"/>` +
      `<path d="M134 54c2-10 6-16 11-17" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none"/>` +
      `<rect x="154" y="58" width="12" height="24" rx="4" fill="#f2b632" stroke="${OUTLINE}" stroke-width="4"/>`,
  },
  'freiberg-bergmannshut': {
    colour: '#262a35',
    svg:
      `<ellipse cx="106" cy="170" rx="58" ry="10" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M52 150q48 16 96 0l-6 10q-42 14-84 0Z" fill="#14213f"/>` +
      `<path d="M64 66 56 150q44 16 88 0l-8-84Z" fill="#262a35"/>` +
      `<ellipse cx="100" cy="66" rx="36" ry="9" fill="#3d4352"/></g>` +
      `<path d="M68 74 61 144l10 3 5-72Z" fill="#3d4352"/>` +
      `<path d="M127 72l7 72 5-2-7-71Z" fill="#181b23"/>` +
      `<path d="M58 138q42 14 84 0" stroke="#f2b632" stroke-width="4" fill="none"/>` +
      `<g stroke="${OUTLINE}" stroke-width="3.5" stroke-linecap="round">` +
      `<path d="M84 124l32-32M116 124 84 92" stroke="#f2b632" stroke-width="7"/>` +
      `<path d="M84 124l32-32M116 124 84 92" fill="none" stroke-width="0"/></g>` +
      `<path d="M76 90l14-6 6 12-14 6ZM110 84l14 6-6 12-14-6Z" fill="#f2b632" stroke="${OUTLINE}" stroke-width="3"/>` +
      `<g stroke="${OUTLINE}" stroke-width="4" stroke-linejoin="round">` +
      `<path d="M80 62c-14-12-18-30-10-44 10 8 16 24 14 42Z" fill="#f8fafd"/>` +
      `<path d="M88 60c-4-16 2-34 14-42 4 14 0 30-10 42Z" fill="#2f7d5b"/>` +
      `<path d="M96 62c4-14 16-24 30-24-4 12-16 22-28 25Z" fill="#f8fafd"/></g>` +
      `<path d="M72 80c-2 16-4 36-6 54" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
  'meissen-porzellanschale': {
    colour: '#f8fafd',
    svg:
      `<ellipse cx="104" cy="168" rx="58" ry="9" fill="#14213f" opacity=".18"/>` +
      `<g stroke="${OUTLINE}" stroke-width="5" stroke-linejoin="round">` +
      `<path d="M74 136l4 18q22 6 44 0l4-18Z" fill="#dfe6f0"/>` +
      `<ellipse cx="100" cy="72" rx="70" ry="18" fill="#e9eff7"/>` +
      `<path d="M30 72a70 18 0 0 0 140 0c-2 44-30 70-70 70S32 116 30 72Z" fill="#f8fafd"/></g>` +
      `<path d="M36 74a64 13 0 0 1 84-15 64 11 0 0 0-78 17Z" fill="#d3dcea"/>` +
      `<path d="M150 98c-6 22-22 36-44 40 26-4 48-20 56-50Z" fill="#dbe3ef"/>` +
      `<path d="M34 84a66 15 0 0 0 132 0" stroke="#1d4aa8" stroke-width="7" fill="none"/>` +
      `<g fill="#1d4aa8"><circle cx="100" cy="112" r="7"/>` +
      `<ellipse cx="100" cy="98" rx="6" ry="9"/><ellipse cx="100" cy="126" rx="6" ry="9"/>` +
      `<ellipse cx="86" cy="112" rx="9" ry="6"/><ellipse cx="114" cy="112" rx="9" ry="6"/>` +
      `<ellipse cx="72" cy="122" rx="10" ry="4" transform="rotate(-20 72 122)"/>` +
      `<ellipse cx="128" cy="122" rx="10" ry="4" transform="rotate(20 128 122)"/></g>` +
      `<circle cx="100" cy="112" r="3" fill="#f8fafd"/>` +
      `<path d="M50 66q20-8 46-8" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  },
};

/** Aktueller Grafikstand */
export const ITEM_GRAPHICS: Readonly<Record<string, ItemGraphic>> = {
  ...ITEM_GRAPHICS_V1,
  ...REVISED,
};

export function itemSvg(id: string, size = 200): string {
  const graphic = ITEM_GRAPHICS[id];
  if (!graphic) throw new Error(`Unbekannte Item-Grafik: ${id}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${graphic.svg}</svg>`;
}
