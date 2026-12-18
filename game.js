(() => {
  'use strict';

  const CHARGE_DURATION = 900;
  const MIN_DISTANCE = 25;
  const MAX_DISTANCE = 262;
  const RECOVERY_DELAY = 850;
  const RECOVERY_FADE = 220;
  const FEEDBACK_DURATION = 930;
  const RADIUS_X = 44;
  const RADIUS_Y = 22;
  const CENTER_RADIUS = 0.43;
  const TAU = Math.PI * 2;
  const palettes = {
    lotus: {
      water: ['#e0f0cf', '#a8d1b0', '#78b3a5'], sun: '#fff9d2',
      leaf: ['#b4d88c', '#80b978', '#589b6b'], edge: ['#397a5a', '#60986b', '#286f5b'],
      distant: '#539667', label: '#28523f', outline: '#cadea9',
    },
    ocean: {
      water: ['#cef9ff', '#89d7eb', '#4997c8'], sun: '#f4fffa',
      leaf: ['#bcf9cb', '#54d7b3', '#24a498'], edge: ['#147685', '#3d9897', '#156374'],
      distant: '#207999', label: '#154e70', outline: '#b5f8ff',
    },
    sunset: {
      water: ['#ffd99d', '#f9aca0', '#ba729e'], sun: '#fff5ba',
      leaf: ['#ffe8a1', '#f4a366', '#d46463'], edge: ['#993f54', '#c7655b', '#873c5f'],
      distant: '#a14770', label: '#722e4c', outline: '#ffe1be',
    },
    night: {
      water: ['#514e93', '#282f65', '#0c1d40'], sun: '#9cb9ff',
      leaf: ['#adf6ff', '#7487ee', '#5553b8'], edge: ['#35378a', '#5960cf', '#222a68'],
      distant: '#7d77ec', label: '#201d50', outline: '#b3c6ff',
    },
  };
  const PAD_SIZE_BANDS = [
    [0.91, 1], [0.83, 0.90], [0.75, 0.82],
    [0.68, 0.74], [0.61, 0.67], [0.54, 0.60],
  ];
  const BRANCH_LAYOUTS = [
    { left: [-80, -59], forward: [0, -193], right: [125, -88] },
    { left: [-170, -95], forward: [0, -119], right: [120, -89] },
    { left: [-116, -88], forward: [0, -188], right: [81, -58] },
    { left: [-168, -107], forward: [0, -126], right: [118, -87] },
    { left: [-81, -63], forward: [0, -197], right: [132, -89] },
    { left: [-139, -91], forward: [0, -136], right: [169, -108] },
  ];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  const smooth = t => t * t * (3 - 2 * t);
  const jumpPoints = streak => Math.max(1, Math.min(5, streak));
  const ENDLESS_EDGE = 1.08;

  // Only older local saves need the all-hits conversion.
  function endlessPoints(hits) {
    const n = Math.min(5, hits);
    return n * (n + 1) / 2 + (hits - n) * n;
  }

  function landingQuality(radius, endless) {
    if (radius <= CENTER_RADIUS) return 'center';
    return radius <= (endless ? ENDLESS_EDGE : 1) ? 'edge' : 'miss';
  }

  function wrapOptionText(ctx, value, maxWidth) {
    const rows = [];
    const caption = String(value ?? '').trim().replace(/\s+/g, ' ');
    let row = '';
    for (const character of caption) {
      if (row && ctx.measureText(row + character).width > maxWidth) {
        rows.push(row.trimEnd());
        row = character.trimStart();
      } else {
        row += character;
      }
    }
    if (row) rows.push(row.trimEnd());
    if (rows.length === 2) {
      // Balance short Chinese options, keeping Latin words and punctuation intact.
      const text = Array.from(caption);
      let best = Infinity;
      for (let i = 1; i < text.length; i++) {
        const first = text.slice(0, i).join('').trim();
        const last = text.slice(i).join('').trim();
        if (/^[，。！？、…]/.test(last) || (/\w/.test(text[i - 1]) && /\w/.test(text[i]))) continue;
        const a = ctx.measureText(first).width;
        const b = ctx.measureText(last).width;
        if (Math.max(a, b) > maxWidth) continue;
        // Prefer a natural pause when the rows differ by at most two glyphs.
        const cost = Math.abs(a - b) + (a < b ? 1 : 0) - (/[，。！？、]$/.test(first) ? 30 : 0);
        if (cost >= best) continue;
        best = cost;
        rows[0] = first;
        rows[1] = last;
      }
    }
    if (rows.length <= 5) return rows;
    const visible = rows.slice(0, 5);
    const last = Array.from(visible[4]);
    while (last.length && ctx.measureText(last.join('') + '…').width > maxWidth) last.pop();
    visible[4] = last.join('') + '…';
    return visible;
  }

  function overlapArea(rect, obstacle) {
    const width = Math.min(rect.x + rect.width, obstacle.x + obstacle.width) - Math.max(rect.x, obstacle.x);
    const height = Math.min(rect.y + rect.height, obstacle.y + obstacle.height) - Math.max(rect.y, obstacle.y);
    return Math.max(0, width + 4) * Math.max(0, height + 4);
  }

  function prng(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const random = prng(1276);
  const waterMarks = Array.from({ length: 88 }, () => ({
    x: random(), y: random(), size: 5 + random() * 31,
    glow: random(), phase: random() * TAU,
  }));
  const pondLeaves = [
    [0.07, 0.23, 0.71, -0.2], [0.14, 0.37, 0.27, 0.7],
    [0.09, 0.84, 0.58, -0.7], [0.17, 0.93, 0.26, 1],
    [0.78, 0.17, 0.23, 0.4], [0.91, 0.25, 0.68, -0.9],
    [0.82, 0.73, 0.33, 0.9], [0.94, 0.84, 0.8, 0.2],
    [0.86, 0.92, 0.45, -0.6], [0.33, 0.14, 0.24, 1.1],
  ];

  function ellipse(ctx, x, y, rx, ry, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function leafOutline(ctx, x, y, rx, ry, angle) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, angle + 0.25, angle + TAU - 0.25);
    ctx.lineTo(x - rx * 0.12, y + ry * 0.05);
    ctx.closePath();
  }

  function paintLeaf(ctx, x, y, rx, ry, angle, top, rim) {
    leafOutline(ctx, x, y, rx, ry, angle);
    ctx.fillStyle = top;
    ctx.fill();
    ctx.lineWidth = 0.65;
    ctx.strokeStyle = rim;
    ctx.stroke();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(244, 252, 183, .29)';
    ctx.lineWidth = 0.73;
    for (const spread of [-2.32, -1.58, -0.84, 0.8, 1.55, 2.25, Math.PI]) {
      const ray = angle + spread;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.11, y + ry * 0.04);
      ctx.quadraticCurveTo(
        x + Math.cos(ray - 0.16) * rx * 0.52, y + Math.sin(ray - 0.16) * ry * 0.43,
        x + Math.cos(ray) * rx * 0.93, y + Math.sin(ray) * ry * 0.93,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBlossom(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ellipse(ctx, 0, 4, 12, 5, 'rgba(40, 103, 86, .15)');
    for (const [offsetX, offsetY, turn, color] of [
      [-6, 0, -1.06, '#f6c5ac'], [6, 0, 1.06, '#f6c5ac'],
      [-4, -3, -0.48, '#ffe0c4'], [4, -3, 0.48, '#ffe0c4'],
      [0, -5, 0, '#fff0cf'],
    ]) {
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.rotate(turn);
      ellipse(ctx, 0, 0, 3.7, 7, color);
      ctx.restore();
    }
    ellipse(ctx, 0, 2, 4, 2.5, '#f0bf6e');
    ctx.restore();
  }

  function pondDecor(palette) {
    // Small prerendered stamps let the distant leaves drift without tracing
    // every vein for each screen refresh.
    return pondLeaves.map(([, , , angle], index) => {
      const stamp = document.createElement('canvas');
      stamp.width = 264;
      stamp.height = 156;
      const ctx = stamp.getContext('2d');
      ctx.scale(3, 3);
      ctx.translate(44, 26);
      ellipse(ctx, 0, 3, 42, 20, null, '#ebfcde6c');
      ellipse(ctx, 1, 3, 30, 14, palette.label + '21');
      paintLeaf(ctx, 0, 0, 35, 17, angle, palette.distant + '6e', palette.outline + '7a');
      if (index % 4 === 0) drawBlossom(ctx, -8, 0, .78);
      return stamp;
    });
  }

  // The outline and illustration vary, but all leaves use the same landing
  // ellipse. The dimensions of the landing zone never depend on the artwork.
  const PAD_TYPES = [
    { id: 'dew',       lobes: 0,  wave: 0,    cut: .29, angle: .24,  rim: '#cbfff4', tint: '#4ad4ac', burst: '#abf8ff' },
    { id: 'lotus',     lobes: 8,  wave: .09,  cut: .17, angle: .91,  rim: '#ffead3', tint: '#c7e875', burst: '#ff9fc3' },
    { id: 'butterfly', lobes: 5,  wave: .08,  cut: .28, angle: -.48, rim: '#d6edff', tint: '#60c7d6', burst: '#acb8ff' },
    { id: 'royal',     lobes: 0,  wave: 0,    cut: 0,   angle: 0,    rim: '#ffe1ac', tint: '#c6d54e', burst: '#ffd877' },
    { id: 'maple',     lobes: 12, wave: .105, cut: .22, angle: 1.17, rim: '#ffe197', tint: '#ffac55', burst: '#ff8756' },
    { id: 'stars',     lobes: 6,  wave: .08,  cut: .16, angle: .28,  rim: '#bafaff', tint: '#7183df', burst: '#fffaa2' },
    { id: 'crane',     lobes: 3,  wave: .055, cut: .31, angle: .77,  rim: '#ecfff0', tint: '#85d5bf', burst: '#fffcf2' },
    { id: 'ladybug',   lobes: 9,  wave: .085, cut: .15, angle: -.08, rim: '#efffc6', tint: '#a6e24f', burst: '#def87b' },
  ];

  function makeOrnament(bag, excluded = []) {
    // One independent random seed per leaf, even if we animate it every frame.
    const next = prng(Math.floor(Math.random() * 4294967296));
    let choices = bag.filter(style => !excluded.includes(style));
    if (!choices.length) {
      bag.splice(0, bag.length, ...PAD_TYPES);
      choices = bag.filter(style => !excluded.includes(style));
    }
    const style = choices[Math.floor(next() * choices.length)];
    bag.splice(bag.indexOf(style), 1);
    return { style, mirror: next() < 0.5 ? -1 : 1, phase: next() * TAU };
  }

  function polygon(ctx, points, color, stroke, width = 1) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function glint(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, -1.25);
    ctx.quadraticCurveTo(.13, -.13, 1, 0);
    ctx.quadraticCurveTo(.13, .13, 0, 1.25);
    ctx.quadraticCurveTo(-.13, .13, -1, 0);
    ctx.quadraticCurveTo(-.13, -.13, 0, -1.25);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function padOutline(ctx, style) {
    const { lobes, wave, cut, angle } = style;
    ctx.beginPath();
    if (!lobes) {
      ctx.ellipse(0, 0, RADIUS_X, RADIUS_Y, 0, angle + cut, angle + TAU - cut);
    } else {
      const count = lobes * 12;
      for (let i = 0; i <= count; i++) {
        const theta = angle + cut + (TAU - 2 * cut) * i / count;
        const r = 1 - wave * (.42 + .58 * Math.cos(lobes * theta + .4));
        const x = Math.cos(theta) * r * RADIUS_X;
        const y = Math.sin(theta) * r * RADIUS_Y;
        if (!i) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    if (cut) {
      ctx.quadraticCurveTo(Math.cos(angle - cut) * 27, Math.sin(angle - cut) * 12,
        Math.cos(angle) * 10, Math.sin(angle) * 5);
    }
    ctx.closePath();
  }

  function paintPadBase(ctx, style, palette, selected) {
    const royal = style.id === 'royal';
    const rim = selected ? '#fff2ae' : style.rim;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // A narrow bevel and a dark lower lip separate the platform from reflections.
    ctx.save();
    ctx.translate(0, royal ? 7 : 5.5);
    padOutline(ctx, style);
    const edge = ctx.createLinearGradient(-43, 0, 43, 0);
    edge.addColorStop(0, palette.edge[0]);
    edge.addColorStop(.32, palette.edge[1]);
    edge.addColorStop(1, palette.edge[2]);
    ctx.fillStyle = edge;
    ctx.fill();
    ctx.strokeStyle = palette.label + '9c';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    padOutline(ctx, style);
    const surface = ctx.createLinearGradient(-24, -19, 21, 24);
    surface.addColorStop(0, selected ? '#fff7b3' : palette.leaf[0]);
    surface.addColorStop(.54, selected ? '#f7cf65' : palette.leaf[1]);
    surface.addColorStop(1, selected ? '#d7893c' : palette.leaf[2]);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = style.tint + (selected ? '1a' : style.id === 'stars' ? '92' : '55');
    ctx.fillRect(-46, -24, 92, 48);

    const sun = ctx.createRadialGradient(-22, -14, 0, -22, -14, 48);
    sun.addColorStop(0, '#ffffdb5c');
    sun.addColorStop(1, '#ffffff00');
    ctx.fillStyle = sun;
    ctx.fillRect(-46, -24, 92, 48);

    const rays = royal ? 18 : style.lobes >= 6 ? style.lobes : 9;
    for (let i = 0; i < rays; i++) {
      const a = (i + .5) * TAU / rays;
      const x = Math.cos(a) * RADIUS_X;
      const y = Math.sin(a) * RADIUS_Y;
      const cx = Math.cos(a + .16) * 26;
      const cy = Math.sin(a + .16) * 12;
      ctx.beginPath();
      ctx.moveTo(-1, 0);
      ctx.quadraticCurveTo(cx, cy, x, y);
      if (!royal) {
        ctx.moveTo(cx * .52 + x * .19, cy * .52 + y * .19);
        ctx.quadraticCurveTo(x * .74, y * .74, Math.cos(a - .2) * 39, Math.sin(a - .2) * 19);
      }
      ctx.strokeStyle = selected ? '#a66c283e' : palette.label + '3a';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1, -.7);
      ctx.quadraticCurveTo(cx, cy - .7, x, y - .7);
      ctx.strokeStyle = '#fffed775';
      ctx.lineWidth = .72;
      ctx.stroke();
    }
    if (royal) {
      // The raised, red-edged rim of a giant water lily.
      ellipse(ctx, 0, 0, 42, 20, null, '#a94e49', 4);
      ellipse(ctx, 0, -1, 41.4, 19.2, null, '#ffa275', 2.6);
      ellipse(ctx, 0, -1.6, 40.6, 19, null, '#ffecbb', 1.1);
      ellipse(ctx, 0, 0, 33, 15, null, '#645e352e', 1.1);
    } else {
      padOutline(ctx, style);
      ctx.strokeStyle = palette.label + '31';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = 2 * i / 7 + .05;
        ellipse(ctx, Math.cos(a) * 37, Math.sin(a) * 17, 1.4, .7, '#ffffdd8f');
      }
    }
    ctx.restore();
    padOutline(ctx, style);
    ctx.strokeStyle = rim;
    ctx.lineWidth = selected ? 1.75 : 1.1;
    ctx.stroke();
    ellipse(ctx, -1, -.3, 3.4, 1.8, '#ffffca87');
  }

  function drawDew(ctx, x, y, radius) {
    ellipse(ctx, x + 1, y + 2, radius * 1.1, radius * .7, '#0c535a5c');
    const water = ctx.createRadialGradient(x - radius * .32, y - radius * .45, .2, x, y, radius);
    water.addColorStop(0, '#ffffff');
    water.addColorStop(.32, '#abf6ff');
    water.addColorStop(.76, '#55bfc6');
    water.addColorStop(1, '#18758d');
    ellipse(ctx, x, y, radius, radius * .85, water, '#efffff', .85);
    ellipse(ctx, x - radius * .32, y - radius * .35, radius * .25, radius * .17, '#fff');
    ellipse(ctx, x + radius * .34, y + radius * .38, radius * .3, radius * .13, '#dcffffbf');
  }

  function drawLotus(ctx, pink) {
    for (let row = 0; row < 2; row++) {
      for (const side of [0, -1, 1, -2, 2]) {
        ctx.save();
        ctx.translate(side * 1.6, 2 + row * 1.8);
        ctx.rotate(side * (row ? .69 : .54));
        ctx.scale(row ? .88 : 1, row ? .72 : 1);
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.bezierCurveTo(-7, -3, -5, -10, 0, -17);
        ctx.bezierCurveTo(5, -10, 7, -3, 0, 1);
        const petal = ctx.createLinearGradient(0, -17, 0, 0);
        petal.addColorStop(0, pink ? '#ff9bb0' : '#fff8b4');
        petal.addColorStop(.54, pink ? '#fff4e9' : '#fffef5');
        petal.addColorStop(1, pink ? '#f57696' : '#ffbe36');
        ctx.fillStyle = petal;
        ctx.fill();
        ctx.lineWidth = .85;
        ctx.strokeStyle = pink ? '#c74672' : '#c8872f';
        ctx.stroke();
        ctx.restore();
      }
    }
    ellipse(ctx, 0, 1.2, 5, 2.7, '#ffd351', '#c37934', .8);
    ellipse(ctx, -1, .2, 2.6, .9, '#fff3b2');
  }

  function maple(ctx, size, color) {
    ctx.save();
    ctx.scale(size, size);
    polygon(ctx, [-1, 6, -11, 6, -8, 3, -15, -5, -9, -4, -8, -8, -4, -5, -5, -12, -2, -10,
      0, -17, 3, -9, 7, -12, 5, -4, 11, -9, 10, -4, 16, -6, 10, 2, 13, 4, 1, 7], color, '#ab4830', .8);
    ctx.strokeStyle = '#ffe096';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 9);
    ctx.moveTo(-8, -3);
    ctx.lineTo(0, 4);
    ctx.lineTo(9, -3);
    ctx.stroke();
    ctx.restore();
  }

  function drawButterfly(ctx, flap) {
    ctx.save();
    ctx.rotate(.24);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * (.7 + flap * .3), 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(4, -9, 18, -15, 15, -7);
      ctx.bezierCurveTo(14, -2, 12, 1, 8, 1);
      ctx.bezierCurveTo(12, 6, 5, 12, 0, 3);
      ctx.closePath();
      ctx.fillStyle = '#6254c1';
      ctx.strokeStyle = '#302d70';
      ctx.lineWidth = 1.6;
      ctx.fill();
      ctx.stroke();
      polygon(ctx, [2, -.5, 6, -6, 12.5, -9, 9, -2.5], '#87edff');
      ellipse(ctx, 6, 3, 2.4, 2, '#ffbee4');
      ellipse(ctx, 13, -5, 1, 1, '#fffade');
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.quadraticCurveTo(1, -8, 4, -9);
      ctx.lineWidth = .9;
      ctx.stroke();
      ctx.restore();
    }
    ellipse(ctx, 0, 0, 1.45, 6.4, '#272351');
    ctx.restore();
  }

  function drawIllustration(ctx, id) {
    ctx.save();
    ctx.translate(-23, -10);
    ellipse(ctx, 1, 4, 14, 5, '#12384640');
    switch (id) {
      case 'dew':
        drawDew(ctx, 0, -3, 8.3);
        drawDew(ctx, 11, 3, 4);
        drawDew(ctx, -9, 5, 2.5);
        break;
      case 'lotus':
        drawLotus(ctx, true);
        ellipse(ctx, 15, 5, 3.2, 1.5, '#ffb5c7', '#f38798', .6);
        break;
      case 'royal':
        ctx.translate(1, 1);
        ctx.scale(.83, .83);
        drawLotus(ctx, false);
        break;
      case 'maple':
        ctx.rotate(-.41);
        maple(ctx, .89, '#f97039');
        break;
      case 'crane':
        // Folded wings, long neck and a tiny vermilion beak.
        polygon(ctx, [-14, -13, 1, -3, 4, 4, -6, 2], '#a1cce1', '#426b81', .75);
        polygon(ctx, [-17, -4, 0, 0, 7, -3, 1, 6, -6, 4], '#fff9eb', '#426b81', .8);
        polygon(ctx, [-6, 4, 10, -15, 6, -1, 1, 6], '#fffef7', '#426b81', .8);
        polygon(ctx, [1, 6, 12, -5, 13, -10, 7, -5], '#cae5f3', '#426b81', .8);
        polygon(ctx, [12, -10, 18, -6, 11, -7], '#ee6445');
        break;
      case 'ladybug':
        ctx.rotate(.32);
        ellipse(ctx, -7, 0, 5.1, 5.3, '#252740');
        ellipse(ctx, 1.5, 0, 9.2, 7.7, '#ff513c', '#692839', 1.25);
        for (const y of [-3.3, 3.3]) {
          ellipse(ctx, -1, y, 1.8, 1.6, '#342437');
          ellipse(ctx, 5.1, y * .87, 1.55, 1.45, '#342437');
        }
        ellipse(ctx, 1, 0, 9, .6, '#762336');
        ellipse(ctx, -9, -2, 1, 1, '#fff');
        ellipse(ctx, 1, -5.65, 3.6, 1, '#ffa597');
        break;
      case 'stars':
        ellipse(ctx, -2, -3, 10, 10, '#725abb4f');
        polygon(ctx, [0, -13, 3.4, -6.1, 11, -5.3, 5.7, .5, 7, 7.8, .2, 4, -6.8, 7.4, -5.4, .6,
          -11.3, -5.3, -3.4, -6], '#ffe98a', '#b37934', .85);
        polygon(ctx, [0, -12, 0, -2, -10, -5, -3.3, -5.8], '#fffbd0');
        glint(ctx, 13, -6, 3.6, '#fff8c4');
        break;
    }
    ctx.restore();
  }

  // Cache the detailed artwork once per leaf and tint. Only moving details
  // need new paths on subsequent frames. Old leaves are released on landing.
  function padSprite(ornament, palette, selected, resolution) {
    if (ornament.palette !== palette || ornament.resolution !== resolution) {
      ornament.palette = palette;
      ornament.resolution = resolution;
      ornament.sprites = {};
    }
    const key = selected ? 'gold' : 'plain';
    if (!ornament.sprites[key]) {
      const sprite = document.createElement('canvas');
      sprite.width = 96 * resolution;
      sprite.height = 68 * resolution;
      const paint = sprite.getContext('2d');
      paint.scale(resolution, resolution);
      paint.translate(48, 34);
      paintPadBase(paint, ornament.style, palette, selected);
      drawIllustration(paint, ornament.style.id);
      ornament.sprites[key] = sprite;
    }
    return ornament.sprites[key];
  }

  function animateOrnament(ctx, ornament, time) {
    const t = time / 1000 + ornament.phase;
    const id = ornament.style.id;
    if (id === 'butterfly') {
      ctx.save();
      ctx.translate(-23, -13 + 1.6 * Math.sin(t * 2.4));
      drawButterfly(ctx, (Math.cos(t * 7.5) + 1) / 2);
      ctx.restore();
    } else if (id === 'stars') {
      for (let i = 0; i < 3; i++) {
        const x = 19 + 12 * Math.cos(i * 2 + t * 1.2);
        const y = -8 + 6 * Math.sin(i + t * 1.6);
        const r = 1.45 + .75 * Math.sin(t * 2.8 + i);
        ellipse(ctx, x, y, r * 2.8, r * 2.8, '#fff6824e');
        glint(ctx, x, y, r, '#fffed2');
      }
    } else if (id === 'dew') {
      glint(ctx, -26, -16, 2.8 + 1.8 * Math.sin(t * 3.4), '#ffffff');
    }
  }

  function landingBurst(ctx, feedback) {
    const { age, x, y, quality, ornament } = feedback;
    if (!ornament || age >= 535) return;
    const t = age / 535;
    const { id, burst } = ornament.style;
    const count = quality === 'center' ? 17 : 9;
    const fade = Math.min(1, 9 * t, (1 - t) * 2.7);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = fade;
    for (let i = 0; i < count; i++) {
      const angle = ornament.phase + TAU * i / count;
      const radius = (i % 3 * 12 + 56) * (1 - (1 - t) ** 3);
      const lift = (23 + i % 4 * 11) * 4 * t * (1 - t);
      const size = 3.3 + (i % 4) * .88;
      ctx.save();
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius * .42 - lift + 8 * t);
      ctx.rotate(angle + t * 3.4);
      if (i % 3 === 0 || id === 'stars' || id === 'royal') {
        glint(ctx, 0, 0, size + 1.8, '#ae6e2973');
        glint(ctx, 0, 0, size, i % 3 ? burst : '#fff8c6');
      } else if (id === 'maple') {
        maple(ctx, size / 12, burst);
      } else if (id === 'crane') {
        polygon(ctx, [-size, -size, size, 0, -size * .66, size], burst, '#517792', .6);
      } else if (id === 'dew') {
        ellipse(ctx, 0, 0, size * .7, size, '#9febf4bc', '#fffffc', .9);
      } else {
        ellipse(ctx, 0, 0, size * .57, size * 1.21, burst, '#fffeebbc', .85);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  class FrogJump {
    static palettes = palettes;

    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.palette = palettes[options.palette] ?? palettes.lotus;
      this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.onScore = options.onScore ?? (() => {});
      this.onState = options.onState ?? (() => {});
      this.onCharge = options.onCharge ?? (() => {});
      this.onLanding = options.onLanding ?? (() => {});
      this.endless = false;
      this.active = true;
      this.best = 0;
      this.frame = null;
      this.previousTime = null;
      this.sceneTime = 0;
      this.swimTime = 0;
      this.width = 0;
      this.height = 0;
      this.ratio = 1;
      this.sprite = new Image();
      this.sprite.onload = () => this.draw();
      this.sprite.src = 'assets/frog.webp';
      this.animate = this.animate.bind(this);
      this.resize = this.resize.bind(this);
      this.reset();
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(this.resize);
        this.observer.observe(canvas);
      } else {
        window.addEventListener('resize', this.resize);
      }
      this.resize();
    }

    scheduleFrame() {
      if (this.active && !this.paused && this.frame === null) {
        this.frame = requestAnimationFrame(this.animate);
      }
    }

    reset() {
      this.stats = {
        attempts: 0, hits: 0, centerHits: 0, edgeHits: 0, misses: 0,
        precisionTotal: 0, peakPrecision: 0,
      };
      this.paused = false;
      this.previousTime = null;
      this.scheduleFrame();
      this.leafBag = [];
      this.currentPad = { x: 0, y: 0, rx: RADIUS_X, ry: RADIUS_Y, ornament: makeOrnament(this.leafBag) };
      this.path = null;
      this.pan = null;
      this.trailY = 0;
      this.branches = [];
      this.branchDesigns = new Map();
      this.selectedBranch = null;
      this.aim = null;
      this.score = 0;
      this.points = 0;
      this.centerRun = 0;
      this.chargeStarted = null;
      this.charge = -1;
      this.squash = 0;
      this.flight = null;
      this.landing = 0;
      this.splash = null;
      this.recoveryFade = 0;
      this.feedback = null;
      this.ripples = [];
      this.frog = { x: 0, y: 0, lift: 0 };
      this.camera = { x: 0, y: 0 };
      this.changeState('ready');
      this.onScore(this.score, this.best);
      this.updateCharge(0);
      this.draw();
    }

    setPalette(name) {
      if (!Object.hasOwn(palettes, name)) return;
      this.palette = palettes[name];
      if (this.active) this.draw();
    }

    setEndless(enabled) {
      this.endless = Boolean(enabled);
    }

    // Keep the same leaves (including their artwork) as the camera passes.
    // Only geometry consumes the server seed, four samples per new destination.
    startTrail(random) {
      const axis = random() < .5 ? -72 : 72;
      const behind = {
        x: axis * 1.8, y: 68, rx: 40, ry: 20,
        ornament: makeOrnament(this.leafBag, [this.currentPad.ornament.style]),
      };
      this.path = { axis, random, past: [behind], ahead: [], turn: false };
      this.extendTrail();
      this.frameCamera(1);
      this.draw();
    }

    extendTrail() {
      const { axis, random, ahead } = this.path;
      while (ahead.length < 4) {
        const last = ahead.at(-1) || this.currentPad;
        const local = last.x - axis;
        const turn = random();
        const side = local < -8 ? 1 : local > 8 ? -1 : turn < .5 ? -1 : 1;
        const limit = Math.min(184, 100 - side * local);
        const dx = side * (92 + Math.floor(random() * (limit - 91)));
        const dy = 54 + Math.floor(random() * 27);
        const index = Math.min(this.score + ahead.length, PAD_SIZE_BANDS.length - 1);
        const [lo, hi] = PAD_SIZE_BANDS[index];
        const size = mix(lo, hi, random());
        ahead.push({
          id: 'endless', label: '下一片荷叶', direction: side < 0 ? 'left' : 'right',
          x: last.x + dx, y: last.y - dy, rx: RADIUS_X * size, ry: RADIUS_Y * size,
          ornament: makeOrnament(this.leafBag, [last.ornament.style, this.currentPad.ornament.style]),
        });
      }
      // Preview leaves are scenery until promoted. Overshooting still means a splash.
      this.selectedBranch = ahead[0];
      this.branches = [ahead[0]];
    }

    setBranches(list, { clearLandingFeedback = false } = {}) {
      if (!Array.isArray(list) || this.flight || this.splash || this.chargeStarted !== null) return false;
      const layout = BRANCH_LAYOUTS[this.score % BRANCH_LAYOUTS.length];
      const [minSize, maxSize] = PAD_SIZE_BANDS[Math.min(this.score, PAD_SIZE_BANDS.length - 1)];
      const branches = [];
      for (const candidate of list) {
        if (!candidate || candidate.id == null || !Object.hasOwn(layout, candidate.direction) ||
          branches.some(branch => branch.id === candidate.id || branch.direction === candidate.direction)) continue;
        const { id, label, direction } = candidate;
        const [dx, dy] = layout[direction];
        if (!this.branchDesigns.has(direction)) {
          const used = [
            this.currentPad.ornament.style,
            ...Array.from(this.branchDesigns.values(), design => design.ornament.style),
          ];
          this.branchDesigns.set(direction, {
            size: mix(minSize, maxSize, Math.random()),
            ornament: makeOrnament(this.leafBag, used),
          });
        }
        const { size, ornament } = this.branchDesigns.get(direction);
        branches.push({
          id, label, direction,
          x: this.currentPad.x + dx, y: this.currentPad.y + dy,
          rx: RADIUS_X * size, ry: RADIUS_Y * size, ornament,
        });
      }
      this.branches = branches;
      this.selectedBranch = null;
      this.aim = null;
      if (clearLandingFeedback) {
        this.feedback = null;
        this.ripples = [];
      }
      // Frame the entire choice before the story fades out. Keep this view
      // still while aiming, charging and retrying the same set of leaves.
      this.frameCamera(this.endless ? 0 : 1);
      this.draw();
      return true;
    }

    setAim(degrees) {
      if (this.endless) return null;
      if (this.paused || this.flight || this.splash) return this.selectedBranch?.id ?? null;
      if (degrees === null && this.chargeStarted === null) {
        this.aim = null;
        this.selectedBranch = null;
      } else if (Number.isFinite(degrees) && this.branches.length) {
        const radians = clamp(degrees, -80, 80) * Math.PI / 180;
        this.aim = { x: Math.sin(radians), y: -Math.cos(radians) };
        this.selectedBranch = this.alignedBranch();
      }
      // Pointer events may arrive several times between two display frames.
      // animate() draws the latest angle together with the rest of the pond.
      this.aimChanged = true;
      return this.selectedBranch?.id ?? null;
    }

    alignedBranch() {
      const { aim, frog } = this;
      let branch = null;
      let bestRadius = 1;
      for (const pad of this.branches) {
        const dx = aim.x / pad.rx;
        const dy = aim.y / pad.ry;
        const x = (frog.x - pad.x) / pad.rx;
        const y = (frog.y - pad.y) / pad.ry;
        const distance = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy), MIN_DISTANCE, MAX_DISTANCE);
        const radius = Math.hypot(x + dx * distance, y + dy * distance);
        if (radius <= bestRadius) {
          bestRadius = radius;
          branch = pad;
        }
      }
      return branch;
    }

    getStats() {
      return { ...this.stats };
    }

    pause() {
      if (this.paused) return;
      this.paused = true;
      cancelAnimationFrame(this.frame);
      this.frame = null;
      this.cancel();
    }

    resume() {
      if (!this.paused) return;
      this.paused = false;
      this.previousTime = null;
      this.scheduleFrame();
    }

    setActive(active) {
      if (this.active === active) return;
      this.active = active;
      this.previousTime = null;
      if (active) {
        this.resize();
        this.scheduleFrame();
      } else {
        this.cancel();
        cancelAnimationFrame(this.frame);
        this.frame = null;
      }
    }

    press() {
      const canAim = this.endless ? this.selectedBranch : this.aim && this.branches.length;
      if (!this.active || this.paused || this.flight || this.splash ||
        !canAim || this.chargeStarted !== null) return false;
      this.chargeStarted = performance.now();
      this.updateCharge(0);
      if (this.state === 'ready') this.changeState('playing');
      return true;
    }

    release() {
      if (!this.active || this.chargeStarted === null) return false;
      const power = this.readPower(performance.now());
      const destination = this.predictedLanding(power);
      const { pad, radius } = this.landingAt(destination);
      const quality = landingQuality(radius, this.endless);
      const precision = quality === 'miss' ? 0 : Math.round(100 - 35 * radius);
      const { x, y } = this.frog;
      const branch = quality === 'miss'
        ? this.selectedBranch ?? (radius <= 1.5 ? pad : null)
        : pad;
      // Inside an aimed corridor the ellipse's distance gradient tells us
      // whether we released before or after the pad, even on an oblique shot.
      let correction = '';
      if (quality === 'miss') {
        const goal = this.selectedBranch;
        if (!goal) correction = '方向偏了';
        else {
          const slope = (destination.x - goal.x) * (destination.x - x) / goal.rx ** 2
            + (destination.y - goal.y) * (destination.y - y) / goal.ry ** 2;
          correction = slope < 0 ? '蓄力不足' : '蓄力过头';
        }
      }
      this.chargeStarted = null;
      this.updateCharge(0);
      this.flight = {
        start: { x, y }, end: destination, branch, quality, precision, power, correction, elapsed: 0,
        duration: mix(380, 620, power),
        height: mix(34, 92, power) - Math.max(0, Math.abs(destination.y - y) - 100) * 0.19,
      };
      if (this.path && quality !== 'miss' && !this.reducedMotion?.matches) {
        // Start travelling while airborne and ease to rest just after touchdown.
        this.pan = { from: this.trailY, to: branch.y, age: 0, duration: this.flight.duration + 165 };
      }
      return true;
    }

    cancel() {
      this.chargeStarted = null;
      this.updateCharge(0);
      this.draw();
    }

    destroy() {
      this.setActive(false);
      this.observer?.disconnect();
      window.removeEventListener('resize', this.resize);
      this.sprite.onload = null;
    }

    readPower(now) {
      if (this.chargeStarted === null) return 0;
      const time = clamp((now - this.chargeStarted) / CHARGE_DURATION, 0, 1);
      return 0.22 * time + 0.78 * time ** 1.65;
    }

    updateCharge(power) {
      this.power = power;
      const amount = Math.round(power * 100);
      if (amount === this.charge) return;
      this.charge = amount;
      this.onCharge(amount);
    }

    changeState(state) {
      this.state = state;
      this.onState(state);
    }

    predictedLanding(power) {
      const current = this.frog;
      const distance = mix(MIN_DISTANCE, MAX_DISTANCE, power);
      if (!this.endless) {
        return { x: current.x + this.aim.x * distance, y: current.y + this.aim.y * distance };
      }
      const next = this.selectedBranch;
      const dx = next.x - current.x;
      const dy = next.y - current.y;
      const progress = distance / Math.hypot(dx, dy);
      return { x: current.x + dx * progress, y: current.y + dy * progress };
    }

    landingAt(point) {
      const candidates = this.endless ? [this.selectedBranch] : this.branches;
      let pad = null;
      let radius = Infinity;
      for (const branch of candidates) {
        if (!branch) continue;
        const normalized = Math.hypot((point.x - branch.x) / branch.rx, (point.y - branch.y) / branch.ry);
        if (normalized < radius) {
          radius = normalized;
          pad = branch;
        }
      }
      return { pad, radius };
    }

    resize() {
      const { width, height } = this.canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (width === this.width && height === this.height && ratio === this.ratio) return;
      this.width = width;
      this.height = height;
      this.ratio = ratio;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
      this.frameCamera(this.endless || !this.branches.length ? 0 : 1);
      this.draw();
    }

    animate(now) {
      this.frame = null;
      if (!this.active || this.paused) return;
      // Limit only ambient animation. A pointer/keyboard move, charge, flight
      // or splash gets the next available frame, including on 120 Hz screens.
      const idle = !this.aimChanged && this.chargeStarted === null && !this.flight &&
        !this.feedback && !this.splash && !this.ripples.length && !this.recoveryFade && this.squash < .001;
      if (idle && this.previousTime !== null && now - this.previousTime < 32) {
        this.scheduleFrame();
        return;
      }
      this.aimChanged = false;
      const elapsed = this.previousTime === null ? 0 : Math.min(48, now - this.previousTime);
      this.previousTime = now;
      if (!this.reducedMotion?.matches) {
        this.sceneTime += elapsed;
        const wave = this.ripples.at(-1);
        const rush = wave ? 2.6 * (1 - wave.age / wave.duration) ** 2 : 0;
        this.swimTime += elapsed * (1 + rush);
      }
      this.update(elapsed, now);
      this.draw();
      this.scheduleFrame();
    }

    update(elapsed, now) {
      if (this.chargeStarted !== null) this.updateCharge(this.readPower(now));
      const squashTarget = Math.sin(Math.sqrt(this.power) * Math.PI / 2);
      this.squash = mix(this.squash, squashTarget, 1 - Math.exp(-elapsed / 68));
      this.landing = Math.max(0, this.landing - elapsed);
      this.recoveryFade = Math.max(0, this.recoveryFade - elapsed);
      this.ripples = this.ripples.filter(ripple => {
        ripple.age += elapsed;
        return ripple.age < ripple.duration;
      });
      if (this.feedback) {
        this.feedback.age += elapsed;
        if (this.feedback.age >= FEEDBACK_DURATION) this.feedback = null;
      }
      if (this.splash) {
        this.splash.age += elapsed;
        if (this.splash.age >= RECOVERY_DELAY) {
          this.frog = { ...this.splash.start, lift: 0 };
          this.splash = null;
          this.recoveryFade = RECOVERY_FADE;
          this.landing = 190;
          this.changeState('playing');
        }
      }

      if (this.flight) {
        const flight = this.flight;
        flight.elapsed += elapsed;
        const time = clamp(flight.elapsed / flight.duration, 0, 1);
        this.frog.x = mix(flight.start.x, flight.end.x, time);
        this.frog.y = mix(flight.start.y, flight.end.y, time);
        this.frog.lift = flight.height * 4 * time * (1 - time);
        if (time === 1) this.finishFlight(flight);
      }

      if (this.pan) {
        this.pan.age += elapsed;
        const t = Math.min(1, this.pan.age / this.pan.duration);
        this.trailY = mix(this.pan.from, this.pan.to, smooth(t));
        if (t === 1) this.pan = null;
      }
      if (this.endless || !this.branches.length) this.frameCamera(1 - Math.exp(-elapsed / 155));
    }

    sceneScale() {
      // Use more of a narrow screen without changing any world-space distances.
      if (this.endless) return Math.min(this.width / 320, this.height / 332, 2.6);
      return Math.min(this.width / 410, this.height / 282, 2.6);
    }

    frameCamera(amount) {
      const scale = this.sceneScale();
      if (scale === 0) return;
      const viewWidth = this.width / scale;
      const viewHeight = this.height / scale;
      if (this.path) {
        this.camera.x = this.path.axis;
        this.camera.y = this.trailY + viewHeight * .045;
        return;
      }
      const positions = [this.currentPad, ...this.branches];
      const left = Math.min(...positions.map(pad => pad.x - pad.rx));
      const right = Math.max(...positions.map(pad => pad.x + pad.rx));
      const top = Math.min(...positions.map(pad => pad.y - pad.ry));
      // Keep the whole choice visible during the pan to the landed leaf.
      this.camera.x = clamp(
        mix(this.camera.x, (left + right) / 2, amount),
        right + 12 - viewWidth / 2,
        left - 12 + viewWidth / 2,
      );
      const portraitOffset = Math.max(0, viewHeight - 300) * .18;
      // A two-way choice can have two long captions. Leave room for both
      // above the leaves on short screens, before the player starts aiming.
      const captionLimit = this.branches.length === 2 ? top + (this.height * .69 - 67) / scale : Infinity;
      const targetY = Math.min(this.currentPad.y + portraitOffset, captionLimit);
      this.camera.y = clamp(
        mix(this.camera.y, targetY, amount),
        this.currentPad.y + this.currentPad.ry + 18 - viewHeight * 0.31,
        top - 18 + viewHeight * 0.69,
      );
    }

    finishFlight(flight) {
      const { branch, quality, precision, end: { x, y } } = flight;
      const name = branch?.label ?? '';
      const hit = quality !== 'miss';
      this.flight = null;
      this.stats.attempts += 1;
      this.stats.precisionTotal += precision;
      this.stats.peakPrecision = Math.max(this.stats.peakPrecision, precision);
      this.centerRun = quality === 'center' ? this.centerRun + 1 : 0;
      this.feedback = {
        x, y, quality, precision, name, age: 0, streak: this.centerRun,
        ornament: hit ? branch.ornament : null, correction: flight.correction,
      };
      if (hit) {
        this.score += 1;
        if (this.endless) this.points += jumpPoints(this.centerRun);
        this.stats.hits += 1;
        this.stats[quality === 'center' ? 'centerHits' : 'edgeHits'] += 1;
        this.best = Math.max(this.best, this.score);
        this.landing = 265;
        if (this.path) {
          this.path.past.unshift(this.currentPad);
          this.path.past.length = Math.min(3, this.path.past.length);
          this.currentPad = this.path.ahead.shift();
          this.path.turn = this.currentPad.direction !== this.path.ahead[0].direction;
          this.extendTrail();
          if (!this.pan) this.trailY = this.currentPad.y;
        } else {
          const { rx, ry, ornament } = branch;
          this.currentPad = { x: branch.x, y: branch.y, rx, ry, ornament };
          this.branches = [];
          this.branchDesigns.clear();
          this.selectedBranch = null;
        }
        this.aim = null;
        this.ripples.push({ x, y, age: 0, duration: 670, size: 1 });
        this.onScore(this.score, this.best, this.points, this.centerRun);
      } else {
        this.stats.misses += 1;
        this.splash = { x, y, start: flight.start, age: 0 };
        this.ripples.push({ x, y, age: 0, duration: 910, size: 1.45 });
        this.changeState('retrying');
      }
      this.onLanding({ hit, quality, precision, branchId: branch?.id ?? null, name, score: this.score, x, y,
        rawPower: flight.power, power: Math.round(flight.power * 100), correction: flight.correction, streak: this.centerRun });
    }

    draw() {
      if (!this.ctx || !this.width || !this.height) return;
      const { ctx, width, height, ratio } = this;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.drawPond();

      const scale = this.sceneScale();
      ctx.save();
      ctx.translate(width / 2, height * 0.69);
      ctx.scale(scale, scale);
      ctx.translate(-this.camera.x, -this.camera.y);

      if (this.path) this.drawTrail(scale);
      else for (const branch of this.branches) this.drawPad(branch, scale);
      this.drawPad(this.currentPad, scale);
      this.drawRipples();
      if (this.feedback && !this.reducedMotion?.matches) landingBurst(ctx, this.feedback);
      if (!this.endless && this.branches.length) {
        const labelOpacity = this.flight ? 1 - this.flight.elapsed / 135
          : this.splash ? (this.splash.age - 200) / 220 : 1;
        if (labelOpacity > 0) this.drawBranchLabels(scale, Math.min(labelOpacity, 1));
      }
      if (this.splash) {
        this.drawSplash();
      } else {
        this.drawFrog();
        if (this.endless) this.drawTrailGuide(scale);
        else if (this.chargeStarted !== null) this.drawAim(scale);
        else if (!this.endless && this.aim && !this.flight) this.drawDirectionGuide(scale);
      }
      if (this.feedback) this.drawFeedback(scale);
      ctx.restore();
    }

    drawPond() {
      const { ctx, width, height, palette } = this;
      const time = this.sceneTime / 1000;
      const pond = ctx.createLinearGradient(0, 0, width * 0.94, height);
      pond.addColorStop(0, palette.water[0]);
      pond.addColorStop(0.45, palette.water[1]);
      pond.addColorStop(1, palette.water[2]);
      ctx.fillStyle = pond;
      ctx.fillRect(0, 0, width, height);

      const sunlight = ctx.createRadialGradient(width * 0.24, height * 0.03, 0, width * 0.24, height * 0.03, Math.max(width * 0.58, height));
      sunlight.addColorStop(0, palette.sun + 'd1');
      sunlight.addColorStop(0.62, palette.sun + '21');
      sunlight.addColorStop(1, palette.sun + '00');
      ctx.fillStyle = sunlight;
      ctx.fillRect(0, 0, width, height);

      this.drawKoi();
      ctx.lineCap = 'round';
      for (const mark of waterMarks) {
        const x = mark.x * width;
        const y = mark.y * height;
        const wave = (Math.sin(time * 0.95 + mark.phase) + 1) / 2;
        const alpha = 0.095 + wave * 0.18 * mark.glow;
        if (mark.glow > 0.77) {
          if (palette === palettes.night) {
            const glint = 1 + 3 * wave;
            ellipse(ctx, x, y, 2 * glint, 2 * glint, '#a3dfff19');
            ellipse(ctx, x, y, 0.8, glint, '#e2fdffb0');
          }
          ellipse(ctx, x, y, 1.8 + mark.size * 0.045, 1, `rgba(255, 255, 230, ${alpha * 1.9})`);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(x - mark.size * 0.5, y);
        ctx.quadraticCurveTo(x, y - wave * 3.5, x + mark.size * 0.5, y);
        ctx.lineWidth = mark.glow > 0.4 ? 1.45 : 0.75;
        ctx.strokeStyle = `rgba(255, 255, 232, ${alpha})`;
        ctx.stroke();
      }

      const detailScale = clamp(Math.min(width / 550, height / 300), 0.64, 1.55);
      if (this.decor?.palette !== palette) this.decor = { palette, leaves: pondDecor(palette) };
      for (const [index, [x, y, size]] of pondLeaves.entries()) {
        const leafSize = size * detailScale;
        const left = width * x + Math.sin(time * 0.38 + index) * 2;
        const top = height * y + Math.sin(time * 0.66 + index) * 2;
        ctx.drawImage(this.decor.leaves[index], left - 44 * leafSize, top - 26 * leafSize, 88 * leafSize, 52 * leafSize);
      }
    }

    drawKoi() {
      // Stay out of the jumping lane. On phones there is only one fish,
      // crossing below the action instead of swimming through the targets.
      const { ctx, width, height, palette } = this;
      const wide = width / this.sceneScale() > 690;
      const time = this.swimTime / 1000;
      for (let i = 0; i < (wide ? 2 : 1); i++) {
        const phase = time * (i ? .28 : .33) + (i ? 3.9 : 1.4);
        const rx = width * (wide ? .074 : .29);
        const ry = height * (wide ? .25 : .04);
        const x = width * (wide ? i ? .833 : .167 : .5) + rx * Math.cos(phase);
        const y = height * (wide ? .49 : .89) + ry * Math.sin(phase);
        const scale = clamp(Math.min(width / 740, height / 355), .60, 1.2) * (i ? .84 : 1);
        const sway = 6 * Math.sin(time * 3.8 + i);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(ry * Math.cos(phase), -rx * Math.sin(phase)));
        ctx.scale(scale, scale);
        ctx.globalAlpha = palette === palettes.night ? .33 : .39;
        const fins = i ? '#fff7c7' : '#ee9158';
        ctx.beginPath();
        ctx.moveTo(-14, sway * .35);
        ctx.quadraticCurveTo(-26, sway - 8, -32, sway - 8);
        ctx.quadraticCurveTo(-23, sway, -32, sway + 8);
        ctx.quadraticCurveTo(-23, sway + 7, -14, sway * .35);
        ctx.fillStyle = fins;
        ctx.fill();
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(1, 7 * side, 6, 2.7, -.7 * side, 0, TAU);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(-21, sway * .64);
        ctx.bezierCurveTo(-6, -5 + sway * .3, 3, -10, 14, -6);
        ctx.bezierCurveTo(25, -2, 22, 6, 11, 7);
        ctx.bezierCurveTo(-2, 9, -9, 3 + sway * .3, -21, sway * .64);
        ctx.fillStyle = '#fffce8';
        ctx.fill();
        ctx.clip();
        ellipse(ctx, 13, -2, 5.2, 5.5, '#ee7549');
        ellipse(ctx, 1, 3, 6.7, 5, i ? '#e6b055' : '#ee7549');
        ellipse(ctx, -8, -2, 4.6, 4, palette.label);
        ellipse(ctx, 15.5, -4.4, 1, 1, palette.label);
        ellipse(ctx, 15.5, 4.4, 1, 1, palette.label);
        ctx.restore();
      }
    }

    drawTrail(scale) {
      const { ctx, path, camera, height } = this;
      const settle = this.settleProgress();
      const paint = (pad, alpha) => {
        const y = height * .69 + (pad.y - camera.y) * scale;
        if (y < -42 * scale || y > height + 42 * scale) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawPad(pad, scale);
        ctx.restore();
      };
      const levels = [1, .69, .44, .23, 0];
      for (let i = path.ahead.length - 1; i >= 0; i--) {
        paint(path.ahead[i], mix(levels[i + 1], levels[i], settle));
      }
      path.past.forEach((pad, i) => paint(pad, mix(levels[i], levels[i + 1], settle)));
    }

    settleProgress() {
      return this.reducedMotion?.matches ? 1 : smooth(1 - this.landing / 265);
    }

    landingDip() {
      if (!this.path || this.reducedMotion?.matches) return 0;
      const t = 1 - this.landing / 265;
      return Math.sin(t * Math.PI * 2) * (1 - t);
    }

    drawPad(pad, scale) {
      const { ctx, palette, sceneTime } = this;
      const current = pad === this.currentPad;
      const selected = pad === this.selectedBranch;
      const bend = current ? (this.path ? this.landingDip() * 6 : this.landing / 68) : 0;
      const size = pad.rx / RADIUS_X;
      const resolution = clamp(Math.ceil(this.ratio * scale * size), 2, 5);

      ctx.save();
      ctx.translate(pad.x, pad.y + bend);
      ctx.scale(size, pad.ry / RADIUS_Y);
      ellipse(ctx, 0, 12, 48, 22, palette.label + '34');
      ellipse(ctx, 0, 10, 54, 26, null, '#f1fde05e', 1.05);
      if (selected) {
        const pulse = (Math.sin(sceneTime / 260) + 1) / 2;
        ellipse(ctx, 0, 3, 49 + pulse * 5, 24 + pulse * 3, null, '#fff6b4af', 1.6);
      }

      const { ornament } = pad;
      ctx.save();
      ctx.scale(ornament.mirror, 1);
      const gold = !this.path ? Number(selected)
        : selected ? this.settleProgress() : current ? 1 - this.settleProgress() : 0;
      if (gold < 1) ctx.drawImage(padSprite(ornament, palette, false, resolution), -48, -34, 96, 68);
      if (gold > 0) {
        ctx.save();
        ctx.globalAlpha *= gold;
        ctx.drawImage(padSprite(ornament, palette, true, resolution), -48, -34, 96, 68);
        ctx.restore();
      }
      animateOrnament(ctx, ornament, sceneTime);
      ctx.restore();

      if (selected) {
        // Trace the exact hit area even on a lobed leaf or over its notch.
        ctx.globalAlpha *= gold;
        const edge = this.endless ? ENDLESS_EDGE : 1;
        ellipse(ctx, 0, 0, RADIUS_X * edge, RADIUS_Y * edge, null, '#fffcdcbb', 1.2);
        ellipse(ctx, 0, 0, RADIUS_X * CENTER_RADIUS, RADIUS_Y * CENTER_RADIUS,
          '#fff8bf52', '#713c1878', 2.5);
        ellipse(ctx, 0, 0, RADIUS_X * CENTER_RADIUS, RADIUS_Y * CENTER_RADIUS,
          null, '#fffde8', 1.45);
        ellipse(ctx, 0, 0, 3.1, 1.7, '#fffde8', '#915622a3', 1);
        if (this.endless) {
          // Only endless mode has a fixed goal. Story mode has an aiming dart.
          ctx.save();
          ctx.translate(0, -33 + Math.sin(sceneTime / 240) * 1.6);
          ctx.scale(1 / size, 1 / size);
          ctx.lineJoin = 'round';
          polygon(ctx, [-8, -5, 0, -2, 8, -5, 0, 4.5], '#fff0a1', '#764323', 1.4);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    guideShape(scale, aim, distance = Infinity) {
      const ui = clamp(1 / scale, .69, 1.25);
      // Clear the sprite's head when pointing straight up, but keep the
      // pointer close to its side for short jumps. No snap to a target.
      const arm = 13 * Math.exp(-(((aim.y + .78) / .23) ** 2)) * clamp(aim.x * 3, 0, 1);
      const body = 35 + 38 * aim.y ** 4 + arm;
      const room = distance - Math.max(11 * ui, 9);
      const tail = clamp((room - body) / ui - 24, 0, 9) * clamp((aim.y + .98) / .18, 0, 1);
      const size = clamp((room - body) / 24, .65 * ui, ui);
      return { tip: Math.min(room, body + (24 + tail) * size), size, tail };
    }

    drawDirectionGuide(scale) {
      const { ctx, frog, aim, selectedBranch, palette } = this;
      const distance = selectedBranch ? Math.hypot(selectedBranch.x - frog.x, selectedBranch.y - frog.y) : Infinity;
      const { tip, size, tail } = this.guideShape(scale, aim, distance);
      const ink = selectedBranch ? '#82420e' : palette.label;
      ctx.save();
      ctx.translate(frog.x + aim.x * tip, frog.y + aim.y * tip);
      ctx.rotate(Math.atan2(aim.x, -aim.y));
      ctx.scale(size, size);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // A folded, two-tone dart with a keyline on both light and dark water.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(10, 21);
      ctx.quadraticCurveTo(10.5, 22.4, 8.7, 21.7);
      ctx.lineTo(0, 17);
      ctx.lineTo(-8.7, 21.7);
      ctx.quadraticCurveTo(-10.5, 22.4, -10, 21);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.3;
      ctx.stroke();
      ctx.fillStyle = selectedBranch ? '#fff5ac' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#fffef1';
      ctx.lineWidth = 1.55;
      ctx.stroke();
      polygon(ctx, [0, 2, 8.7, 20.5, 0, 16.1], selectedBranch ? '#f39c25' : '#69cada');

      if (tail) {
        ctx.globalAlpha = tail / 9;
        ctx.translate(0, 25 + Math.sin(this.sceneTime / 190) * 1.2);
        ctx.beginPath();
        ctx.moveTo(-5.8, 3);
        ctx.lineTo(0, 0);
        ctx.lineTo(5.8, 3);
        ctx.lineWidth = 4;
        ctx.strokeStyle = ink;
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = selectedBranch ? '#ffdc62' : '#ffffff';
        ctx.stroke();
      }
      ctx.restore();
    }

    drawTrailGuide(scale) {
      const { ctx, frog, selectedBranch: pad, score, flight } = this;
      if (!pad || score >= 3) return;
      const fade = flight ? Math.max(0, 1 - flight.elapsed / 130) : this.settleProgress();
      const ui = clamp(1 / scale, .68, 1.4);
      ctx.save();
      ctx.globalAlpha = [1, .72, .42][score] * fade;
      const dx = pad.x - frog.x;
      const dy = pad.y - frog.y;
      const steps = Math.ceil(Math.hypot(dx, dy) / (10 * ui));
      const charging = this.chargeStarted !== null;
      // During a hold the live trajectory replaces the resting guide.
      if (charging) this.drawAim(scale);
      else for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (Math.abs(dx * t) < 34 || Math.abs(dx * (1 - t)) < 13) continue;
        ellipse(ctx, frog.x + dx * t, frog.y + dy * t - Math.sin(Math.PI * t) * 18,
          2.25 * ui, 2.25 * ui, '#ffffdf', '#174034cc', 1.2 * ui);
      }
      ctx.restore();
    }

    drawAim(scale) {
      const { ctx, power, frog } = this;
      const target = this.predictedLanding(power);
      const distance = Math.hypot(target.x - frog.x, target.y - frog.y);
      const amount = Math.floor(distance / (this.endless ? 15 : 10));
      const ui = clamp(1 / scale, .68, 1.4);
      for (let index = 2; index < amount; index += 1) {
        const step = index / amount;
        const x = mix(frog.x, target.x, step);
        const y = mix(frog.y, target.y, step) - Math.sin(Math.PI * step) * (12 + power * 42);
        if (!this.endless && Math.hypot(x - frog.x, y - frog.y) > 68) break;
        ellipse(ctx, x, y, 1.8 * ui, 1.8 * ui, '#fffbd8eb', '#17344282', .95 * ui);
      }
      const { radius } = this.landingAt(target);
      const quality = landingQuality(radius, this.endless);
      const marker = { center: '#63ffe0', edge: '#ffd95a', miss: '#ff947a' }[quality];
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.scale(ui, ui);
      // A hollow reticle leaves the centre of the landing surface visible.
      ellipse(ctx, 0, 0, 8.3, 5.4, '#16284535', '#1a253ad9', 3.8);
      ellipse(ctx, 0, 0, 8.3, 5.4, null, marker, 2);
      if (quality === 'center') glint(ctx, 0, 0, 3.8, '#ffffff');
      else ellipse(ctx, 0, 0, 2, 1.4, '#fff', '#23334ec9', .9);
      ctx.restore();
    }

    layoutBranchLabels(scale, lineHeight) {
      const { ctx, width, height, camera } = this;
      const margin = 8;
      const gap = 11;
      const maxWidth = Math.max(24, Math.min(220, width * (width < 500 ? 0.42 : 0.28)));
      const project = (pad) => ({
        x: width / 2 + (pad.x - camera.x) * scale,
        y: height * 0.69 + (pad.y - camera.y) * scale,
        rx: pad.rx * scale,
        ry: pad.ry * scale,
      });
      const pads = this.branches.map(project);
      const start = this.flight?.start ?? this.splash?.start ?? this.frog;
      const current = project({ ...this.currentPad, x: start.x, y: start.y });
      const obstacles = [...pads, project(this.currentPad)].map(({ x, y, rx, ry }) => ({
        x: x - rx, y: y - ry - 2, width: rx * 2, height: ry * 2 + 4,
      }));
      obstacles.push({
        x: current.x - 32 * scale, y: current.y - 70 * scale,
        width: 76 * scale, height: 76 * scale,
      });

      // Reserve the possible pointer positions once, including off-centre
      // starts. Never displace a caption in response to the live aim.
      const guides = this.branches.map(branch => {
        const dx = branch.x - start.x;
        const dy = branch.y - start.y;
        const distance = Math.hypot(dx, dy);
        const aim = { x: dx / distance, y: dy / distance };
        const { tip, size } = this.guideShape(scale, aim, distance);
        const half = 18 * size * scale;
        const mid = (tip - 12 * size) * scale;
        return { x: current.x + aim.x * mid - half, y: current.y + aim.y * mid - half,
          width: half * 2, height: half * 2 };
      });

      const calls = [];
      for (const [index, branch] of this.branches.entries()) {
        const rows = wrapOptionText(ctx, branch.label, maxWidth - 18);
        if (!rows.length) continue;
        const w = Math.max(34, Math.ceil(Math.max(...rows.map(row => ctx.measureText(row).width))) + 18);
        const h = rows.length * lineHeight + 12;
        const pad = pads[index];
        const left = pad.x - pad.rx - gap - w;
        const right = pad.x + pad.rx + gap;
        const above = pad.y - Math.max(pad.ry + gap, pad.ry * 1.5 + 4) - h;
        const below = pad.y + pad.ry + gap;
        const options = [
          [pad.x < width / 2 ? left : right, pad.y - h / 2],
          [pad.x - w / 2, above], [pad.x - w / 2, below],
          [pad.x < width / 2 ? right : left, pad.y - h / 2],
          [pad.x - w, above], [pad.x, above], [pad.x - w, below], [pad.x, below],
          [pad.x - w / 2, above - 32], [pad.x - w / 2, below + 32],
          [pad.x - w / 2, margin], [pad.x - w / 2, height - margin - h],
        ];
        for (const { rect } of calls) {
          options.push([rect.x - w - gap, above], [rect.x + rect.width + gap, above],
            [pad.x - w / 2, rect.y - h - gap], [pad.x - w / 2, rect.y + rect.height + gap]);
        }
        let rect;
        let bestCost = Infinity;
        for (const [px, py] of options) {
          const x = Math.round(clamp(px, margin, Math.max(margin, width - w - margin)));
          const y = Math.round(clamp(py, margin, Math.max(margin, height - h - margin)));
          const candidate = { x, y, width: w, height: h };
          const distance = Math.hypot(x + w / 2 - pad.x, y + h / 2 - pad.y);
          const collisions = obstacles.reduce((total, obstacle) => total + overlapArea(candidate, obstacle), 0);
          const obstruction = guides.reduce((total, guide) => total + overlapArea(candidate, guide), 0);
          const cost = collisions * 16 + obstruction + distance + (y > pad.y ? 9 : 0);
          if (cost >= bestCost) continue;
          bestCost = cost;
          rect = candidate;
        }
        obstacles.push(rect);
        calls.push({ pad, rect, rows, branch });
      }
      return calls;
    }

    drawBranchLabels(scale, opacity) {
      const { ctx, width, height, ratio, branches } = this;
      const fontSize = height < 245 || width < 280 ? 13 : width < 500 ? 14 : 15;
      const lineHeight = fontSize + 4;
      ctx.save();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalAlpha = opacity;
      ctx.font = `700 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      // Cache positions as well as text. Tied candidates must never swap
      // sides between frames, even if the aim or highlight changes.
      const cache = this.labelCache;
      if (cache?.branches !== branches || cache.width !== width || cache.height !== height || cache.ratio !== ratio) {
        this.labelCache = { branches, width, height, ratio, calls: this.layoutBranchLabels(scale, lineHeight) };
      }
      const { calls } = this.labelCache;
      for (const { pad, rect, branch } of calls) {
        const selected = branch === this.selectedBranch;
        const x = clamp(pad.x, rect.x + 5, rect.x + rect.width - 5);
        const y = clamp(pad.y, rect.y + 4, rect.y + rect.height - 4);
        const offsetX = x - pad.x;
        const offsetY = y - pad.y;
        const radius = Math.hypot(offsetX / pad.rx, offsetY / pad.ry);
        if (radius <= 1) continue;
        ctx.strokeStyle = selected ? '#fff2b1' : this.palette.label + 'b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pad.x + offsetX / radius, pad.y + offsetY / radius);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const { rect, rows, branch } of calls) {
        const selected = branch === this.selectedBranch;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 9);
        ctx.fillStyle = selected ? '#fff0b9' : this.palette.label;
        ctx.fill();
        ctx.strokeStyle = selected ? '#a27736' : this.palette.outline;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = selected ? '#283e2d' : '#fffbed';
        for (const [index, row] of rows.entries()) {
          ctx.fillText(row, rect.x + rect.width / 2, rect.y + 6 + lineHeight * (index + 0.5));
        }
      }
      ctx.restore();
    }

    drawFeedback(scale) {
      const { ctx, feedback, camera, ratio, width, height } = this;
      const { age, quality, precision, name, correction, streak } = feedback;
      const missed = quality === 'miss';
      const center = streak >= 2 ? '连续居中 ×' + streak : '中心命中';
      const label = missed ? correction : quality === 'center' ? center : '擦边落地';
      const points = this.endless && !missed
        ? (streak ? streak + ' 连击' : '擦边 · 断连') + '  +' + jumpPoints(streak) + ' 分 · 准度 ' + precision + '%'
        : precision + ' 分 · ' + label;
      const title = this.endless || missed || !name ? '' : name + ' · ';
      ctx.save();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = '700 15px "Microsoft YaHei", "PingFang SC", sans-serif';
      const text = ctx.measureText(title + points).width + 46 > width ? points : title + points;
      const w = ctx.measureText(text).width + 28;
      const h = 34;
      const fade = Math.min(age / 70, (FEEDBACK_DURATION - age) / 230, 1);
      const rise = this.reducedMotion?.matches ? 0 : Math.sin(Math.min(1, age / 330) * Math.PI) * 9 + age / 68;
      const x = clamp(width / 2 + (feedback.x - camera.x) * scale, w / 2 + 8, width - w / 2 - 8);
      const top = height * .69 + (feedback.y - camera.y) * scale;
      const clearance = this.path ? 98 * scale + 23 : 71 * scale + 17;
      const y = clamp(top - (missed ? 32 : clearance) - rise, h / 2 + 8, height - h / 2 - 8);
      const ink = { center: '#154436', edge: '#694017', miss: '#753425' }[quality];
      const fill = { center: '#effff5', edge: '#fff2c7', miss: '#fff0e5' }[quality];
      ctx.globalAlpha = fade;
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 17);
      ctx.fillStyle = fill;
      ctx.shadowColor = '#244d3136';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = 3;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = ink + '72';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

    drawFrog() {
      const { ctx, frog, flight, squash } = this;
      const compression = this.path ? this.landingDip() : this.landing / 265;
      const airborne = Boolean(flight);
      const stretch = airborne ? Math.sin(Math.PI * clamp(flight.elapsed / (flight.duration * 0.36), 0, 1)) : 0;
      const time = this.sceneTime / 500;
      ellipse(ctx, frog.x, frog.y + 1.5, 21 + squash * 11 - (airborne ? 4 : 0), 7,
        `rgba(30, 66, 45, ${airborne ? 0.13 : 0.24})`);
      ctx.save();
      ctx.translate(frog.x, frog.y - frog.lift + (this.path ? compression * 6 : 0));
      if (airborne) {
        const tilt = this.path ? Math.sin(Math.PI * flight.elapsed / flight.duration) : 1;
        ctx.rotate(clamp((flight.end.x - flight.start.x) * 0.001, -0.09, 0.09) * tilt);
      }
      if (this.path) {
        // Pivot over the landing foot during the rebound, before the next takeoff.
        const facing = this.selectedBranch.direction === 'left' ? -1 : 1;
        const turn = this.path.turn && !airborne && !this.reducedMotion?.matches
          ? smooth(clamp((235 - this.landing) / 190, 0, 1)) : 1;
        const width = .42 + .58 * Math.abs(Math.cos(Math.PI * turn));
        ctx.scale((turn < .5 ? -facing : facing) * width, 1);
      }
      ctx.globalAlpha = 1 - 0.45 * this.recoveryFade / RECOVERY_FADE;
      ctx.scale(
        1 + squash * 0.68 + compression * 0.12 - stretch * 0.10,
        1 - squash * 0.57 - compression * 0.19 + stretch * 0.20,
      );
      const spriteHeight = 69 + Math.sin(time) * (airborne ? 0 : 0.9);
      if (this.sprite.complete && this.sprite.naturalWidth) {
        const spriteWidth = spriteHeight * this.sprite.naturalWidth / this.sprite.naturalHeight;
        ctx.drawImage(this.sprite, -spriteWidth * 0.43, -spriteHeight - 1, spriteWidth, spriteHeight);
      } else {
        this.drawFallbackFrog();
      }
      ctx.restore();
    }

    drawFallbackFrog() {
      const { ctx } = this;
      const yellow = ctx.createLinearGradient(0, -62, 16, 0);
      yellow.addColorStop(0, '#ffe782');
      yellow.addColorStop(1, '#df9b2f');
      ellipse(ctx, -11, -4, 15, 5, '#d39535');
      ellipse(ctx, 14, -4, 15, 5, '#d39535');
      ellipse(ctx, 0, -23, 26, 22, yellow);
      ellipse(ctx, 0, -15, 17, 13, '#ffe6a1');
      ellipse(ctx, 0, -42, 23, 21, yellow);
      for (const x of [-12, 12]) {
        ellipse(ctx, x, -48, 7, 8, '#85a45f');
        ellipse(ctx, x + 0.5, -48, 4.1, 5.1, '#243728');
        ellipse(ctx, x - 1, -50, 1.2, 1.4, '#fff7d9');
      }
      ctx.beginPath();
      ctx.moveTo(-5, -34);
      ctx.quadraticCurveTo(0, -30, 7, -34);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#99632d';
      ctx.stroke();
    }

    drawRipples() {
      const { ctx } = this;
      for (const ripple of this.ripples) {
        const time = ripple.age / ripple.duration;
        const size = ripple.size * (12 + time * 51);
        ellipse(ctx, ripple.x, ripple.y + 7, size, size * 0.39, null, `rgba(250, 254, 226, ${0.63 * (1 - time)})`, 1.7);
        ellipse(ctx, ripple.x, ripple.y + 7, size * 0.78, size * 0.3, null, `rgba(242, 253, 222, ${0.38 * (1 - time)})`);
      }
    }

    drawSplash() {
      const { ctx, splash } = this;
      if (splash.age > 650) return;
      const time = splash.age / 650;
      ctx.save();
      ctx.globalAlpha = 0.85 * (1 - time);
      for (let index = 0; index < 9; index += 1) {
        const angle = index / 9 * TAU;
        const x = splash.x + Math.cos(angle) * time * (40 + index * 2.1);
        const jump = 4 * time * (1 - time) * (17 + index * 2.7);
        const y = splash.y + Math.sin(angle) * time * 19 - jump;
        ellipse(ctx, x, y, 2.25, 3.3, '#f4fadc');
      }
      ctx.restore();
    }
  }

  FrogJump.endlessPoints = endlessPoints;
  window.FrogJump = FrogJump;
})();
