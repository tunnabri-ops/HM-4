'use strict';

const {
  PARAMS, defaults,
  SKIN_TONES, HAIR_COLORS, EYE_COLORS, SHIRT_COLORS, BACKGROUNDS,
} = require('./schema');
const { isHexColor, normalizeHex, lerpColor } = require('./color');
const { createRng } = require('./rng');

const round4 = (n) => Math.round(n * 10000) / 10000;

// Validate an arbitrary input object against the schema. Numeric values are
// clamped into range, invalid enums/colours fall back to the default, and
// unknown keys are dropped. Every change is listed in `issues` so callers
// can show exactly what was adjusted instead of failing silently.
function validateParams(input) {
  const issues = [];
  const params = defaults();

  if (input === undefined || input === null) {
    return { params, issues, valid: true };
  }
  if (typeof input !== 'object' || Array.isArray(input)) {
    issues.push({ field: null, type: 'type', message: 'parameters must be a JSON object' });
    return { params, issues, valid: false };
  }

  for (const key of Object.keys(input)) {
    if (!Object.prototype.hasOwnProperty.call(PARAMS, key)) {
      issues.push({ field: key, type: 'unknown', message: `unknown parameter "${key}" was dropped`, from: input[key] });
    }
  }

  for (const [name, spec] of Object.entries(PARAMS)) {
    if (!Object.prototype.hasOwnProperty.call(input, name)) continue;
    const value = input[name];

    if (spec.type === 'number') {
      const num = typeof value === 'number' ? value
        : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
      if (!Number.isFinite(num)) {
        issues.push({ field: name, type: 'invalid', message: `${name} must be a finite number; default ${spec.default} used`, from: value, to: spec.default });
        continue;
      }
      const clamped = Math.min(spec.max, Math.max(spec.min, num));
      if (clamped !== num) {
        issues.push({ field: name, type: 'clamped', message: `${name} ${num} clamped to ${clamped} (range ${spec.min} to ${spec.max})`, from: num, to: clamped });
      }
      params[name] = round4(clamped);
    } else if (spec.type === 'enum') {
      if (spec.options.includes(value)) {
        params[name] = value;
      } else {
        issues.push({ field: name, type: 'invalid', message: `${name} must be one of ${spec.options.join(', ')}; default "${spec.default}" used`, from: value, to: spec.default });
      }
    } else if (spec.type === 'color') {
      if (spec.allowTransparent && value === 'transparent') {
        params[name] = 'transparent';
      } else if (isHexColor(value)) {
        params[name] = normalizeHex(value);
      } else {
        issues.push({ field: name, type: 'invalid', message: `${name} must be a #rrggbb colour${spec.allowTransparent ? ' or "transparent"' : ''}; default ${spec.default} used`, from: value, to: spec.default });
      }
    }
  }

  return { params, issues, valid: issues.length === 0 };
}

const PRESETS = {
  classic: {},
  cheerful: {
    smile: 0.85, browHeight: 0.35, blush: 0.55, eyeSize: 1.1,
    hairStyle: 'curly', hairColor: '#6b4423', skinTone: '#f5c99b',
    shirtColor: '#c2a13d', background: '#fdf6e3',
  },
  stern: {
    smile: -0.55, browAngle: 0.8, browHeight: -0.4, browThickness: 1.5,
    jawWidth: 1.05, eyeOpen: 0.8, hairStyle: 'short', hairColor: '#1c1512',
    skinTone: '#d19a66', facialHair: 'beard', shirtColor: '#37474f',
    background: '#dce8f2',
  },
  gentle: {
    smile: 0.45, eyeSize: 1.15, headWidth: 0.95, jawWidth: 0.7,
    blush: 0.35, hairStyle: 'long', hairColor: '#3b2a20',
    skinTone: '#ffe0bd', lipColor: '#c46a72', shirtColor: '#8f3e4a',
    background: '#f2dce4',
  },
  bold: {
    smile: 0.2, browThickness: 1.4, jawWidth: 1.1, neckWidth: 1.25,
    hairStyle: 'mohawk', hairColor: '#2e4a7c', skinTone: '#a96b3f',
    glasses: 'square', shirtColor: '#3f7c5a', background: '#e6f2dc',
    freckles: 0.4,
  },
  sleepy: {
    smile: 0.1, eyeOpen: 0.25, browHeight: -0.2, mouthOpen: 0.35,
    hairStyle: 'bun', hairColor: '#a9743f', skinTone: '#e8b48c',
    shirtColor: '#5a4a8f', background: '#e8e2f2',
  },
  surprised: {
    smile: 0.05, mouthOpen: 0.8, eyeSize: 1.35, browHeight: 0.8,
    browAngle: -0.3, hairStyle: 'spiky', hairColor: '#8c3b2e',
    skinTone: '#f5c99b', shirtColor: '#a85b2a', background: '#dce8f2',
  },
  scholar: {
    smile: 0.25, glasses: 'round', hairStyle: 'bob', hairColor: '#b0b0b0',
    skinTone: '#d19a66', eyeColor: '#33506e', facialHair: 'goatee',
    shirtColor: '#3e6b8f', background: '#f2e8d5', noseLength: 1.15,
  },
};

function presetNames() {
  return Object.keys(PRESETS);
}

function getPreset(name) {
  if (!Object.prototype.hasOwnProperty.call(PRESETS, name)) return null;
  return validateParams(PRESETS[name]).params;
}

// Ranges used for random characters are narrower than the schema extremes so
// generated faces stay plausible; expression parameters get their own bands.
const RANDOM_BANDS = {
  smile: [-0.5, 0.9],
  browAngle: [-0.6, 0.6],
  browHeight: [-0.6, 0.7],
  eyePosition: [-0.5, 0.5],
  eyeOpen: [0.7, 1.1],
  mouthOpen: [0, 0.25],
  blush: [0, 0.6],
  freckles: [0, 0.7],
};

function randomParams(seed) {
  const rng = createRng(seed === undefined ? 'hm4' : seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const params = {};

  for (const [name, spec] of Object.entries(PARAMS)) {
    if (spec.type === 'number') {
      const band = RANDOM_BANDS[name];
      const lo = band ? band[0] : spec.min + (spec.max - spec.min) * 0.12;
      const hi = band ? band[1] : spec.max - (spec.max - spec.min) * 0.12;
      // Average of two draws keeps values away from the extremes.
      const t = (rng() + rng()) / 2;
      params[name] = round4(lo + (hi - lo) * t);
    } else if (spec.type === 'enum') {
      params[name] = pick(spec.options);
    }
  }

  params.skinTone = pick(SKIN_TONES);
  params.hairColor = pick(HAIR_COLORS);
  params.eyeColor = pick(EYE_COLORS);
  params.lipColor = pick(['#b65c4e', '#c46a72', '#9c4a3c', '#a85b6b', '#8c4638']);
  params.shirtColor = pick(SHIRT_COLORS);
  params.background = pick(BACKGROUNDS);

  return validateParams(params).params;
}

// Interpolate two parameter sets. Numbers and colours blend smoothly;
// discrete choices (hair style, glasses, facial hair) switch at the midpoint.
function blendParams(a, b, t) {
  const rawT = typeof t === 'number' && Number.isFinite(t) ? t : 0.5;
  const clampedT = Math.min(1, Math.max(0, rawT));
  const pa = validateParams(a).params;
  const pb = validateParams(b).params;
  const out = {};

  for (const [name, spec] of Object.entries(PARAMS)) {
    if (spec.type === 'number') {
      out[name] = round4(pa[name] + (pb[name] - pa[name]) * clampedT);
    } else if (spec.type === 'color') {
      if (pa[name] === 'transparent' || pb[name] === 'transparent') {
        out[name] = clampedT < 0.5 ? pa[name] : pb[name];
      } else {
        out[name] = lerpColor(pa[name], pb[name], clampedT);
      }
    } else {
      out[name] = clampedT < 0.5 ? pa[name] : pb[name];
    }
  }

  return { params: out, t: clampedT, clamped: clampedT !== rawT };
}

// A recipe is the portable JSON form of a character: parameters plus the
// seed/preset they came from, when known.
function makeRecipe(params, meta = {}) {
  const recipe = { format: 'hm4-recipe', version: 1, params: validateParams(params).params };
  if (meta.seed !== undefined) recipe.seed = String(meta.seed);
  if (meta.preset !== undefined) recipe.preset = String(meta.preset);
  return recipe;
}

function parseRecipe(data) {
  const obj = typeof data === 'string' ? JSON.parse(data) : data;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error('recipe must be a JSON object');
  }
  // Accept either a full recipe or a bare parameter object.
  const rawParams = obj.params && typeof obj.params === 'object' ? obj.params : obj;
  const { params, issues } = validateParams(rawParams);
  return {
    params,
    issues,
    seed: obj.seed !== undefined ? String(obj.seed) : undefined,
    preset: obj.preset !== undefined ? String(obj.preset) : undefined,
  };
}

module.exports = {
  validateParams, PRESETS, presetNames, getPreset,
  randomParams, blendParams, makeRecipe, parseRecipe,
};
