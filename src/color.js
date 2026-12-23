'use strict';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isHexColor(value) {
  return typeof value === 'string' && HEX_RE.test(value);
}

function parseHex(value) {
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  };
}

function toHex({ r, g, b }) {
  const part = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

function normalizeHex(value) {
  return toHex(parseHex(value));
}

// amount > 0 lightens toward white, amount < 0 darkens toward black.
function shade(value, amount) {
  const c = parseHex(value);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.min(1, Math.abs(amount));
  return toHex({
    r: c.r + (target - c.r) * t,
    g: c.g + (target - c.g) * t,
    b: c.b + (target - c.b) * t,
  });
}

function lerpColor(a, b, t) {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

module.exports = { isHexColor, parseHex, toHex, normalizeHex, shade, lerpColor };
