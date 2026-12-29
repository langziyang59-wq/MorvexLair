// 莫尔维克斯的五色龙巢 · Tab 5【战略地图】D&D 古典羊皮纸双层交互地图与战术制图引擎
(function () {
  'use strict';

  const MAP_W = 1000;
  const MAP_H = 1250;
  const MILES_PER_UNIT_LOCAL = 1 / 145; // 145 SVG units = 1 英里 (exact match to 1-mile Lair shield ring)
  const LEAGUES_PER_UNIT_CONT = 300 / 240; // 240 SVG units = 300 里格

  const INK_COLORS = [
    { hex: '#1c1917', name: '古典墨黑' },
    { hex: '#dc2626', name: '战术猩红' },
    { hex: '#0284c7', name: '蓝龙雷青' },
    { hex: '#15803d', name: '酸毒翠绿' },
    { hex: '#d97706', name: '宝库鎏金' }
  ];

  const STROKE_WIDTHS = [
    { val: 2.5, label: '细' },
    { val: 5, label: '中' },
    { val: 8.5, label: '粗' }
  ];

  const PIN_ICONS = ['📌', '⚔️', '🔥', '💰', '⚠️', '💀'];

  // Camera state per layer (viewBox coordinates)
  const cameras = {
    continent: { scale: 1, vx: 0, vy: 0 },
    local: { scale: 1, vx: 0, vy: 0 }
  };

  // Per-layer Undo / Redo stacks for strokes & pins
  const undoStacks = { continent: [], local: [] };
  const redoStacks = { continent: [], local: [] };

  let mounted = false;
  let renderedLayerKey = null;
  let isTransitioningLayer = false;

  // Pointer interaction state
  const activePointers = new Map();
  let gesture = null; // { type: 'pan' | 'pinch' | 'token' | 'pin-drag' | 'draw' | 'erase', ... }
  let erasedInSwipe = false;

  // Modal temp state for pin creation/editing
  let modalPinDraft = null;

  function getApp() {
    return window.MorvexApp;
  }

  function getMapState() {
    const app = getApp();
    if (!app) return null;
    const st = app.getState();
    return st ? st.strategicMap : null;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function cloneLayerAnnotations(layerObj) {
    return {
      strokes: JSON.parse(JSON.stringify(layerObj.strokes || [])),
      pins: JSON.parse(JSON.stringify(layerObj.pins || []))
    };
  }

  function pushLayerUndo(layerKey) {
    const ms = getMapState();
    if (!ms) return;
    const layer = ms.layers[layerKey];
    undoStacks[layerKey].push(cloneLayerAnnotations(layer));
    if (undoStacks[layerKey].length > 30) undoStacks[layerKey].shift();
    redoStacks[layerKey] = [];
  }

  function performUndo() {
    const ms = getMapState();
    if (!ms) return;
    const lk = ms.activeLayer;
    const stack = undoStacks[lk];
    if (!stack || stack.length === 0) {
      getApp().showToast('当前地图没有可撤销的标注操作');
      return;
    }
    const currentSnap = cloneLayerAnnotations(ms.layers[lk]);
    redoStacks[lk].push(currentSnap);
    const prev = stack.pop();
    ms.layers[lk].strokes = prev.strokes;
    ms.layers[lk].pins = prev.pins;
    getApp().saveState();
    refreshMapOverlays();
    refreshToolbarUI();
    getApp().showToast('↩️ 已撤销地图标注');
  }

  function performRedo() {
    const ms = getMapState();
    if (!ms) return;
    const lk = ms.activeLayer;
    const stack = redoStacks[lk];
    if (!stack || stack.length === 0) {
      getApp().showToast('没有可重做的标注操作');
      return;
    }
    undoStacks[lk].push(cloneLayerAnnotations(ms.layers[lk]));
    const next = stack.pop();
    ms.layers[lk].strokes = next.strokes;
    ms.layers[lk].pins = next.pins;
    getApp().saveState();
    refreshMapOverlays();
    refreshToolbarUI();
    getApp().showToast('↪️ 已重做地图标注');
  }

  // ==================== SVG PARCHMENT DEFS & CARTOGRAPHY ART ====================
  function buildSharedDefsSvg() {
    return `
      <defs>
        <!-- Multi-layer Warm Aged Parchment Radial Gradient -->
        <radialGradient id="parchment-bg-grad" cx="48%" cy="44%" r="72%">
          <stop offset="0%" stop-color="#f1e1c4"/>
          <stop offset="48%" stop-color="#e8d5b5"/>
          <stop offset="82%" stop-color="#d4b98c"/>
          <stop offset="100%" stop-color="#b89563"/>
        </radialGradient>

        <!-- Sea Tint Parchment Wash for Continent -->
        <radialGradient id="parchment-sea-grad" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stop-color="#dfd0b2"/>
          <stop offset="65%" stop-color="#cbb58e"/>
          <stop offset="100%" stop-color="#ad8e61"/>
        </radialGradient>

        <!-- Deep Burnt-Umber Edge Vignette -->
        <radialGradient id="parchment-vignette-grad" cx="50%" cy="50%" r="70%">
          <stop offset="58%" stop-color="#3b230e" stop-opacity="0"/>
          <stop offset="86%" stop-color="#3b230e" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#231205" stop-opacity="0.62"/>
        </radialGradient>

        <!-- Mottled Water Stain Gradient -->
        <radialGradient id="water-stain-a" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#9c7444" stop-opacity="0.14"/>
          <stop offset="70%" stop-color="#8a6234" stop-opacity="0.09"/>
          <stop offset="100%" stop-color="#8a6234" stop-opacity="0"/>
        </radialGradient>

        <!-- 4th-Tier Lair Shield Aura Gradient -->
        <radialGradient id="lair-aura-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#4ade80" stop-opacity="0.16"/>
          <stop offset="68%" stop-color="#38bdf8" stop-opacity="0.11"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.03"/>
        </radialGradient>

        <!-- Campaign Portal Halo -->
        <radialGradient id="portal-glow-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.55"/>
          <stop offset="55%" stop-color="#dc2626" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>
        </radialGradient>

        <!-- Authentic SVG Fractal Noise Paper Fiber Filter -->
        <filter id="parchment-fiber-filter" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="3" seed="14" result="stainNoise"/>
          <feColorMatrix type="matrix" in="stainNoise" result="tintedNoise"
            values="0 0 0 0 0.56
                    0 0 0 0 0.41
                    0 0 0 0 0.22
                    0 0 0 0.16 0"/>
          <feComposite in="tintedNoise" in2="SourceGraphic" operator="atop"/>
        </filter>

        <!-- Token Drop Shadow -->
        <filter id="token-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a0f05" flood-opacity="0.58"/>
        </filter>

        <!-- Classic D&D Flat-Topped Hex Grid Pattern (r=32 -> width=96, height=55.425) -->
        <pattern id="dnd-hex-pattern" width="96" height="55.425" patternUnits="userSpaceOnUse">
          <path d="M32 0 L64 0 L80 27.713 L64 55.425 L32 55.425 L16 27.713 Z M80 27.713 L96 27.713 M0 27.713 L16 27.713"
            fill="none" stroke="#473018" stroke-width="1.15" stroke-opacity="0.25"/>
        </pattern>
      </defs>
    `;
  }

  function buildCompassRoseSvg(cx, cy, scale = 1) {
    return `
      <g transform="translate(${cx}, ${cy}) scale(${scale})" aria-hidden="true">
        <circle cx="0" cy="0" r="56" fill="#efe0c4" fill-opacity="0.65" stroke="#4a3219" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="49" fill="none" stroke="#6b4a26" stroke-width="0.9" stroke-dasharray="3 3"/>
        <circle cx="0" cy="0" r="22" fill="none" stroke="#4a3219" stroke-width="1.1"/>
        <!-- Minor Diagonal Points (NW, NE, SE, SW) -->
        <polygon points="0,-38 7,-7 0,0" fill="#4a3219" transform="rotate(45)"/>
        <polygon points="0,-38 -7,-7 0,0" fill="#c79a4b" transform="rotate(45)"/>
        <polygon points="0,-38 7,-7 0,0" fill="#4a3219" transform="rotate(135)"/>
        <polygon points="0,-38 -7,-7 0,0" fill="#c79a4b" transform="rotate(135)"/>
        <polygon points="0,-38 7,-7 0,0" fill="#4a3219" transform="rotate(225)"/>
        <polygon points="0,-38 -7,-7 0,0" fill="#c79a4b" transform="rotate(225)"/>
        <polygon points="0,-38 7,-7 0,0" fill="#4a3219" transform="rotate(315)"/>
        <polygon points="0,-38 -7,-7 0,0" fill="#c79a4b" transform="rotate(315)"/>
        <!-- Cardinal Points (N, E, S, W) -->
        <polygon points="0,-54 10,-10 0,0" fill="#7f1d1d"/>
        <polygon points="0,-54 -10,-10 0,0" fill="#d99b38"/>
        <polygon points="52,0 10,9 0,0" fill="#3a2510"/>
        <polygon points="52,0 10,-9 0,0" fill="#caa05a"/>
        <polygon points="0,52 -10,10 0,0" fill="#3a2510"/>
        <polygon points="0,52 10,10 0,0" fill="#caa05a"/>
        <polygon points="-52,0 -10,-9 0,0" fill="#3a2510"/>
        <polygon points="-52,0 -10,9 0,0" fill="#caa05a"/>
        <circle cx="0" cy="0" r="5.5" fill="#d99b38" stroke="#2c1b0c" stroke-width="1.5"/>
        <!-- N S E W Serif Labels -->
        <text x="0" y="-61" text-anchor="middle" font-family="Georgia, 'Noto Serif SC', serif" font-weight="700" font-size="16" fill="#7f1d1d">N</text>
        <text x="0" y="72" text-anchor="middle" font-family="Georgia, 'Noto Serif SC', serif" font-weight="700" font-size="14" fill="#3a2510">S</text>
        <text x="66" y="5" text-anchor="middle" font-family="Georgia, 'Noto Serif SC', serif" font-weight="700" font-size="14" fill="#3a2510">E</text>
        <text x="-66" y="5" text-anchor="middle" font-family="Georgia, 'Noto Serif SC', serif" font-weight="700" font-size="14" fill="#3a2510">W</text>
      </g>
    `;
  }

  function buildCartoucheSvg(title, subtitle, cx = 500, scale = 1) {
    return `
      <g transform="translate(${cx}, 74) scale(${scale})" aria-hidden="true">
        <!-- Ribbon tails -->
        <path d="M-248,6 L-285,-10 L-268,14 L-285,34 L-238,24 Z" fill="#c79e63" stroke="#472e14" stroke-width="2"/>
        <path d="M248,6 L285,-10 L268,14 L285,34 L238,24 Z" fill="#c79e63" stroke="#472e14" stroke-width="2"/>
        <!-- Main Scroll Banner -->
        <path d="M-245,-26 C-120,-36 120,-36 245,-26 C256,-6 256,18 245,36 C120,28 -120,28 -245,36 C-256,18 -256,-6 -245,-26 Z"
          fill="#efe0c2" stroke="#472e14" stroke-width="2.6"/>
        <path d="M-235,-19 C-115,-28 115,-28 235,-19 C244,-4 244,14 235,29 C115,21 -115,21 -235,29 C-244,14 -244,-4 -235,-19 Z"
          fill="none" stroke="#8a6234" stroke-width="1.1"/>
        <text x="0" y="2" text-anchor="middle" font-family="'Noto Serif SC', Georgia, serif" font-weight="700" font-size="25" fill="#281607" letter-spacing="2">${title}</text>
        <text x="0" y="21" text-anchor="middle" font-family="Georgia, 'Noto Serif SC', serif" font-size="12.5" fill="#63421f" letter-spacing="1.5">${subtitle}</text>
      </g>
    `;
  }

  function buildParchmentFrameAndBaseSvg(isContinent) {
    // Generate degree tick marks around border for authentic D&D atlas look
    let ticks = '';
    for (let x = 60; x <= 940; x += 80) {
      ticks += `<line x1="${x}" y1="18" x2="${x}" y2="28" stroke="#472e14" stroke-width="1.5"/>`;
      ticks += `<line x1="${x}" y1="1222" x2="${x}" y2="1232" stroke="#472e14" stroke-width="1.5"/>`;
    }
    for (let y = 70; y <= 1190; y += 80) {
      ticks += `<line x1="18" y1="${y}" x2="28" y2="${y}" stroke="#472e14" stroke-width="1.5"/>`;
      ticks += `<line x1="972" y1="${y}" x2="982" y2="${y}" stroke="#472e14" stroke-width="1.5"/>`;
    }

    return `
      <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(${isContinent ? '#parchment-sea-grad' : '#parchment-bg-grad'})"/>
      <!-- Organic Water Stains & Folding Creases -->
      <ellipse cx="190" cy="260" rx="230" ry="170" fill="url(#water-stain-a)"/>
      <ellipse cx="810" cy="960" rx="260" ry="190" fill="url(#water-stain-a)"/>
      <ellipse cx="760" cy="210" rx="180" ry="130" fill="url(#water-stain-a)"/>
      <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="transparent" filter="url(#parchment-fiber-filter)" opacity="0.85"/>
      <!-- Subtle Fold Creases -->
      <path d="M0,625 L1000,625 M500,0 L500,1250" stroke="#6e4e2a" stroke-width="1.2" stroke-opacity="0.14"/>
      <path d="M2,627 L1000,627 M502,0 L502,1250" stroke="#fbf2e1" stroke-width="1" stroke-opacity="0.18"/>
    ` + `<g id="frame-ticks-temp" display="none">${ticks}</g>`;
  }

  function buildOuterBorderFrameSvg(scaleBarHtml) {
    let ticks = '';
    for (let x = 80; x <= 920; x += 70) {
      ticks += `<line x1="${x}" y1="18" x2="${x}" y2="27" stroke="#472e14" stroke-width="1.4"/>`;
      ticks += `<line x1="${x}" y1="1223" x2="${x}" y2="1232" stroke="#472e14" stroke-width="1.4"/>`;
    }
    for (let y = 85; y <= 1165; y += 72) {
      ticks += `<line x1="18" y1="${y}" x2="27" y2="${y}" stroke="#472e14" stroke-width="1.4"/>`;
      ticks += `<line x1="973" y1="${y}" x2="982" y2="${y}" stroke="#472e14" stroke-width="1.4"/>`;
    }

    return `
      <!-- Aged Burnt Vignette -->
      <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#parchment-vignette-grad)" pointer-events="none"/>
      <!-- Classical Double Map Border -->
      <g pointer-events="none">
        <rect x="18" y="18" width="964" height="1214" fill="none" stroke="#3b240e" stroke-width="5"/>
        <rect x="27" y="27" width="946" height="1196" fill="none" stroke="#5c3b1b" stroke-width="1.8"/>
        ${ticks}
        <!-- Corner Filigree Ornaments -->
        <path d="M18,58 L58,18 M27,68 L68,27" stroke="#3b240e" stroke-width="2.2"/>
        <path d="M982,58 L942,18 M973,68 L932,27" stroke="#3b240e" stroke-width="2.2"/>
        <path d="M18,1192 L58,1232 M27,1182 L68,1223" stroke="#3b240e" stroke-width="2.2"/>
        <path d="M982,1192 L942,1232 M973,1182 L932,1223" stroke="#3b240e" stroke-width="2.2"/>
        ${scaleBarHtml}
      </g>
    `;
  }

  // Hand-drawn Mountain Cluster Helper
  function drawMountainChain(peaks, opts = {}) {
    const stroke = opts.stroke || '#3e2914';
    const shade = opts.shade || 'rgba(89, 59, 30, 0.34)';
    const snow = opts.snow || false;
    const lava = opts.lava || false;
    return peaks
      .map(([x, y, w, h]) => {
        const hw = w / 2;
        let extra = '';
        if (snow) {
          extra = `<polygon points="${x},${y - h} ${x - hw * 0.38},${y - h * 0.56} ${x},${y - h * 0.46} ${x + hw * 0.38},${y - h * 0.56}" fill="#f0f9ff" fill-opacity="0.86"/>`;
        } else if (lava) {
          extra = `
            <ellipse cx="${x}" cy="${y - h + 4}" rx="${w * 0.16}" ry="4" fill="#dc2626"/>
            <path d="M${x},${y - h + 5} Q${x - 4},${y - h * 0.55} ${x - 7},${y - h * 0.25}" stroke="#ef4444" stroke-width="2.4" fill="none"/>
            <path d="M${x + 2},${y - h - 4} Q${x + 12},${y - h - 18} ${x + 6},${y - h - 30}" stroke="#57534e" stroke-width="2" stroke-opacity="0.45" fill="none" stroke-dasharray="4 3"/>
          `;
        }
        return `
          <g>
            <polygon points="${x - hw},${y} ${x},${y - h} ${x + hw},${y}" fill="#dfd0b3" fill-opacity="0.5"/>
            <polygon points="${x},${y - h} ${x + hw},${y} ${x + hw * 0.12},${y}" fill="${shade}"/>
            ${extra}
            <path d="M${x - hw},${y} L${x},${y - h} L${x + hw},${y}" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="M${x},${y - h} L${x + hw * 0.14},${y - h * 0.22}" fill="none" stroke="${stroke}" stroke-width="1.4"/>
          </g>`;
      })
      .join('');
  }

  // Hand-drawn Forest Canopy Cluster Helper
  function drawForestCluster(trees, tint = 'rgba(71, 104, 54, 0.26)') {
    return trees
      .map(
        ([x, y, r]) => `
        <g transform="translate(${x}, ${y})">
          <circle cx="${-r * 0.45}" cy="${r * 0.15}" r="${r * 0.72}" fill="${tint}" stroke="#3e331f" stroke-width="1.5"/>
          <circle cx="${r * 0.45}" cy="${r * 0.15}" r="${r * 0.72}" fill="${tint}" stroke="#3e331f" stroke-width="1.5"/>
          <circle cx="0" cy="${-r * 0.35}" r="${r * 0.82}" fill="${tint}" stroke="#3e331f" stroke-width="1.6"/>
          <line x1="0" y1="${r * 0.5}" x2="0" y2="${r * 1.05}" stroke="#3e2914" stroke-width="1.8"/>
        </g>`
      )
      .join('');
  }

  // Hand-drawn Swamp Reed Tufts Helper
  function drawSwampTufts(spots) {
    return spots
      .map(
        ([x, y]) => `
        <g transform="translate(${x}, ${y})" stroke="#3f3a22" stroke-width="1.5" stroke-linecap="round" fill="none">
          <line x1="-16" y1="0" x2="16" y2="0"/>
          <line x1="-10" y1="5" x2="11" y2="5" stroke-opacity="0.65"/>
          <path d="M-5,0 L-8,-10 M0,0 L0,-13 M5,0 L8,-10"/>
        </g>`
      )
      .join('');
  }

  // ==================== LAYER 1: CONTINENT OF ELDORIA SVG ====================
  function buildContinentTerrainSvg() {
    const continentOutline =
      'M 225,180 C 310,132 435,120 555,134 C 675,148 790,170 845,245 ' +
      'C 892,310 875,405 902,485 C 925,555 895,650 842,705 ' +
      'C 792,756 710,745 675,795 C 642,842 630,925 568,988 ' +
      'C 498,1058 385,1095 282,1065 C 188,1038 140,958 135,862 ' +
      'C 130,775 178,708 152,618 C 122,515 98,425 132,328 ' +
      'C 158,254 176,208 225,180 Z';

    const islands = [
      'M 728,850 C 758,835 796,846 806,876 C 814,902 782,924 748,916 C 720,908 708,864 728,850 Z',
      'M 828,885 C 854,876 882,894 878,920 C 874,942 840,946 824,926 C 812,912 814,892 828,885 Z',
      'M 758,948 C 782,940 808,954 804,974 C 798,992 765,990 752,974 Z'
    ];

    const northPeaks = [
      [310, 235, 62, 46], [365, 222, 74, 58], [428, 212, 86, 68],
      [495, 202, 96, 78], [562, 214, 82, 64], [625, 226, 70, 52], [685, 240, 58, 44]
    ];

    const westVolcanoes = [
      [175, 415, 68, 56], [225, 448, 84, 70], [182, 502, 74, 60], [248, 525, 66, 52]
    ];

    const centralHills = [
      [605, 625, 52, 34], [648, 640, 58, 38], [415, 635, 48, 30]
    ];

    const southForests = [
      [255, 885, 22], [298, 902, 25], [342, 888, 21], [442, 915, 24],
      [485, 938, 26], [528, 910, 22], [235, 955, 24], [452, 985, 23],
      [335, 675, 18], [372, 695, 19], [595, 705, 18]
    ];

    const southSwamps = [
      [315, 965], [368, 995], [415, 960], [348, 1028], [285, 1010], [492, 810]
    ];

    const scaleBar = `
      <g transform="translate(88, 1178)">
        <text x="0" y="-10" font-family="'Noto Serif SC', Georgia, serif" font-size="13" font-weight="700" fill="#3b240e">比例尺 · 埃尔多利亚里格 (Leagues)</text>
        <rect x="0" y="0" width="80" height="9" fill="#3b240e" stroke="#3b240e" stroke-width="1.4"/>
        <rect x="80" y="0" width="80" height="9" fill="#efe0c2" stroke="#3b240e" stroke-width="1.4"/>
        <rect x="160" y="0" width="80" height="9" fill="#3b240e" stroke="#3b240e" stroke-width="1.4"/>
        <text x="0" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">0</text>
        <text x="72" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">100</text>
        <text x="152" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">200</text>
        <text x="228" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">300 里格</text>
      </g>
    `;

    return `
      <!-- Coastline Hatching Ripples (3 Concentric Hand-Drawn Water Rings) -->
      <path d="${continentOutline}" fill="none" stroke="#7c6242" stroke-width="18" stroke-opacity="0.18" stroke-linejoin="round"/>
      <path d="${continentOutline}" fill="none" stroke="#6b5133" stroke-width="9" stroke-opacity="0.28" stroke-linejoin="round"/>
      ${islands.map((d) => `<path d="${d}" fill="none" stroke="#6b5133" stroke-width="10" stroke-opacity="0.24"/>`).join('')}

      <!-- Main Continent Landmass -->
      <path d="${continentOutline}" fill="url(#parchment-bg-grad)" stroke="#3e2712" stroke-width="3.2" stroke-linejoin="round"/>
      ${islands.map((d) => `<path d="${d}" fill="#e8d5b5" stroke="#3e2712" stroke-width="2.4"/>`).join('')}

      <!-- Biome Tints -->
      <ellipse cx="495" cy="215" rx="235" ry="68" fill="#e0f2fe" fill-opacity="0.34"/>
      <ellipse cx="205" cy="465" rx="92" ry="110" fill="#dc2626" fill-opacity="0.09"/>
      <ellipse cx="785" cy="475" rx="102" ry="125" fill="#d97706" fill-opacity="0.12"/>
      <ellipse cx="385" cy="955" rx="185" ry="105" fill="#15803d" fill-opacity="0.12"/>

      <!-- Major Rivers (Silver River & Blackwater River draining south/southeast) -->
      <path d="M 465,245 Q 485,365 500,485 T 522,748 Q 535,835 645,832" fill="none" stroke="#3b596b" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M 522,748 Q 455,848 395,965 T 345,1072" fill="none" stroke="#2f4858" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M 615,350 Q 565,435 502,492" fill="none" stroke="#47687d" stroke-width="3.5" stroke-linecap="round"/>

      <!-- Imperial Trade Highways & Sea Shipping Lanes -->
      <path d="M 245,465 Q 375,480 500,495 Q 645,482 775,470" fill="none" stroke="#6e4720" stroke-width="2.2" stroke-dasharray="9 7"/>
      <path d="M 498,245 Q 498,370 500,495 Q 512,625 525,748" fill="none" stroke="#6e4720" stroke-width="2.4" stroke-dasharray="9 7"/>
      <path d="M 768,885 Q 695,842 638,830 Q 575,805 528,754" fill="none" stroke="#7c2d12" stroke-width="2.2" stroke-dasharray="5 6"/>
      <text x="692" y="824" font-family="'Noto Serif SC', serif" font-size="11.5" fill="#6e4720" transform="rotate(18, 692, 824)">海上商路(红龙蜕鳞航线)</text>

      <!-- Eastern Desert Dune Ripples & Lightning Obelisks -->
      <g stroke="#7c582b" stroke-width="1.8" fill="none">
        <path d="M725,410 Q760,395 795,410 T860,410"/>
        <path d="M715,525 Q755,508 795,525 T868,525"/>
        <path d="M735,565 Q775,548 815,565"/>
      </g>
      <polygon points="785,435 793,395 801,435" fill="#38bdf8" fill-opacity="0.35" stroke="#0369a1" stroke-width="1.6"/>
      <polygon points="822,452 828,420 834,452" fill="#38bdf8" fill-opacity="0.35" stroke="#0369a1" stroke-width="1.5"/>

      <!-- Terrain Illustrations -->
      ${drawMountainChain(northPeaks, { snow: true })}
      ${drawMountainChain(westVolcanoes, { lava: true })}
      ${drawMountainChain(centralHills)}
      ${drawForestCluster(southForests)}
      ${drawSwampTufts(southSwamps)}

      <!-- Sea Decorative Wave Lines -->
      <g stroke="#6e5536" stroke-width="1.4" stroke-opacity="0.45" fill="none">
        <path d="M55,220 Q72,213 89,220 T123,220"/>
        <path d="M72,235 Q89,228 106,235"/>
        <path d="M885,180 Q902,173 919,180 T953,180"/>
        <path d="M68,1065 Q85,1058 102,1065 T136,1065"/>
      </g>
      <text x="855" y="1035" text-anchor="middle" font-family="'Noto Serif SC', Georgia, serif" font-style="italic" font-size="15" fill="#5c4326" opacity="0.75">迷 雾 外 海</text>
      <text x="112" y="750" text-anchor="middle" font-family="'Noto Serif SC', Georgia, serif" font-style="italic" font-size="14" fill="#5c4326" opacity="0.72" transform="rotate(-78, 112, 750)">烬 灰 西 洋</text>

      ${buildCartoucheSvg('埃尔多利亚大陆', 'THE CONTINENT OF ELDORIA')}
      ${buildCompassRoseSvg(872, 1118, 0.92)}
      ${buildOuterBorderFrameSvg(scaleBar)}
    `;
  }

  // ==================== LAYER 2: BLACKWATER RIVER BASIN SVG ====================
  function buildLocalTerrainSvg() {
    const nwCliffs = [
      [125, 165, 62, 52], [178, 148, 76, 64], [242, 168, 66, 52], [142, 232, 58, 44]
    ];

    const neHills = [
      [615, 275, 62, 46], [678, 260, 72, 54], [755, 185, 76, 58],
      [832, 168, 82, 62], [888, 215, 64, 48]
    ];

    const eastQuarrySlopes = [
      [775, 495, 68, 52], [835, 545, 78, 60], [805, 625, 72, 54], [768, 695, 58, 42]
    ];

    const localTrees = [
      [485, 315, 18], [522, 338, 20], [458, 685, 19], [502, 712, 21],
      [625, 775, 20], [652, 835, 22], [748, 825, 19], [722, 868, 21],
      [255, 615, 19], [225, 655, 21], [568, 955, 22], [612, 985, 20]
    ];

    const swampReeds = [
      [268, 845], [195, 855], [248, 945], [172, 938], [218, 1005],
      [158, 1015], [112, 1102], [188, 1115], [358, 918], [392, 932]
    ];

    // 1 Mile = 145 SVG units!
    const scaleBar = `
      <g transform="translate(82, 1178)">
        <text x="0" y="-10" font-family="'Noto Serif SC', Georgia, serif" font-size="13" font-weight="700" fill="#3b240e">战术比例尺 · 英里 (1 英里 = 龙巢屏蔽半径)</text>
        <rect x="0" y="0" width="145" height="9" fill="#3b240e" stroke="#3b240e" stroke-width="1.4"/>
        <rect x="145" y="0" width="145" height="9" fill="#efe0c2" stroke="#3b240e" stroke-width="1.4"/>
        <line x1="72.5" y1="0" x2="72.5" y2="9" stroke="#efe0c2" stroke-width="1.4"/>
        <text x="0" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">0</text>
        <text x="60" y="24" font-family="Georgia, serif" font-size="11.5" fill="#5c3b1b">0.5</text>
        <text x="136" y="24" font-family="Georgia, serif" font-size="12" font-weight="700" fill="#3b240e">1 英里</text>
        <text x="275" y="24" font-family="Georgia, serif" font-size="12" fill="#3b240e">2 英里</text>
      </g>
    `;

    return `
      <!-- Southwest Swamp & Mudflat Wash -->
      <path d="M 55,785 Q 205,765 345,845 Q 435,905 395,1035 Q 355,1185 165,1195 Q 52,1165 55,785 Z"
        fill="#3f6212" fill-opacity="0.14"/>
      <!-- Reed Mudflat South of Blackwater Ferry -->
      <ellipse cx="372" cy="924" rx="64" ry="34" fill="#4d7c0f" fill-opacity="0.22" stroke="#4d5e2a" stroke-width="1.2" stroke-dasharray="4 3"/>

      <!-- Eastern Quarry Rocky Highland Contour -->
      <path d="M 595,435 Q 725,395 875,465 Q 920,585 845,715 Q 705,745 615,655 Q 565,555 595,435 Z"
        fill="#927048" fill-opacity="0.14" stroke="#785836" stroke-width="1.3" stroke-dasharray="6 5"/>

      <!-- Northwest Dry Canyon Fissure -->
      <path d="M 115,215 L 175,182 L 235,202 L 282,275" fill="none" stroke="#44301c" stroke-width="4.5" stroke-linecap="round"/>

      <!-- Tributary Streams (Northeast Rocky Creek & Old Watermill Stream) -->
      <path d="M 745,245 Q 675,305 615,365 Q 555,445 525,510 Q 465,542 392,545"
        fill="none" stroke="#3b5e70" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M 745,245 Q 675,305 615,365 Q 555,445 525,510 Q 465,542 392,545"
        fill="none" stroke="#7ba0b3" stroke-width="2" stroke-linecap="round" stroke-dasharray="10 8"/>

      <!-- MAIN BLACKWATER RIVER (Central-West Sinuous Murky Ink River) -->
      <path d="M 332,45 C 315,155 385,235 375,315 C 365,375 292,395 335,445 C 378,495 382,535 372,595 C 360,675 352,775 356,865 C 360,965 322,1085 315,1215"
        fill="none" stroke="#263842" stroke-width="34" stroke-linecap="round"/>
      <path d="M 332,45 C 315,155 385,235 375,315 C 365,375 292,395 335,445 C 378,495 382,535 372,595 C 360,675 352,775 356,865 C 360,965 322,1085 315,1215"
        fill="none" stroke="#466373" stroke-width="26" stroke-linecap="round"/>
      <path d="M 332,45 C 315,155 385,235 375,315 C 365,375 292,395 335,445 C 378,495 382,535 372,595 C 360,675 352,775 356,865 C 360,965 322,1085 315,1215"
        fill="none" stroke="#7ea1b2" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="16 14"/>

      <!-- River Name Label along Channel -->
      <text x="332" y="718" text-anchor="middle" font-family="'Noto Serif SC', Georgia, serif" font-weight="700" font-size="16" fill="#d9ebf5" opacity="0.88" transform="rotate(86, 332, 718)" letter-spacing="6">黑 水 河</text>

      <!-- Underwater Blind Spot Swirl &蘆葦腐泥灘 tactical callouts near Blackwater Ferry -->
      <circle cx="348" cy="862" r="13" fill="none" stroke="#bae6fd" stroke-width="1.6" stroke-dasharray="4 3"/>
      <text x="292" y="838" text-anchor="end" font-family="'Noto Sans SC', sans-serif" font-size="11.5" font-weight="700" fill="#1e3a5f">← 水下潜伏死角</text>
      <text x="415" y="944" text-anchor="start" font-family="'Noto Sans SC', sans-serif" font-size="11.5" font-weight="700" fill="#365314">↖ 南侧芦苇腐泥滩</text>

      <!-- RIVERSIDE IMPERIAL POST ROAD (官道) & TACTICAL TRAILS -->
      <path d="M 386,55 C 372,165 426,245 415,330 C 406,395 382,438 408,505 C 422,545 418,625 406,725 C 396,815 402,945 388,1195"
        fill="none" stroke="#5c3a1a" stroke-width="4.2" stroke-dasharray="12 8" stroke-linecap="round"/>
      <text x="424" y="698" font-family="'Noto Serif SC', serif" font-size="13" font-weight="700" fill="#5c3a1a" transform="rotate(85, 424, 698)" letter-spacing="4">沿河官道</text>

      <!-- Hidden Trails: Quarry <-> Watermill <-> Rocky Creek <-> Watchtower & Cliff Valley -->
      <path d="M 710,565 Q 618,538 525,510 Q 465,542 408,572" fill="none" stroke="#78522a" stroke-width="2.2" stroke-dasharray="5 6"/>
      <path d="M 710,565 Q 685,445 655,325 Q 742,262 825,205" fill="none" stroke="#78522a" stroke-width="2.2" stroke-dasharray="5 6"/>
      <path d="M 710,565 Q 702,685 695,805" fill="none" stroke="#78522a" stroke-width="2" stroke-dasharray="4 6"/>
      <path d="M 345,415 Q 265,305 190,190" fill="none" stroke="#78522a" stroke-width="2" stroke-dasharray="4 7"/>

      <!-- 4TH-TIER LAIR TERRITORY EFFECT: 1-MILE (r=145) ACID-MIST & STATIC SHIELD RING -->
      <g pointer-events="none">
        <circle cx="710" cy="565" r="145" fill="url(#lair-aura-grad)" stroke="#15803d" stroke-width="2.6" stroke-dasharray="11 7" stroke-opacity="0.72"/>
        <circle cx="710" cy="565" r="139" fill="none" stroke="#0284c7" stroke-width="1.8" stroke-dasharray="6 9" stroke-opacity="0.68"/>
        <path id="lair-aura-arc" d="M 574,565 A 136,136 0 0,1 846,565" fill="none"/>
        <text font-family="'Noto Sans SC', sans-serif" font-size="12" font-weight="700" fill="#14532d" letter-spacing="1">
          <textPath href="#lair-aura-arc" startOffset="50%" text-anchor="middle">✦ 4阶领地效应：方圆 1 里酸雾静电屏蔽场 ✦</textPath>
        </text>
      </g>

      <!-- Mountains, Forests & Swamp Reeds -->
      ${drawMountainChain(nwCliffs)}
      ${drawMountainChain(neHills)}
      ${drawMountainChain(eastQuarrySlopes)}
      ${drawForestCluster(localTrees)}
      ${drawSwampTufts(swampReeds)}

      ${buildCartoucheSvg('黑水河流域 · 莫尔维克斯领地', 'BLACKWATER BASIN · DOMAIN OF MORVEX', 355, 0.86)}
      ${buildCompassRoseSvg(872, 1112, 0.9)}
      ${buildOuterBorderFrameSvg(scaleBar)}
    `;
  }

  // ==================== BESPOKE LANDMARK ICONS & LABELS ====================
  function buildLandmarkIconSvg(iconType) {
    switch (iconType) {
      case 'campaign_portal':
        return `
          <circle cx="0" cy="0" r="46" fill="url(#portal-glow-grad)" class="portal-pulse-ring"/>
          <circle cx="0" cy="0" r="32" fill="none" stroke="#dc2626" stroke-width="2.5" class="portal-pulse-ring"/>
          <path d="M0,-24 L20,-14 V6 C20,18 11,26 0,30 C-11,26 -20,18 -20,6 V-14 Z" fill="#7f1d1d" stroke="#fbbf24" stroke-width="2.8"/>
          <polygon points="0,-13 4,-3 14,-3 6,4 9,14 0,8 -9,14 -6,4 -14,-3 -4,-3" fill="#fbbf24"/>
        `;
      case 'dragon_lair':
        return `
          <circle cx="0" cy="0" r="24" fill="#291d12" stroke="#fbbf24" stroke-width="3"/>
          <path d="M-13,6 L-9,-8 L-3,-2 L0,-13 L3,-2 L9,-8 L13,6 Z" fill="#fbbf24"/>
          <circle cx="-7" cy="9" r="2.3" fill="#4ade80"/>
          <circle cx="0" cy="9" r="2.5" fill="#38bdf8"/>
          <circle cx="7" cy="9" r="2.3" fill="#a855f7"/>
        `;
      case 'dark_tower':
        return `
          <circle cx="0" cy="0" r="23" fill="#fee2e2" fill-opacity="0.85" stroke="#dc2626" stroke-width="2.5"/>
          <path d="M-9,16 L-7,-8 L0,-22 L7,-8 L9,16 Z" fill="#1f2937" stroke="#991b1b" stroke-width="1.8"/>
          <line x1="-8" y1="-1" x2="8" y2="-1" stroke="#fca5a5" stroke-width="1.2"/>
          <line x1="-8" y1="6" x2="8" y2="6" stroke="#fca5a5" stroke-width="1.2"/>
          <circle cx="0" cy="-6" r="2.4" fill="#ef4444"/>
        `;
      case 'ferry_dock':
        return `
          <circle cx="0" cy="0" r="20" fill="#fef3c7" stroke="#b91c1c" stroke-width="2.2"/>
          <path d="M-12,3 L12,3 L8,10 L-8,10 Z" fill="#78350f"/>
          <line x1="0" y1="-11" x2="0" y2="3" stroke="#451a03" stroke-width="2.2"/>
          <polygon points="0,-11 10,-4 0,-2" fill="#dc2626"/>
        `;
      case 'ambush_crossed':
        return `
          <circle cx="0" cy="0" r="18" fill="#efe0c2" stroke="#7c2d12" stroke-width="2"/>
          <path d="M-9,9 L9,-9 M-9,-9 L9,9" stroke="#991b1b" stroke-width="3" stroke-linecap="round"/>
        `;
      case 'swamp_camp':
        return `
          <circle cx="0" cy="0" r="18" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
          <path d="M-10,8 L0,-9 L10,8 Z" fill="#166534"/>
        `;
      case 'skull_pit':
        return `
          <circle cx="0" cy="0" r="18" fill="#ecfccb" stroke="#3f6212" stroke-width="2"/>
          <circle cx="0" cy="-2" r="7.5" fill="#365314"/>
          <rect x="-4" y="4" width="8" height="5" rx="1" fill="#365314"/>
          <circle cx="-2.6" cy="-2.5" r="1.7" fill="#ecfccb"/>
          <circle cx="2.6" cy="-2.5" r="1.7" fill="#ecfccb"/>
        `;
      case 'ravine_camp':
        return `
          <circle cx="0" cy="0" r="18" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
          <polygon points="-9,8 -3,-8 2,3 6,-6 10,8" fill="#1e40af"/>
        `;
      case 'ruined_tower':
        return `
          <circle cx="0" cy="0" r="19" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.2"/>
          <path d="M-8,10 V-6 H-4 V-2 H0 V-8 H5 V-1 H8 V10 Z" fill="#0369a1"/>
        `;
      case 'lightning_cave':
        return `
          <circle cx="0" cy="0" r="19" fill="#e0f2fe" stroke="#0369a1" stroke-width="2.2"/>
          <path d="M-11,9 Q0,-14 11,9 Z" fill="#1e293b"/>
          <polyline points="2,-9 -4,0 2,0 -3,9" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      case 'watermill':
        return `
          <circle cx="0" cy="0" r="17" fill="#fef3c7" stroke="#78350f" stroke-width="2"/>
          <circle cx="0" cy="0" r="8" fill="none" stroke="#78350f" stroke-width="2.2"/>
          <path d="M-8,0 H8 M0,-8 V8 M-5.6,-5.6 L5.6,5.6 M-5.6,5.6 L5.6,-5.6" stroke="#78350f" stroke-width="1.4"/>
        `;
      case 'barrow_tomb':
        return `
          <circle cx="0" cy="0" r="17" fill="#e7e5e4" stroke="#57534e" stroke-width="2"/>
          <path d="M-8,8 V-2 A8,8 0 0,1 8,-2 V8 Z" fill="#44403c"/>
        `;
      default:
        return `
          <circle cx="0" cy="0" r="19" fill="#efe0c2" stroke="#472e14" stroke-width="2.3"/>
          <polygon points="0,-10 3,-3 10,-3 4,2 6,9 0,5 -6,9 -4,2 -10,-3 -3,-3" fill="#7c2d12"/>
        `;
    }
  }

  function buildLandmarksLayerSvg(layerKey) {
    const list = (window.STRATEGIC_MAP_LANDMARKS && window.STRATEGIC_MAP_LANDMARKS[layerKey]) || [];
    const ms = getMapState();
    const notes = (ms && ms.layers[layerKey] && ms.layers[layerKey].landmarkNotes) || {};

    return list
      .map((lm) => {
        const hasNote = Boolean(notes[lm.id] && notes[lm.id].trim());
        const labelText = lm.shortName || lm.name;
        const boxW = Math.max(128, labelText.length * 14.5 + (hasNote ? 22 : 12));
        const subText = lm.isPortal ? '点击进入剧情地图 ➔' : lm.subLabel || lm.region || '';
        const subW = subText ? Math.max(118, subText.length * 11 + 14) : 0;

        return `
          <g class="map-landmark-group" id="map-lm-${lm.id}" data-landmark-id="${lm.id}" transform="translate(${lm.x}, ${lm.y})">
            <circle cx="0" cy="0" r="30" fill="#fbbf24" fill-opacity="0.22" opacity="0" class="landmark-hover-ring"/>
            ${buildLandmarkIconSvg(lm.iconType)}
            <!-- Parchment Nameplate Tag -->
            <g transform="translate(0, ${lm.isPortal ? 42 : 31})">
              <rect x="${-boxW / 2}" y="-12" width="${boxW}" height="22" rx="6"
                fill="${lm.isPortal ? '#7f1d1d' : '#f5e8ce'}" fill-opacity="0.94"
                stroke="${lm.isPortal ? '#fbbf24' : '#4a3219'}" stroke-width="${lm.isPortal ? 2 : 1.5}"/>
              <text x="0" y="4" text-anchor="middle" font-family="'Noto Serif SC', 'Noto Sans SC', serif"
                font-weight="700" font-size="13" fill="${lm.isPortal ? '#fde68a' : '#241406'}">${labelText}${hasNote ? ' 📝' : ''}</text>
              ${
                subText
                  ? `<g transform="translate(0, 20)">
                      <rect x="${-subW / 2}" y="-9" width="${subW}" height="17" rx="5"
                        fill="${lm.isPortal ? '#fbbf24' : '#332211'}" fill-opacity="${lm.isPortal ? 0.95 : 0.82}"/>
                      <text x="0" y="3.5" text-anchor="middle" font-family="'Noto Sans SC', sans-serif"
                        font-weight="700" font-size="10.5" fill="${lm.isPortal ? '#450a0a' : '#f8ebd2'}">${subText}</text>
                    </g>`
                  : ''
              }
            </g>
          </g>`;
      })
      .join('');
  }

  // ==================== CUSTOM CARTOON THREE-HEADED MORVEX TOKEN ====================
  function buildMorvexTokenSvg(x, y) {
    return `
      <g id="morvex-token" class="morvex-token-group" transform="translate(${x}, ${y})" filter="url(#token-shadow)" role="button" aria-label="莫尔维克斯三首龙王棋子（可自由拖动）">
        <!-- Invisible generous thumb touch halo -->
        <circle cx="0" cy="0" r="44" fill="transparent"/>

        <!-- Forged Hoard-Gold Medallion Base -->
        <circle cx="0" cy="0" r="35" fill="#181512" stroke="#fbbf24" stroke-width="3.6"/>
        <circle cx="0" cy="0" r="30.5" fill="#231f1a" stroke="#b45309" stroke-width="1.3"/>

        <!-- White Dragon Frost-Blue Scales Collar at Base of Necks -->
        <g fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.1">
          <path d="M-22,15 Q-15,7 -8,15 Q-15,23 -22,15 Z"/>
          <path d="M-11,18 Q-4,9 3,18 Q-4,26 -11,18 Z"/>
          <path d="M0,18 Q7,9 14,18 Q7,26 0,18 Z"/>
          <path d="M9,15 Q16,7 23,15 Q16,23 9,15 Z"/>
        </g>

        <!-- LEFT HEAD: Black Dragon (Curved Horns, Glowing Acid-Green Slit Eyes, Smirking Fangs) -->
        <g transform="translate(-17, 1) rotate(-14)">
          <!-- Curved Black Horns -->
          <path d="M-6,-11 Q-15,-20 -11,-25 Q-5,-20 -2,-13 Z" fill="#111827" stroke="#4ade80" stroke-width="0.9"/>
          <path d="M2,-12 Q0,-21 5,-24 Q6,-18 5,-11 Z" fill="#111827" stroke="#4ade80" stroke-width="0.8"/>
          <!-- Head Silhouette -->
          <path d="M-11,4 C-13,-6 -7,-14 2,-13 C9,-12 12,-4 10,4 C7,9 -6,10 -11,4 Z" fill="#1f2937" stroke="#4ade80" stroke-width="1.4"/>
          <!-- Glowing Acid-Green Slit Eye -->
          <ellipse cx="-2" cy="-4" rx="3.4" ry="2.5" fill="#4ade80"/>
          <line x1="-2" y1="-6.2" x2="-2" y2="-1.8" stroke="#052e16" stroke-width="1.3"/>
          <!-- Mischievous Toothy Grin & Fangs -->
          <path d="M-9,3 Q-1,6 6,2" fill="none" stroke="#4ade80" stroke-width="1.3" stroke-linecap="round"/>
          <polygon points="-6,4 -4.5,7.5 -3,4.3" fill="#f8fafc"/>
          <polygon points="1,4.2 2.5,7.5 4,3.5" fill="#f8fafc"/>
        </g>

        <!-- RIGHT HEAD: Green Dragon (Elegant Bone Crest Spines, Sly Venom-Green & Spore-Violet Eyes) -->
        <g transform="translate(17, 1) rotate(14)">
          <!-- Elegant Swept Bone-Crest Spines -->
          <path d="M-2,-12 L2,-24 L5,-12 L11,-22 L9,-9 L15,-15 L10,-4 Z" fill="#86efac" stroke="#15803d" stroke-width="1"/>
          <!-- Head Silhouette -->
          <path d="M-10,4 C-12,-4 -8,-12 0,-13 C8,-14 13,-6 11,4 C6,10 -6,9 -10,4 Z" fill="#166534" stroke="#a855f7" stroke-width="1.4"/>
          <!-- Sly Venom-Green Slit Eye -->
          <ellipse cx="2" cy="-4" rx="3.4" ry="2.4" fill="#4ade80"/>
          <line x1="2" y1="-6" x2="2" y2="-2" stroke="#14532d" stroke-width="1.3"/>
          <!-- Spore Glow Motes -->
          <circle cx="8" cy="-1" r="1.5" fill="#c084fc"/>
          <circle cx="-5" cy="-8" r="1.2" fill="#a855f7"/>
          <path d="M-6,2.5 Q1,5.5 8,2.5" fill="none" stroke="#bbf7d0" stroke-width="1.2" stroke-linecap="round"/>
        </g>

        <!-- CENTER HEAD: Blue Dragon (Signature Nasal Single Horn, Crackling Cyan Lightning Arcs, Proud Gaze) -->
        <g transform="translate(0, -7)">
          <!-- Crown Horns -->
          <polygon points="-9,-10 -14,-22 -4,-13" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1"/>
          <polygon points="9,-10 14,-22 4,-13" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1"/>
          <!-- Proud Central Head -->
          <path d="M-11,5 C-13,-6 -8,-15 0,-15 C8,-15 13,-6 11,5 C8,12 -8,12 -11,5 Z" fill="#0284c7" stroke="#e0f2fe" stroke-width="1.5"/>
          <!-- Signature Nasal Single Horn (鼻端独角) -->
          <polygon points="0,-5 -3.2,4 0,-14 3.2,4" fill="#fde68a" stroke="#78350f" stroke-width="1"/>
          <!-- Fierce Lightning Eyes -->
          <ellipse cx="-5.2" cy="-4.5" rx="2.8" ry="2.1" fill="#e0f2fe"/>
          <line x1="-5.2" y1="-6.2" x2="-5.2" y2="-2.8" stroke="#082f49" stroke-width="1.2"/>
          <ellipse cx="5.2" cy="-4.5" rx="2.8" ry="2.1" fill="#e0f2fe"/>
          <line x1="5.2" y1="-6.2" x2="5.2" y2="-2.8" stroke="#082f49" stroke-width="1.2"/>
          <!-- Crackling Cyan Electric Arcs -->
          <polyline points="-15,-17 -9,-19 -11,-25 -4,-23" fill="none" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round"/>
          <polyline points="15,-17 9,-19 11,-25 4,-23" fill="none" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round"/>
        </g>

        <!-- Nameplate Scroll on Token Bottom -->
        <rect x="-29" y="23" width="58" height="14" rx="5" fill="#291809" stroke="#fbbf24" stroke-width="1.3"/>
        <text x="0" y="33" text-anchor="middle" font-family="'Noto Sans SC', sans-serif" font-weight="800" font-size="9.5" fill="#fde68a">莫尔维克斯</text>
      </g>
    `;
  }

  // ==================== DYNAMIC STROKES & CUSTOM PINS SVG ====================
  function buildDrawingsAndPinsSvg(layerKey) {
    const ms = getMapState();
    if (!ms || !ms.showAnnotations) return '';
    const layer = ms.layers[layerKey];
    if (!layer) return '';

    const strokesHtml = (layer.strokes || [])
      .map(
        (st) => `
        <g class="map-stroke-item" data-stroke-id="${st.id}">
          <path d="${st.d}" fill="none" stroke="transparent" stroke-width="${Math.max(24, st.width * 3.5)}" stroke-linecap="round" stroke-linejoin="round" class="map-stroke-hit" data-stroke-id="${st.id}"/>
          <path d="${st.d}" fill="none" stroke="${st.color}" stroke-width="${st.width}" stroke-linecap="round" stroke-linejoin="round"
            ${st.dashed ? 'stroke-dasharray="14 9"' : ''} pointer-events="none"/>
        </g>`
      )
      .join('');

    const pinsHtml = (layer.pins || [])
      .map((pin) => {
        const text = String(pin.text || '标注');
        const boxW = Math.max(76, text.length * 13 + 30);
        const color = pin.color || '#dc2626';
        return `
          <g class="map-custom-pin" id="map-pin-${pin.id}" data-pin-id="${pin.id}" transform="translate(${pin.x}, ${pin.y})">
            <circle cx="0" cy="0" r="22" fill="transparent"/>
            <line x1="0" y1="0" x2="0" y2="-18" stroke="#291809" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="0" cy="0" r="4" fill="${color}" stroke="#fffbeb" stroke-width="1.3"/>
            <g transform="translate(0, -30)">
              <rect x="${-boxW / 2}" y="-13" width="${boxW}" height="24" rx="7" fill="#fffbeb" fill-opacity="0.95" stroke="${color}" stroke-width="2.2"/>
              <text x="0" y="3.5" text-anchor="middle" font-family="'Noto Sans SC', sans-serif" font-weight="700" font-size="12.5" fill="${color}">${pin.icon || '📌'} ${escapeSvgText(text)}</text>
            </g>
          </g>`;
      })
      .join('');

    return `${strokesHtml}${pinsHtml}`;
  }

  function escapeSvgText(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ==================== MOUNT & SURGICAL UPDATES ====================
  function render() {
    const container = document.getElementById('tab-map');
    const ms = getMapState();
    if (!container || !ms) return;

    if (!mounted || !container.querySelector('#parchment-svg')) {
      mountMapShell(container);
      mounted = true;
    }

    if (renderedLayerKey !== ms.activeLayer) {
      rebuildActiveMapSvg();
    } else {
      refreshMapOverlays();
    }
    refreshToolbarUI();
  }

  function mountMapShell(container) {
    container.innerHTML = `
      <div class="map-tab-wrapper" id="map-tab-wrapper">
        <!-- Top Breadcrumb / Layer Switch Capsule -->
        <div class="map-top-bar">
          <div class="layer-capsule" role="tablist" aria-label="战略地图层级切换">
            <button type="button" class="layer-switch-btn" id="btn-layer-continent" data-map-act="switch-layer" data-layer="continent">
              🌍 埃尔多利亚大陆全图
            </button>
            <button type="button" class="layer-switch-btn" id="btn-layer-local" data-map-act="switch-layer" data-layer="local">
              ⚔️ 黑水河流域(剧情图)
            </button>
          </div>
        </div>

        <!-- Mutual-Exclusion Cartography Toolbar -->
        <div class="carto-toolbar" id="carto-toolbar">
          <div class="mode-quartet" role="radiogroup" aria-label="地图触控模式">
            <button type="button" class="carto-mode-btn" id="btn-mode-pan" data-map-act="set-mode" data-mode="pan">
              <span>🖐️ 浏览/棋子</span>
            </button>
            <button type="button" class="carto-mode-btn" id="btn-mode-draw" data-map-act="set-mode" data-mode="draw">
              <span>✏️ 自由画笔</span>
            </button>
            <button type="button" class="carto-mode-btn" id="btn-mode-pin" data-map-act="set-mode" data-mode="pin">
              <span>📝 写字插旗</span>
            </button>
            <button type="button" class="carto-mode-btn" id="btn-mode-erase" data-map-act="set-mode" data-mode="erase">
              <span>🧹 橡皮擦</span>
            </button>
          </div>

          <!-- Context Subbar for Brush / Pin Colors & Line Styles -->
          <div class="carto-subbar" id="carto-subbar" hidden></div>

          <!-- Utility Controls Row -->
          <div class="carto-util-row">
            <button type="button" class="carto-util-btn" id="btn-map-undo" data-map-act="undo" title="撤销上一笔">↩️ 撤销</button>
            <button type="button" class="carto-util-btn" id="btn-map-redo" data-map-act="redo" title="重做">↪️ 重做</button>
            <button type="button" class="carto-util-btn" id="btn-map-toggle-notes" data-map-act="toggle-annotations">👁️ 标注</button>
            <button type="button" class="carto-util-btn" id="btn-map-toggle-hex" data-map-act="toggle-hex">⬢ 六角网</button>
            <button type="button" class="carto-util-btn danger" id="btn-map-clear-all" data-map-act="confirm-clear">🗑️ 清空</button>
          </div>
          <div class="map-mode-hint" id="map-mode-pill">🖐️ 浏览平移 · 按住三首龙可拖动 · 点地标看卷轴</div>
        </div>

        <!-- Parchment Map Interactive Stage -->
        <div class="parchment-viewport" id="parchment-viewport">
          <div class="map-hud-topright" id="map-hud-topright">
            <button type="button" class="btn-parchment-return" id="btn-return-continent" data-map-act="switch-layer" data-layer="continent">
              🌍 返回大陆全图
            </button>
          </div>

          <svg id="parchment-svg" class="parchment-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="D&D 羊皮纸战略地图"></svg>

          <div class="map-hud-bottomleft">
            <button type="button" class="btn-map-token-act" id="btn-token-home" data-map-act="token-home">🏠 一键回巢</button>
            <button type="button" class="btn-map-token-act" id="btn-token-center" data-map-act="token-center">🎯 定位主角</button>
          </div>

          <div class="map-hud-zoom">
            <button type="button" class="btn-zoom-ctrl" id="btn-map-zoom-in" data-map-act="zoom" data-dir="in" aria-label="放大地图">+</button>
            <button type="button" class="btn-zoom-ctrl" id="btn-map-zoom-reset" data-map-act="zoom" data-dir="reset" style="font-size:0.72rem;" aria-label="适应屏幕">1:1</button>
            <button type="button" class="btn-zoom-ctrl" id="btn-map-zoom-out" data-map-act="zoom" data-dir="out" aria-label="缩小地图">−</button>
          </div>
        </div>
      </div>
    `;

    bindMapEvents(container);
  }

  function rebuildActiveMapSvg() {
    const svg = document.getElementById('parchment-svg');
    const ms = getMapState();
    if (!svg || !ms) return;

    const lk = ms.activeLayer;
    renderedLayerKey = lk;
    const isCont = lk === 'continent';
    const layerData = ms.layers[lk];
    const tok = layerData.token || layerData.home;

    svg.innerHTML = `
      ${buildSharedDefsSvg()}
      <g id="layer-base">${buildParchmentFrameAndBaseSvg(isCont)}</g>
      <g id="layer-terrain">${isCont ? buildContinentTerrainSvg() : buildLocalTerrainSvg()}</g>
      <rect id="layer-hex-rect" x="27" y="27" width="946" height="1196" fill="url(#dnd-hex-pattern)" pointer-events="none" style="display:${ms.showHexGrid ? 'block' : 'none'};"/>
      <g id="layer-landmarks">${buildLandmarksLayerSvg(lk)}</g>
      <g id="layer-annotations">${buildDrawingsAndPinsSvg(lk)}</g>
      <g id="layer-live-stroke" pointer-events="none"></g>
      <g id="layer-token">${buildMorvexTokenSvg(tok.x, tok.y)}</g>
    `;

    applyCameraViewBox();
  }

  function refreshMapOverlays() {
    const svg = document.getElementById('parchment-svg');
    const ms = getMapState();
    if (!svg || !ms) return;
    const lk = ms.activeLayer;
    const layerData = ms.layers[lk];

    const hexEl = svg.querySelector('#layer-hex-rect');
    if (hexEl) hexEl.style.display = ms.showHexGrid ? 'block' : 'none';

    const lmGroup = svg.querySelector('#layer-landmarks');
    if (lmGroup) lmGroup.innerHTML = buildLandmarksLayerSvg(lk);

    const annGroup = svg.querySelector('#layer-annotations');
    if (annGroup) annGroup.innerHTML = buildDrawingsAndPinsSvg(lk);

    const tokenEl = svg.querySelector('#morvex-token');
    if (tokenEl && layerData && layerData.token && (!gesture || gesture.type !== 'token')) {
      tokenEl.setAttribute('transform', `translate(${layerData.token.x}, ${layerData.token.y})`);
    }
  }

  function refreshToolbarUI() {
    const ms = getMapState();
    if (!ms) return;
    const lk = ms.activeLayer;

    const btnCont = document.getElementById('btn-layer-continent');
    const btnLocal = document.getElementById('btn-layer-local');
    if (btnCont) btnCont.classList.toggle('active', lk === 'continent');
    if (btnLocal) btnLocal.classList.toggle('active', lk === 'local');

    const returnBtn = document.getElementById('btn-return-continent');
    if (returnBtn) returnBtn.style.display = lk === 'local' ? 'inline-flex' : 'none';

    const homeBtn = document.getElementById('btn-token-home');
    if (homeBtn) homeBtn.textContent = lk === 'local' ? '🏠 一键回巢' : '🏠 回黑水河';

    ['pan', 'draw', 'pin', 'erase'].forEach((m) => {
      const b = document.getElementById(`btn-mode-${m}`);
      if (b) b.classList.toggle('active', ms.toolMode === m);
    });

    const pill = document.getElementById('map-mode-pill');
    if (pill) {
      const labels = {
        pan: '🖐️ 浏览平移 · 按住三首龙可拖动 · 点地标看卷轴',
        draw: `✏️ 画笔模式 (${ms.dashedLine ? '虚线行军' : '实线战术'}) · 单指直接手绘`,
        pin: '📝 插旗写字 · 点击地图任意处添加/编辑标注',
        erase: '🧹 橡皮擦模式 · 点选或划过笔迹/旗标即可擦除'
      };
      pill.textContent = labels[ms.toolMode] || labels.pan;
    }

    const subbar = document.getElementById('carto-subbar');
    if (subbar) {
      if (ms.toolMode === 'draw') {
        subbar.hidden = false;
        const swatches = INK_COLORS.map(
          (c) => `<button type="button" class="ink-swatch ${ms.inkColor === c.hex ? 'active' : ''}" style="background:${c.hex};" data-map-act="set-ink" data-color="${c.hex}" title="${c.name}" aria-label="${c.name}"></button>`
        ).join('');
        const widths = STROKE_WIDTHS.map(
          (w) => `<button type="button" class="carto-mini-chip ${Number(ms.strokeWidth) === w.val ? 'active' : ''}" data-map-act="set-width" data-width="${w.val}">${w.label}</button>`
        ).join('');
        subbar.innerHTML = `
          <div class="ink-swatches">${swatches}</div>
          <div class="stroke-options">
            ${widths}
            <button type="button" class="carto-mini-chip ${ms.dashedLine ? 'active' : ''}" id="btn-toggle-dashed" data-map-act="toggle-dashed">
              ${ms.dashedLine ? '--- 虚线' : '─── 实线'}
            </button>
          </div>
        `;
      } else if (ms.toolMode === 'pin') {
        subbar.hidden = false;
        const swatches = INK_COLORS.map(
          (c) => `<button type="button" class="ink-swatch ${ms.inkColor === c.hex ? 'active' : ''}" style="background:${c.hex};" data-map-act="set-ink" data-color="${c.hex}" title="${c.name}"></button>`
        ).join('');
        const icons = PIN_ICONS.map(
          (ic) => `<button type="button" class="carto-mini-chip ${ms.pinIcon === ic ? 'active' : ''}" data-map-act="set-pin-icon" data-icon="${ic}">${ic}</button>`
        ).join('');
        subbar.innerHTML = `
          <div class="ink-swatches">${swatches}</div>
          <div class="stroke-options">${icons}</div>
        `;
      } else {
        subbar.hidden = true;
      }
    }

    const btnNotes = document.getElementById('btn-map-toggle-notes');
    if (btnNotes) {
      btnNotes.classList.toggle('on', Boolean(ms.showAnnotations));
      btnNotes.textContent = ms.showAnnotations ? '👁️ 标注:显' : '🙈 标注:隐';
    }
    const btnHex = document.getElementById('btn-map-toggle-hex');
    if (btnHex) {
      btnHex.classList.toggle('on', Boolean(ms.showHexGrid));
      btnHex.textContent = ms.showHexGrid ? '⬢ 网格:开' : '⬢ 网格:关';
    }
    const btnUndo = document.getElementById('btn-map-undo');
    if (btnUndo) btnUndo.disabled = !(undoStacks[lk] && undoStacks[lk].length > 0);
    const btnRedo = document.getElementById('btn-map-redo');
    if (btnRedo) btnRedo.disabled = !(redoStacks[lk] && redoStacks[lk].length > 0);
  }

  // ==================== CAMERA VIEWBOX & LAYER ZOOM TRANSITION ====================
  function applyCameraViewBox() {
    const svg = document.getElementById('parchment-svg');
    const ms = getMapState();
    if (!svg || !ms) return;
    const cam = cameras[ms.activeLayer];
    const vw = MAP_W / cam.scale;
    const vh = MAP_H / cam.scale;
    cam.vx = clamp(cam.vx, 0, MAP_W - vw);
    cam.vy = clamp(cam.vy, 0, MAP_H - vh);
    svg.setAttribute('viewBox', `${cam.vx.toFixed(2)} ${cam.vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
  }

  function zoomAtLogicalPoint(newScale, fx, fy) {
    const ms = getMapState();
    if (!ms) return;
    const cam = cameras[ms.activeLayer];
    const clampedScale = clamp(newScale, 1, 3.6);
    const oldVw = MAP_W / cam.scale;
    const oldVh = MAP_H / cam.scale;
    const ratioX = (fx - cam.vx) / oldVw;
    const ratioY = (fy - cam.vy) / oldVh;
    cam.scale = clampedScale;
    const newVw = MAP_W / cam.scale;
    const newVh = MAP_H / cam.scale;
    cam.vx = clamp(fx - ratioX * newVw, 0, MAP_W - newVw);
    cam.vy = clamp(fy - ratioY * newVh, 0, MAP_H - newVh);
    applyCameraViewBox();
  }

  function switchMapLayerWithTransition(targetLayer) {
    const ms = getMapState();
    if (!ms || ms.activeLayer === targetLayer || isTransitioningLayer) return;
    const svg = document.getElementById('parchment-svg');
    isTransitioningLayer = true;

    if (svg) {
      svg.style.transformOrigin = targetLayer === 'local' ? '52.5% 60%' : '50% 50%';
      svg.classList.add('zooming-transition');
    }

    setTimeout(() => {
      ms.activeLayer = targetLayer;
      getApp().saveState();
      rebuildActiveMapSvg();
      refreshToolbarUI();
      if (svg) {
        svg.classList.remove('zooming-transition');
      }
      setTimeout(() => {
        isTransitioningLayer = false;
      }, 240);
      getApp().showToast(
        targetLayer === 'local'
          ? '⚔️ 已进入【黑水河流域 · 莫尔维克斯领地】剧情地图'
          : '🌍 已切换至【埃尔多利亚大陆】宏观全图'
      );
    }, 210);
  }

  function clientToSvgPoint(clientX, clientY) {
    const svg = document.getElementById('parchment-svg');
    if (!svg) return { x: 500, y: 625 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 500, y: 625 };
    const loc = pt.matrixTransform(ctm.inverse());
    return {
      x: clamp(Math.round(loc.x * 10) / 10, 28, MAP_W - 28),
      y: clamp(Math.round(loc.y * 10) / 10, 28, MAP_H - 28)
    };
  }

  function pointsToSmoothSvgPath(pts) {
    if (!pts || pts.length === 0) return '';
    if (pts.length === 1) {
      const p = pts[0];
      return `M ${p.x} ${p.y} L ${p.x + 0.5} ${p.y + 0.5}`;
    }
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
      const midY = ((pts[i].y + pts[i + 1].y) / 2).toFixed(1);
      d += ` Q ${pts[i].x} ${pts[i].y} ${midX} ${midY}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }

  // ==================== MODALS: PARCHMENT LANDMARK SCROLL & CUSTOM PINS ====================
  function openLandmarkScrollModal(landmarkId) {
    const ms = getMapState();
    if (!ms) return;
    const lk = ms.activeLayer;
    const list = window.STRATEGIC_MAP_LANDMARKS[lk] || [];
    const lm = list.find((item) => item.id === landmarkId);
    if (!lm) return;

    const layerData = ms.layers[lk];
    const currentNote = (layerData.landmarkNotes && layerData.landmarkNotes[lm.id]) || '';
    const esc = getApp().escapeHtml;

    // Calculate distance from Lair / Home and from Morvex's current Token
    const dxHome = lm.x - layerData.home.x;
    const dyHome = lm.y - layerData.home.y;
    const distHomeUnits = Math.hypot(dxHome, dyHome);
    const dxTok = lm.x - layerData.token.x;
    const dyTok = lm.y - layerData.token.y;
    const distTokUnits = Math.hypot(dxTok, dyTok);

    const distText =
      lk === 'local'
        ? `距旧采石坑龙巢约 ${(distHomeUnits * MILES_PER_UNIT_LOCAL).toFixed(1)} 英里 ｜ 距莫尔维克斯当前位置 ${(distTokUnits * MILES_PER_UNIT_LOCAL).toFixed(1)} 英里`
        : `距黑水河战役区约 ${Math.round(distHomeUnits * LEAGUES_PER_UNIT_CONT)} 里格`;

    getApp().openModal(`
      <div class="parchment-scroll-sheet">
        <h3 id="modal-title" class="parchment-scroll-title">📜 ${esc(lm.name)}</h3>
        <span class="parchment-scroll-badge" style="background:${esc(lm.badgeColor || '#7c2d12')};">${esc(lm.badge)}</span>
        <div style="font-size:0.74rem;color:#5c3b1b;margin-top:7px;font-weight:700;">🧭 ${esc(distText)}</div>
        <p class="parchment-scroll-body">${esc(lm.summary)}</p>

        <label for="landmark-note-textarea" style="display:block;font-size:0.78rem;font-weight:700;color:#3b240e;margin-bottom:5px;">
          ✒️ 龙王战略情报备注（自动持久保存）：
        </label>
        <textarea id="landmark-note-textarea" class="parchment-note-input" placeholder="在此记录伏击计划、驻军变动、战利品线索…">${esc(currentNote)}</textarea>
      </div>

      <div class="save-actions-row">
        <button type="button" class="btn-util" id="btn-move-token-here" data-lm-x="${lm.x}" data-lm-y="${lm.y}">🐉 移棋至此</button>
        <button type="button" class="btn-util" style="background:rgba(251,191,36,0.2);border-color:var(--hoard-gold);color:var(--hoard-gold);" id="btn-save-landmark-note" data-lm-id="${lm.id}">💾 保存备注</button>
      </div>
    `);

    const saveBtn = document.getElementById('btn-save-landmark-note');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const ta = document.getElementById('landmark-note-textarea');
        if (ta) {
          ms.layers[lk].landmarkNotes[lm.id] = ta.value.trim();
          getApp().saveState();
          refreshMapOverlays();
          getApp().closeModal();
          getApp().showToast(`📜 已保存【${lm.shortName || lm.name}】战略备注`);
        }
      });
    }

    const moveBtn = document.getElementById('btn-move-token-here');
    if (moveBtn) {
      moveBtn.addEventListener('click', () => {
        const ta = document.getElementById('landmark-note-textarea');
        if (ta) ms.layers[lk].landmarkNotes[lm.id] = ta.value.trim();
        ms.layers[lk].token = { x: lm.x, y: clamp(lm.y - 24, 40, MAP_H - 40) };
        getApp().saveState();
        refreshMapOverlays();
        getApp().closeModal();
        getApp().showToast(`🐉 莫尔维克斯已飞抵【${lm.shortName || lm.name}】`);
      });
    }
  }

  function openPinEditorModal(opts) {
    const ms = getMapState();
    if (!ms) return;
    const lk = ms.activeLayer;
    const esc = getApp().escapeHtml;
    const existingPin = opts.pinId ? ms.layers[lk].pins.find((p) => p.id === opts.pinId) : null;

    modalPinDraft = {
      pinId: existingPin ? existingPin.id : null,
      x: existingPin ? existingPin.x : opts.x,
      y: existingPin ? existingPin.y : opts.y,
      text: existingPin ? existingPin.text : '',
      icon: existingPin ? existingPin.icon : ms.pinIcon || '📌',
      color: existingPin ? existingPin.color : ms.inkColor || '#dc2626'
    };

    const renderModalBody = () => {
      const iconBtns = PIN_ICONS.map(
        (ic) => `<button type="button" class="pin-icon-opt ${modalPinDraft.icon === ic ? 'active' : ''}" data-pin-pick-icon="${ic}">${ic}</button>`
      ).join('');
      const colorBtns = INK_COLORS.map(
        (c) => `<button type="button" class="ink-swatch ${modalPinDraft.color === c.hex ? 'active' : ''}" style="background:${c.hex};width:32px;height:32px;" data-pin-pick-color="${c.hex}" title="${c.name}"></button>`
      ).join('');

      getApp().openModal(`
        <h3 id="modal-title" style="margin:0;font-size:1rem;color:var(--hoard-gold);">
          ${modalPinDraft.pinId ? '📝 编辑地图战术标注' : '📝 新增地图战术标注'}
        </h3>
        <input type="text" class="gold-input" id="pin-text-input" maxlength="24" placeholder="输入标注文字（如：下次埋伏点、巡逻盲区）" value="${esc(modalPinDraft.text)}" />
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${['下次埋伏点', '巡逻盲区', '军团集结处', '战利品藏匿'].map((preset) => `<button type="button" class="section-tag" data-pin-preset="${preset}" style="padding:4px 9px;cursor:pointer;">+ ${preset}</button>`).join('')}
        </div>
        <div style="font-size:0.76rem;color:var(--text-secondary);">选择旗标图标：</div>
        <div class="pin-icon-picker">${iconBtns}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px;">
          <span style="font-size:0.76rem;color:var(--text-secondary);">文字与边框墨色：</span>
          <div class="ink-swatches">${colorBtns}</div>
        </div>
        <div class="save-actions-row" style="margin-top:4px;">
          ${
            modalPinDraft.pinId
              ? `<button type="button" class="btn-reset-danger" id="btn-delete-pin">🗑️ 删除标注</button>`
              : `<button type="button" class="btn-util" data-action="close-modal">取消</button>`
          }
          <button type="button" class="btn-util" style="background:rgba(74,222,128,0.2);border-color:var(--dragon-black);color:var(--dragon-black);" id="btn-save-pin">
            ${modalPinDraft.pinId ? '保存修改' : '插旗标注'}
          </button>
        </div>
      `);

      const sheet = document.getElementById('modal-sheet');
      if (!sheet) return;

      sheet.querySelectorAll('[data-pin-preset]').forEach((b) => {
        b.addEventListener('click', () => {
          const inp = document.getElementById('pin-text-input');
          if (inp) {
            inp.value = b.dataset.pinPreset;
            modalPinDraft.text = inp.value;
          }
        });
      });

      sheet.querySelectorAll('[data-pin-pick-icon]').forEach((b) => {
        b.addEventListener('click', () => {
          const inp = document.getElementById('pin-text-input');
          if (inp) modalPinDraft.text = inp.value;
          modalPinDraft.icon = b.dataset.pinPickIcon;
          ms.pinIcon = modalPinDraft.icon;
          renderModalBody();
        });
      });

      sheet.querySelectorAll('[data-pin-pick-color]').forEach((b) => {
        b.addEventListener('click', () => {
          const inp = document.getElementById('pin-text-input');
          if (inp) modalPinDraft.text = inp.value;
          modalPinDraft.color = b.dataset.pinPickColor;
          ms.inkColor = modalPinDraft.color;
          renderModalBody();
        });
      });

      const savePinBtn = document.getElementById('btn-save-pin');
      if (savePinBtn) {
        savePinBtn.addEventListener('click', () => {
          const inp = document.getElementById('pin-text-input');
          const txt = (inp ? inp.value : modalPinDraft.text).trim();
          if (!txt) {
            getApp().showToast('请输入标注文字内容');
            return;
          }
          pushLayerUndo(lk);
          if (modalPinDraft.pinId) {
            const target = ms.layers[lk].pins.find((p) => p.id === modalPinDraft.pinId);
            if (target) {
              target.text = txt;
              target.icon = modalPinDraft.icon;
              target.color = modalPinDraft.color;
            }
          } else {
            ms.layers[lk].pins.push({
              id: 'pin-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
              x: modalPinDraft.x,
              y: modalPinDraft.y,
              text: txt,
              icon: modalPinDraft.icon,
              color: modalPinDraft.color
            });
          }
          ms.showAnnotations = true;
          getApp().saveState();
          refreshMapOverlays();
          refreshToolbarUI();
          getApp().closeModal();
          getApp().showToast(`📌 已保存地图标注【${txt}】`);
        });
      }

      const delPinBtn = document.getElementById('btn-delete-pin');
      if (delPinBtn) {
        delPinBtn.addEventListener('click', () => {
          pushLayerUndo(lk);
          ms.layers[lk].pins = ms.layers[lk].pins.filter((p) => p.id !== modalPinDraft.pinId);
          getApp().saveState();
          refreshMapOverlays();
          refreshToolbarUI();
          getApp().closeModal();
          getApp().showToast('🗑️ 已删除该文字标注');
        });
      }
    };

    renderModalBody();
  }

  // ==================== POINTER & TOOLBAR EVENTS ====================
  function eraseAtClientPoint(clientX, clientY) {
    const ms = getMapState();
    if (!ms || !ms.showAnnotations) return;
    const lk = ms.activeLayer;
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return;

    const strokeHit = el.closest('.map-stroke-hit');
    if (strokeHit && strokeHit.dataset.strokeId) {
      const sid = strokeHit.dataset.strokeId;
      const exists = ms.layers[lk].strokes.some((s) => s.id === sid);
      if (exists) {
        if (!erasedInSwipe) {
          pushLayerUndo(lk);
          erasedInSwipe = true;
        }
        ms.layers[lk].strokes = ms.layers[lk].strokes.filter((s) => s.id !== sid);
        getApp().saveState();
        refreshMapOverlays();
        refreshToolbarUI();
      }
      return;
    }

    const pinEl = el.closest('.map-custom-pin');
    if (pinEl && pinEl.dataset.pinId) {
      const pid = pinEl.dataset.pinId;
      if (!erasedInSwipe) {
        pushLayerUndo(lk);
        erasedInSwipe = true;
      }
      ms.layers[lk].pins = ms.layers[lk].pins.filter((p) => p.id !== pid);
      getApp().saveState();
      refreshMapOverlays();
      refreshToolbarUI();
      getApp().showToast('🧹 已擦除地图标注');
    }
  }

  function bindMapEvents(container) {
    // Toolbar & HUD Button Clicks
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-map-act]');
      if (!btn) return;
      const ms = getMapState();
      if (!ms) return;
      const act = btn.dataset.mapAct;
      const lk = ms.activeLayer;

      switch (act) {
        case 'switch-layer':
          switchMapLayerWithTransition(btn.dataset.layer);
          break;

        case 'set-mode':
          ms.toolMode = btn.dataset.mode;
          getApp().saveState();
          refreshToolbarUI();
          break;

        case 'set-ink':
          ms.inkColor = btn.dataset.color;
          getApp().saveState();
          refreshToolbarUI();
          break;

        case 'set-width':
          ms.strokeWidth = Number(btn.dataset.width);
          getApp().saveState();
          refreshToolbarUI();
          break;

        case 'toggle-dashed':
          ms.dashedLine = !ms.dashedLine;
          getApp().saveState();
          refreshToolbarUI();
          break;

        case 'set-pin-icon':
          ms.pinIcon = btn.dataset.icon;
          getApp().saveState();
          refreshToolbarUI();
          break;

        case 'undo':
          performUndo();
          break;

        case 'redo':
          performRedo();
          break;

        case 'toggle-annotations':
          ms.showAnnotations = !ms.showAnnotations;
          getApp().saveState();
          refreshMapOverlays();
          refreshToolbarUI();
          break;

        case 'toggle-hex':
          ms.showHexGrid = !ms.showHexGrid;
          getApp().saveState();
          refreshMapOverlays();
          refreshToolbarUI();
          break;

        case 'confirm-clear': {
          const layerTitle = lk === 'local' ? '黑水河流域剧情地图' : '埃尔多利亚大陆全图';
          const count = (ms.layers[lk].strokes || []).length + (ms.layers[lk].pins || []).length;
          if (count === 0) {
            getApp().showToast('当前地图暂无手绘涂鸦或自定义旗标');
            return;
          }
          getApp().openModal(`
            <h3 id="modal-title" style="margin:0;font-size:1rem;color:var(--dragon-red);">🗑️ 清空当前地图涂鸦？</h3>
            <div style="font-size:0.82rem;color:var(--text-secondary);">
              即将清空【${layerTitle}】上的全部手绘路线与自定义旗标（共 ${count} 项，不影响另一层级地图与地标备注，清空后也可点“撤销”恢复）。
            </div>
            <div class="save-actions-row">
              <button type="button" class="btn-util" data-action="close-modal">取消</button>
              <button type="button" class="btn-reset-danger" id="btn-confirm-clear-map">确认清空</button>
            </div>
          `);
          const confirmBtn = document.getElementById('btn-confirm-clear-map');
          if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
              pushLayerUndo(lk);
              ms.layers[lk].strokes = [];
              ms.layers[lk].pins = [];
              getApp().saveState();
              refreshMapOverlays();
              refreshToolbarUI();
              getApp().closeModal();
              getApp().showToast(`已清空【${layerTitle}】涂鸦标注（可点撤销恢复）`);
            });
          }
          break;
        }

        case 'token-home': {
          const home = ms.layers[lk].home;
          ms.layers[lk].token = { x: home.x, y: home.y };
          getApp().saveState();
          refreshMapOverlays();
          // Also center camera smoothly on home
          const cam = cameras[lk];
          const vw = MAP_W / cam.scale;
          const vh = MAP_H / cam.scale;
          cam.vx = clamp(home.x - vw / 2, 0, MAP_W - vw);
          cam.vy = clamp(home.y - vh / 2, 0, MAP_H - vh);
          applyCameraViewBox();
          getApp().showToast(lk === 'local' ? '🏠 莫尔维克斯已飞回旧采石坑 4 阶龙巢！' : '🏠 莫尔维克斯已定位至黑水河流域！');
          break;
        }

        case 'token-center': {
          const tok = ms.layers[lk].token;
          const cam = cameras[lk];
          if (cam.scale < 1.35) cam.scale = 1.6;
          const vw = MAP_W / cam.scale;
          const vh = MAP_H / cam.scale;
          cam.vx = clamp(tok.x - vw / 2, 0, MAP_W - vw);
          cam.vy = clamp(tok.y - vh / 2, 0, MAP_H - vh);
          applyCameraViewBox();
          getApp().showToast('🎯 已居中锁定莫尔维克斯当前位置');
          break;
        }

        case 'zoom': {
          const cam = cameras[lk];
          const dir = btn.dataset.dir;
          if (dir === 'reset') {
            cam.scale = 1;
            cam.vx = 0;
            cam.vy = 0;
            applyCameraViewBox();
          } else {
            const centerLogicalX = cam.vx + MAP_W / cam.scale / 2;
            const centerLogicalY = cam.vy + MAP_H / cam.scale / 2;
            const factor = dir === 'in' ? 1.32 : 1 / 1.32;
            zoomAtLogicalPoint(cam.scale * factor, centerLogicalX, centerLogicalY);
          }
          break;
        }
      }
    });

    // Pointer Events on Interactive Parchment Viewport
    const viewport = container.querySelector('#parchment-viewport');
    if (!viewport) return;

    // Wheel zoom for desktop mouse convenience
    viewport.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const ms = getMapState();
        if (!ms) return;
        const pt = clientToSvgPoint(e.clientX, e.clientY);
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        zoomAtLogicalPoint(cameras[ms.activeLayer].scale * factor, pt.x, pt.y);
      },
      { passive: false }
    );

    viewport.addEventListener('pointerdown', (e) => {
      // Ignore HUD button clicks inside viewport
      if (e.target.closest('button')) return;
      const ms = getMapState();
      const svg = document.getElementById('parchment-svg');
      if (!ms || !svg) return;

      e.preventDefault();
      try {
        viewport.setPointerCapture(e.pointerId);
      } catch (_) {}

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const lk = ms.activeLayer;

      // Multi-touch Pinch-to-Zoom takes priority whenever 2 fingers are down
      if (activePointers.size === 2) {
        // Cancel any partial single-finger draw stroke if user put second finger down to pinch
        const liveG = svg.querySelector('#layer-live-stroke');
        if (liveG) liveG.innerHTML = '';
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midClientX = (pts[0].x + pts[1].x) / 2;
        const midClientY = (pts[0].y + pts[1].y) / 2;
        const focal = clientToSvgPoint(midClientX, midClientY);
        gesture = {
          type: 'pinch',
          startDist: dist,
          startScale: cameras[lk].scale,
          focal
        };
        return;
      }

      const startSvgPt = clientToSvgPoint(e.clientX, e.clientY);

      // Mode 1: PAN / TOKEN DRAG / LANDMARK TAP
      if (ms.toolMode === 'pan') {
        const tokenGroup = e.target.closest('#morvex-token');
        if (tokenGroup) {
          const tok = ms.layers[lk].token;
          tokenGroup.classList.add('dragging');
          gesture = {
            type: 'token',
            pointerId: e.pointerId,
            offsetX: tok.x - startSvgPt.x,
            offsetY: tok.y - startSvgPt.y
          };
          return;
        }

        const pinGroup = e.target.closest('.map-custom-pin');
        if (pinGroup && pinGroup.dataset.pinId) {
          const pinObj = ms.layers[lk].pins.find((p) => p.id === pinGroup.dataset.pinId);
          if (pinObj) {
            gesture = {
              type: 'pin-drag',
              pointerId: e.pointerId,
              pinId: pinObj.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: pinObj.x,
              origY: pinObj.y,
              moved: false,
              undoPushed: false
            };
            return;
          }
        }

        const lmEl = e.target.closest('.map-landmark-group');
        gesture = {
          type: 'pan',
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startVx: cameras[lk].vx,
          startVy: cameras[lk].vy,
          moved: false,
          tappedLandmarkId: lmEl ? lmEl.dataset.landmarkId : null
        };
        return;
      }

      // Mode 2: FREEHAND INK BRUSH
      if (ms.toolMode === 'draw') {
        ms.showAnnotations = true;
        gesture = {
          type: 'draw',
          pointerId: e.pointerId,
          points: [startSvgPt]
        };
        const liveG = svg.querySelector('#layer-live-stroke');
        if (liveG) {
          liveG.innerHTML = `<path id="active-drawing-path" d="M ${startSvgPt.x} ${startSvgPt.y}" fill="none" stroke="${ms.inkColor}" stroke-width="${ms.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" ${ms.dashedLine ? 'stroke-dasharray="14 9"' : ''}/>`;
        }
        return;
      }

      // Mode 3: TEXT / FLAG PIN ANNOTATION
      if (ms.toolMode === 'pin') {
        const pinGroup = e.target.closest('.map-custom-pin');
        if (pinGroup && pinGroup.dataset.pinId) {
          const pinObj = ms.layers[lk].pins.find((p) => p.id === pinGroup.dataset.pinId);
          if (pinObj) {
            gesture = {
              type: 'pin-drag',
              pointerId: e.pointerId,
              pinId: pinObj.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: pinObj.x,
              origY: pinObj.y,
              moved: false,
              undoPushed: false
            };
            return;
          }
        }
        gesture = {
          type: 'pin-place',
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          svgPt: startSvgPt
        };
        return;
      }

      // Mode 4: ERASER
      if (ms.toolMode === 'erase') {
        erasedInSwipe = false;
        gesture = { type: 'erase', pointerId: e.pointerId };
        eraseAtClientPoint(e.clientX, e.clientY);
      }
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const ms = getMapState();
      const svg = document.getElementById('parchment-svg');
      if (!ms || !svg || !gesture) return;
      const lk = ms.activeLayer;

      if (gesture.type === 'pinch' && activePointers.size >= 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const newScale = gesture.startScale * (dist / gesture.startDist);
        zoomAtLogicalPoint(newScale, gesture.focal.x, gesture.focal.y);
        return;
      }

      if (gesture.type === 'token' && e.pointerId === gesture.pointerId) {
        const pt = clientToSvgPoint(e.clientX, e.clientY);
        const nx = clamp(Math.round(pt.x + gesture.offsetX), 42, MAP_W - 42);
        const ny = clamp(Math.round(pt.y + gesture.offsetY), 48, MAP_H - 48);
        ms.layers[lk].token.x = nx;
        ms.layers[lk].token.y = ny;
        const tokenEl = svg.querySelector('#morvex-token');
        if (tokenEl) {
          tokenEl.setAttribute('transform', `translate(${nx}, ${ny}) scale(1.12)`);
        }
        return;
      }

      if (gesture.type === 'pin-drag' && e.pointerId === gesture.pointerId) {
        const movePx = Math.hypot(e.clientX - gesture.startClientX, e.clientY - gesture.startClientY);
        if (movePx > 8) {
          gesture.moved = true;
          if (!gesture.undoPushed) {
            pushLayerUndo(lk);
            gesture.undoPushed = true;
          }
          const pt = clientToSvgPoint(e.clientX, e.clientY);
          const pinObj = ms.layers[lk].pins.find((p) => p.id === gesture.pinId);
          if (pinObj) {
            pinObj.x = clamp(Math.round(pt.x), 40, MAP_W - 40);
            pinObj.y = clamp(Math.round(pt.y), 48, MAP_H - 40);
            const pinDom = svg.querySelector(`#map-pin-${pinObj.id}`);
            if (pinDom) pinDom.setAttribute('transform', `translate(${pinObj.x}, ${pinObj.y})`);
          }
        }
        return;
      }

      if (gesture.type === 'pan' && e.pointerId === gesture.pointerId) {
        const dxPx = e.clientX - gesture.startClientX;
        const dyPx = e.clientY - gesture.startClientY;
        if (Math.hypot(dxPx, dyPx) > 7) {
          gesture.moved = true;
        }
        if (gesture.moved) {
          const rect = viewport.getBoundingClientRect();
          const cam = cameras[lk];
          const unitsPerPxX = MAP_W / cam.scale / (rect.width || 1);
          const unitsPerPxY = MAP_H / cam.scale / (rect.height || 1);
          cam.vx = gesture.startVx - dxPx * unitsPerPxX;
          cam.vy = gesture.startVy - dyPx * unitsPerPxY;
          applyCameraViewBox();
        }
        return;
      }

      if (gesture.type === 'draw' && e.pointerId === gesture.pointerId) {
        const pt = clientToSvgPoint(e.clientX, e.clientY);
        const pts = gesture.points;
        const prev = pts[pts.length - 1];
        if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 2.8) {
          pts.push(pt);
          const livePath = svg.querySelector('#active-drawing-path');
          if (livePath) {
            livePath.setAttribute('d', pointsToSmoothSvgPath(pts));
          }
        }
        return;
      }

      if (gesture.type === 'erase' && e.pointerId === gesture.pointerId) {
        eraseAtClientPoint(e.clientX, e.clientY);
      }
    });

    const finishPointer = (e) => {
      activePointers.delete(e.pointerId);
      const ms = getMapState();
      const svg = document.getElementById('parchment-svg');
      if (!ms || !gesture) return;
      const lk = ms.activeLayer;

      if (gesture.type === 'token' && e.pointerId === gesture.pointerId) {
        const tokenEl = svg && svg.querySelector('#morvex-token');
        if (tokenEl) {
          tokenEl.classList.remove('dragging');
          const tok = ms.layers[lk].token;
          tokenEl.setAttribute('transform', `translate(${tok.x}, ${tok.y})`);
        }
        getApp().saveState();
        gesture = null;
        return;
      }

      if (gesture.type === 'pin-drag' && e.pointerId === gesture.pointerId) {
        if (gesture.moved) {
          getApp().saveState();
          refreshToolbarUI();
        } else {
          openPinEditorModal({ pinId: gesture.pinId });
        }
        gesture = null;
        return;
      }

      if (gesture.type === 'pan' && e.pointerId === gesture.pointerId) {
        if (!gesture.moved && gesture.tappedLandmarkId) {
          const list = window.STRATEGIC_MAP_LANDMARKS[lk] || [];
          const lm = list.find((item) => item.id === gesture.tappedLandmarkId);
          if (lm && lm.isPortal) {
            switchMapLayerWithTransition('local');
          } else if (lm) {
            openLandmarkScrollModal(lm.id);
          }
        }
        gesture = null;
        return;
      }

      if (gesture.type === 'draw' && e.pointerId === gesture.pointerId) {
        const liveG = svg && svg.querySelector('#layer-live-stroke');
        if (liveG) liveG.innerHTML = '';
        if (gesture.points.length >= 1) {
          pushLayerUndo(lk);
          ms.layers[lk].strokes.push({
            id: 'st-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            d: pointsToSmoothSvgPath(gesture.points),
            color: ms.inkColor,
            width: ms.strokeWidth,
            dashed: Boolean(ms.dashedLine)
          });
          getApp().saveState();
          refreshMapOverlays();
          refreshToolbarUI();
        }
        gesture = null;
        return;
      }

      if (gesture.type === 'pin-place' && e.pointerId === gesture.pointerId) {
        const dist = Math.hypot(e.clientX - gesture.startClientX, e.clientY - gesture.startClientY);
        if (dist <= 10) {
          openPinEditorModal({ x: gesture.svgPt.x, y: gesture.svgPt.y });
        }
        gesture = null;
        return;
      }

      if (activePointers.size === 0) {
        gesture = null;
      }
    };

    viewport.addEventListener('pointerup', finishPointer);
    viewport.addEventListener('pointercancel', finishPointer);
  }

  window.MorvexMap = {
    render,
    rebuildActiveMapSvg
  };
})();
