'use strict';

const { validateParams, randomParams } = require('./params');
const { shade } = require('./color');

const SIZE = 400;

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const n = (value) => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
};

// Landmarks derived from the parameters. The renderer draws from these and
// the tests assert face invariants (eyes above nose above mouth, features
// inside the head outline) against them.
function geometry(input) {
  const p = validateParams(input).params;
  const cx = SIZE / 2;
  const halfW = 92 * p.headWidth;
  const topY = 182 - 124 * p.headHeight;
  const chinY = 182 + 102 * p.headHeight + 18 * p.chinLength;
  const cheekY = 182 + 18 * p.headHeight;
  const jawY = chinY - 52;
  const jawHalf = Math.min(halfW, halfW * 0.78 * p.jawWidth);

  const eyeY = 182 + p.eyePosition * 16;
  const eyeRx = 15 * p.eyeSize;
  const eyeRy = 10.5 * p.eyeSize * p.eyeOpen;
  const eyeDx = Math.max(18, Math.min(40 * p.eyeSpacing, halfW - 10 - eyeRx));
  const browY = eyeY - (14 * p.eyeSize + 12) - p.browHeight * 12;

  const mouthY = 182 + 72 * p.headHeight + 6 * p.chinLength;
  const mouthHalf = Math.min(34 * p.mouthWidth, halfW * 0.62);
  const noseTipY = Math.min(eyeY + 38 * p.noseLength, mouthY - 16);
  const noseHalf = Math.min(11 * p.noseWidth, halfW * 0.3);

  return {
    cx, halfW, topY, chinY, cheekY, jawY, jawHalf,
    eyeY, eyeRx, eyeRy, eyeDx,
    eyeLeft: { x: cx - eyeDx, y: eyeY },
    eyeRight: { x: cx + eyeDx, y: eyeY },
    browY, mouthY, mouthHalf, noseTipY, noseHalf,
    earY: eyeY + 18,
    earRx: 13 * p.earSize,
    earRy: 19 * p.earSize,
    neckHalf: 26 * p.neckWidth,
  };
}

function headPath(p, g) {
  const { cx, halfW, topY, chinY, cheekY, jawY, jawHalf } = g;
  return [
    `M ${n(cx)} ${n(topY)}`,
    `C ${n(cx + halfW * 0.75)} ${n(topY)} ${n(cx + halfW)} ${n(topY + 34)} ${n(cx + halfW)} ${n(cheekY - 30)}`,
    `C ${n(cx + halfW)} ${n(cheekY + 34)} ${n(cx + jawHalf + 14)} ${n(jawY - 18)} ${n(cx + jawHalf)} ${n(jawY)}`,
    `C ${n(cx + jawHalf * 0.72)} ${n(chinY - 8)} ${n(cx + halfW * 0.28)} ${n(chinY)} ${n(cx)} ${n(chinY)}`,
    `C ${n(cx - halfW * 0.28)} ${n(chinY)} ${n(cx - jawHalf * 0.72)} ${n(chinY - 8)} ${n(cx - jawHalf)} ${n(jawY)}`,
    `C ${n(cx - jawHalf - 14)} ${n(jawY - 18)} ${n(cx - halfW)} ${n(cheekY + 34)} ${n(cx - halfW)} ${n(cheekY - 30)}`,
    `C ${n(cx - halfW)} ${n(topY + 34)} ${n(cx - halfW * 0.75)} ${n(topY)} ${n(cx)} ${n(topY)} Z`,
  ].join(' ');
}

function hairBack(p, g) {
  if (p.hairStyle !== 'long' && p.hairStyle !== 'bob') return '';
  const { cx, halfW, topY, jawY } = g;
  const bottom = p.hairStyle === 'long' ? 372 : jawY + 34;
  const w = halfW + 17;
  return `<path d="M ${n(cx - w)} ${n(bottom)} L ${n(cx - w)} ${n(topY + 70)} `
    + `C ${n(cx - w)} ${n(topY - 12)} ${n(cx - halfW * 0.5)} ${n(topY - 16)} ${n(cx)} ${n(topY - 16)} `
    + `C ${n(cx + halfW * 0.5)} ${n(topY - 16)} ${n(cx + w)} ${n(topY - 12)} ${n(cx + w)} ${n(topY + 70)} `
    + `L ${n(cx + w)} ${n(bottom)} Q ${n(cx)} ${n(bottom - 26)} ${n(cx - w)} ${n(bottom)} Z" fill="${p.hairColor}"/>`;
}

function hairFront(p, g) {
  const { cx, halfW, topY } = g;
  const color = p.hairColor;
  const dark = shade(color, -0.18);

  if (p.hairStyle === 'bald') {
    return `<path d="M ${n(cx - halfW * 0.42)} ${n(topY + 30)} Q ${n(cx - halfW * 0.18)} ${n(topY + 12)} ${n(cx + halfW * 0.16)} ${n(topY + 16)}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="7" stroke-linecap="round"/>`;
  }

  if (p.hairStyle === 'mohawk') {
    const w = 19;
    return `<path d="M ${n(cx - w)} ${n(topY + 66)} C ${n(cx - w - 4)} ${n(topY - 34)} ${n(cx - 6)} ${n(topY - 52)} ${n(cx)} ${n(topY - 52)} `
      + `C ${n(cx + 6)} ${n(topY - 52)} ${n(cx + w + 4)} ${n(topY - 34)} ${n(cx + w)} ${n(topY + 66)} `
      + `Q ${n(cx)} ${n(topY + 44)} ${n(cx - w)} ${n(topY + 66)} Z" fill="${color}"/>`;
  }

  if (p.hairStyle === 'spiky') {
    const spikes = 7;
    let d = `M ${n(cx - halfW * 0.98)} ${n(topY + 78)}`;
    for (let i = 0; i <= spikes; i++) {
      const t = i / spikes;
      const x = cx - halfW * 0.98 + t * halfW * 1.96;
      const arcY = topY + 20 - Math.sin(t * Math.PI) * 26;
      if (i > 0) {
        const midX = x - (halfW * 1.96 / spikes) / 2;
        d += ` L ${n(midX)} ${n(arcY - 34)}`;
      }
      d += ` L ${n(x)} ${n(arcY + 14)}`;
    }
    d += ` Q ${n(cx)} ${n(topY + 52)} ${n(cx - halfW * 0.98)} ${n(topY + 78)} Z`;
    return `<path d="${d}" fill="${color}"/>`;
  }

  if (p.hairStyle === 'curly') {
    let circles = '';
    const count = 11;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const angle = Math.PI * (1 - t);
      const x = cx + Math.cos(angle) * halfW * 0.92;
      const y = topY + 58 - Math.sin(angle) * 62;
      const r = 19 + Math.sin(t * Math.PI) * 7;
      circles += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${i % 2 ? dark : color}"/>`;
    }
    return circles;
  }

  // Cap shared by short, long, bob and bun; the bun adds a knot on top.
  const cap = `<path d="M ${n(cx - halfW)} ${n(topY + 86)} `
    + `C ${n(cx - halfW)} ${n(topY + 4)} ${n(cx - halfW * 0.55)} ${n(topY - 8)} ${n(cx)} ${n(topY - 8)} `
    + `C ${n(cx + halfW * 0.55)} ${n(topY - 8)} ${n(cx + halfW)} ${n(topY + 4)} ${n(cx + halfW)} ${n(topY + 86)} `
    + `C ${n(cx + halfW * 0.6)} ${n(topY + 40)} ${n(cx + halfW * 0.25)} ${n(topY + 52)} ${n(cx)} ${n(topY + 46)} `
    + `C ${n(cx - halfW * 0.3)} ${n(topY + 40)} ${n(cx - halfW * 0.62)} ${n(topY + 48)} ${n(cx - halfW)} ${n(topY + 86)} Z" fill="${color}"/>`;
  if (p.hairStyle === 'bun') {
    return `<circle cx="${n(cx)}" cy="${n(topY - 22)}" r="27" fill="${dark}"/>${cap}`;
  }
  return cap;
}

function facialHair(p, g) {
  const { cx, jawY, jawHalf, chinY, mouthY, mouthHalf } = g;
  const color = p.hairColor;
  if (p.facialHair === 'beard') {
    return `<path d="M ${n(cx - jawHalf - 5)} ${n(jawY - 30)} `
      + `C ${n(cx - jawHalf - 2)} ${n(chinY - 4)} ${n(cx - jawHalf * 0.5)} ${n(chinY + 5)} ${n(cx)} ${n(chinY + 5)} `
      + `C ${n(cx + jawHalf * 0.5)} ${n(chinY + 5)} ${n(cx + jawHalf + 2)} ${n(chinY - 4)} ${n(cx + jawHalf + 5)} ${n(jawY - 30)} `
      + `C ${n(cx + jawHalf * 0.6)} ${n(mouthY + 30)} ${n(cx - jawHalf * 0.6)} ${n(mouthY + 30)} ${n(cx - jawHalf - 5)} ${n(jawY - 30)} Z" fill="${color}" fill-opacity="0.94"/>`;
  }
  if (p.facialHair === 'goatee') {
    const w = mouthHalf * 0.85;
    return `<path d="M ${n(cx - w)} ${n(mouthY + 6)} Q ${n(cx)} ${n(chinY + 4)} ${n(cx + w)} ${n(mouthY + 6)} `
      + `Q ${n(cx)} ${n(mouthY + 34)} ${n(cx - w)} ${n(mouthY + 6)} Z" fill="${color}"/>`
      + moustache(p, g);
  }
  if (p.facialHair === 'moustache') return moustache(p, g);
  return '';
}

function moustache(p, g) {
  const { cx, mouthY, mouthHalf } = g;
  const w = mouthHalf * 0.92;
  const y = mouthY - 11;
  return `<path d="M ${n(cx)} ${n(y)} Q ${n(cx - w * 0.55)} ${n(y - 9)} ${n(cx - w)} ${n(y + 3)} `
    + `Q ${n(cx - w * 0.5)} ${n(y + 7)} ${n(cx)} ${n(y + 4)} `
    + `Q ${n(cx + w * 0.5)} ${n(y + 7)} ${n(cx + w)} ${n(y + 3)} `
    + `Q ${n(cx + w * 0.55)} ${n(y - 9)} ${n(cx)} ${n(y)} Z" fill="${p.hairColor}"/>`;
}

function eye(p, g, centre) {
  const irisR = 6 * p.eyeSize;
  const irisRy = Math.min(irisR, Math.max(1.6, g.eyeRy - 0.6));
  const pupilRy = Math.min(2.8 * p.eyeSize, irisRy);
  return `<ellipse cx="${n(centre.x)}" cy="${n(centre.y)}" rx="${n(g.eyeRx)}" ry="${n(Math.max(1.8, g.eyeRy))}" fill="#ffffff"/>`
    + `<ellipse cx="${n(centre.x)}" cy="${n(centre.y)}" rx="${n(irisR)}" ry="${n(irisRy)}" fill="${p.eyeColor}"/>`
    + `<ellipse cx="${n(centre.x)}" cy="${n(centre.y)}" rx="${n(2.8 * p.eyeSize)}" ry="${n(pupilRy)}" fill="#191210"/>`
    + `<circle cx="${n(centre.x + irisR * 0.35)}" cy="${n(centre.y - irisRy * 0.4)}" r="${n(1.7 * p.eyeSize)}" fill="#ffffff"/>`
    + `<path d="M ${n(centre.x - g.eyeRx)} ${n(centre.y)} Q ${n(centre.x)} ${n(centre.y - g.eyeRy - 4)} ${n(centre.x + g.eyeRx)} ${n(centre.y)}" fill="none" stroke="#2b1d16" stroke-width="2.6" stroke-linecap="round"/>`;
}

function brow(p, g, centre, side) {
  // side: -1 left, +1 right. Positive browAngle lowers the inner end (stern).
  const innerX = centre.x - side * g.eyeRx * 0.95;
  const outerX = centre.x + side * g.eyeRx * 1.05;
  const innerY = g.browY + p.browAngle * 8;
  const outerY = g.browY - p.browAngle * 3;
  const midX = (innerX + outerX) / 2;
  const midY = Math.min(innerY, outerY) - 4;
  return `<path d="M ${n(innerX)} ${n(innerY)} Q ${n(midX)} ${n(midY)} ${n(outerX)} ${n(outerY)}" fill="none" `
    + `stroke="${shade(p.hairColor, -0.1)}" stroke-width="${n(5 * p.browThickness)}" stroke-linecap="round"/>`;
}

function glasses(p, g) {
  if (p.glasses === 'none') return '';
  const stroke = '#263238';
  const r = 22 * Math.max(0.8, p.eyeSize);
  const frame = (centre) => p.glasses === 'round'
    ? `<circle cx="${n(centre.x)}" cy="${n(centre.y)}" r="${n(r)}" fill="#ffffff" fill-opacity="0.08" stroke="${stroke}" stroke-width="3.4"/>`
    : `<rect x="${n(centre.x - r - 3)}" y="${n(centre.y - r * 0.82)}" width="${n((r + 3) * 2)}" height="${n(r * 1.64)}" rx="7" fill="#ffffff" fill-opacity="0.08" stroke="${stroke}" stroke-width="3.4"/>`;
  const bridgeY = g.eyeY - 4;
  const templeY = g.eyeY - 8;
  return frame(g.eyeLeft) + frame(g.eyeRight)
    + `<path d="M ${n(g.eyeLeft.x + r)} ${n(bridgeY)} Q ${n(g.cx)} ${n(bridgeY - 7)} ${n(g.eyeRight.x - r)} ${n(bridgeY)}" fill="none" stroke="${stroke}" stroke-width="3.4"/>`
    + `<path d="M ${n(g.eyeLeft.x - r)} ${n(templeY)} L ${n(g.cx - g.halfW)} ${n(g.earY - 8)}" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`
    + `<path d="M ${n(g.eyeRight.x + r)} ${n(templeY)} L ${n(g.cx + g.halfW)} ${n(g.earY - 8)}" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`;
}

function renderInner(input) {
  const p = validateParams(input).params;
  const g = geometry(p);
  const skinDark = shade(p.skinTone, -0.16);
  const skinLine = shade(p.skinTone, -0.34);
  const parts = [];

  if (p.background !== 'transparent') {
    parts.push(`<rect width="${SIZE}" height="${SIZE}" fill="${p.background}"/>`);
    parts.push(`<circle cx="${g.cx}" cy="196" r="158" fill="${shade(p.background, 0.22)}"/>`);
  }

  // Neck and shoulders sit behind the head; long hair falls over them.
  parts.push(`<path d="M ${n(g.cx - g.neckHalf)} ${n(g.chinY - 48)} L ${n(g.cx - g.neckHalf)} 360 `
    + `Q ${n(g.cx)} 374 ${n(g.cx + g.neckHalf)} 360 L ${n(g.cx + g.neckHalf)} ${n(g.chinY - 48)} Z" fill="${skinDark}"/>`);
  parts.push(`<path d="M 46 ${SIZE} C 54 356 118 340 ${n(g.cx - g.neckHalf - 8)} 342 `
    + `Q ${n(g.cx)} 372 ${n(g.cx + g.neckHalf + 8)} 342 C 282 340 346 356 354 ${SIZE} Z" fill="${p.shirtColor}"/>`);
  parts.push(`<path d="M ${n(g.cx - g.neckHalf - 8)} 342 Q ${n(g.cx)} 372 ${n(g.cx + g.neckHalf + 8)} 342" fill="none" stroke="${shade(p.shirtColor, -0.25)}" stroke-width="5"/>`);

  parts.push(hairBack(p, g));

  for (const side of [-1, 1]) {
    parts.push(`<ellipse cx="${n(g.cx + side * g.halfW * 0.99)}" cy="${n(g.earY)}" rx="${n(g.earRx)}" ry="${n(g.earRy)}" fill="${p.skinTone}" stroke="${skinLine}" stroke-width="2"/>`);
    parts.push(`<ellipse cx="${n(g.cx + side * g.halfW * 0.99)}" cy="${n(g.earY)}" rx="${n(g.earRx * 0.48)}" ry="${n(g.earRy * 0.55)}" fill="none" stroke="${skinLine}" stroke-width="1.8"/>`);
  }

  parts.push(`<path d="${headPath(p, g)}" fill="${p.skinTone}" stroke="${skinLine}" stroke-width="2.4"/>`);
  parts.push(facialHair(p, g));

  if (p.blush > 0) {
    for (const side of [-1, 1]) {
      parts.push(`<ellipse cx="${n(g.cx + side * g.halfW * 0.56)}" cy="${n(g.noseTipY + 16)}" rx="17" ry="9" fill="#e8836b" fill-opacity="${n(p.blush * 0.45)}"/>`);
    }
  }

  if (p.freckles > 0) {
    const count = Math.round(p.freckles * 18);
    let dots = '';
    for (let i = 0; i < count; i++) {
      const x = g.cx + Math.sin(i * 2.399963) * g.halfW * 0.5;
      const y = g.noseTipY - 6 + Math.cos(i * 1.713) * 9 + (i % 3) * 4;
      dots += `<circle cx="${n(x)}" cy="${n(y)}" r="1.7" fill="${skinLine}" fill-opacity="0.55"/>`;
    }
    parts.push(dots);
  }

  // Nose: a soft bridge line into a nostril arc.
  parts.push(`<path d="M ${n(g.cx - 3)} ${n(g.eyeY + 10)} Q ${n(g.cx + g.noseHalf * 0.4)} ${n((g.eyeY + g.noseTipY) / 2)} ${n(g.cx)} ${n(g.noseTipY - 3)}" fill="none" stroke="${skinLine}" stroke-width="2.6" stroke-linecap="round"/>`);
  parts.push(`<path d="M ${n(g.cx - g.noseHalf)} ${n(g.noseTipY - 3)} Q ${n(g.cx)} ${n(g.noseTipY + 7)} ${n(g.cx + g.noseHalf)} ${n(g.noseTipY - 3)}" fill="none" stroke="${skinLine}" stroke-width="2.8" stroke-linecap="round"/>`);
  for (const side of [-1, 1]) {
    parts.push(`<circle cx="${n(g.cx + side * g.noseHalf * 0.55)}" cy="${n(g.noseTipY + 1)}" r="1.8" fill="${skinLine}"/>`);
  }

  // Mouth, with an open cavity when mouthOpen is raised.
  const cornerY = g.mouthY - p.smile * 6;
  if (p.mouthOpen > 0.04) {
    const openRy = 3 + 15 * p.mouthOpen;
    parts.push(`<ellipse cx="${n(g.cx)}" cy="${n(g.mouthY + openRy * 0.45)}" rx="${n(g.mouthHalf * 0.58)}" ry="${n(openRy)}" fill="#6e2b26"/>`);
    parts.push(`<ellipse cx="${n(g.cx)}" cy="${n(g.mouthY + openRy * 0.95)}" rx="${n(g.mouthHalf * 0.36)}" ry="${n(openRy * 0.42)}" fill="#c46a72"/>`);
  }
  parts.push(`<path d="M ${n(g.cx - g.mouthHalf)} ${n(cornerY)} Q ${n(g.cx)} ${n(g.mouthY + p.smile * 22)} ${n(g.cx + g.mouthHalf)} ${n(cornerY)}" fill="none" stroke="${p.lipColor}" stroke-width="${n(4.6 * p.lipThickness)}" stroke-linecap="round"/>`);
  if (p.smile > 0.15 && p.mouthOpen <= 0.04) {
    parts.push(`<path d="M ${n(g.cx - g.mouthHalf * 0.55)} ${n(g.mouthY + 12 + p.smile * 8)} Q ${n(g.cx)} ${n(g.mouthY + 19 + p.smile * 8)} ${n(g.cx + g.mouthHalf * 0.55)} ${n(g.mouthY + 12 + p.smile * 8)}" fill="none" stroke="${shade(p.lipColor, 0.3)}" stroke-width="2.4" stroke-linecap="round"/>`);
  }

  parts.push(eye(p, g, g.eyeLeft));
  parts.push(eye(p, g, g.eyeRight));
  parts.push(brow(p, g, g.eyeLeft, -1));
  parts.push(brow(p, g, g.eyeRight, 1));
  parts.push(hairFront(p, g));
  parts.push(glasses(p, g));

  return parts.filter(Boolean).join('');
}

function renderSVG(input, options = {}) {
  const title = options.title === undefined ? 'HM-4 parametric avatar' : String(options.title);
  const size = Number.isFinite(options.size) && options.size > 0 ? Math.round(options.size) : SIZE;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${escapeXml(title)}">`
    + `<title>${escapeXml(title)}</title>${renderInner(input)}</svg>\n`;
}

// Grid of seeded variants as one SVG. Seeds are "<seed>-1", "<seed>-2", ...
// so any cell can be reproduced on its own with the same seed.
function batchSheet(options = {}) {
  const seed = options.seed === undefined ? 'hm4' : String(options.seed);
  const rawCount = options.count === undefined ? 12 : Number(options.count);
  if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > 60) {
    throw new RangeError('count must be an integer between 1 and 60');
  }
  const rawColumns = options.columns === undefined ? 4 : Number(options.columns);
  if (!Number.isInteger(rawColumns) || rawColumns < 1 || rawColumns > 12) {
    throw new RangeError('columns must be an integer between 1 and 12');
  }
  const cell = 200;
  const labelHeight = 24;
  const rows = Math.ceil(rawCount / rawColumns);
  const width = rawColumns * cell;
  const height = rows * (cell + labelHeight);
  const title = options.title === undefined ? `HM-4 batch sheet (${seed})` : String(options.title);

  let cells = '';
  for (let i = 0; i < rawCount; i++) {
    const cellSeed = `${seed}-${i + 1}`;
    const x = (i % rawColumns) * cell;
    const y = Math.floor(i / rawColumns) * (cell + labelHeight);
    const scale = cell / SIZE;
    cells += `<g transform="translate(${x} ${y}) scale(${scale})">${renderInner(randomParams(cellSeed))}</g>`
      + `<text x="${x + cell / 2}" y="${y + cell + 16}" font-family="system-ui, sans-serif" font-size="13" text-anchor="middle" fill="#444444">${escapeXml(cellSeed)}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">`
    + `<title>${escapeXml(title)}</title><rect width="${width}" height="${height}" fill="#ffffff"/>${cells}</svg>\n`;
}

module.exports = { SIZE, escapeXml, geometry, renderInner, renderSVG, batchSheet };
