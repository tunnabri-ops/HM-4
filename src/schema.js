'use strict';

// Single source of truth for every parameter the generator understands.
// Numeric parameters are clamped to [min, max]; enum and colour parameters
// fall back to their default when given an invalid value.

const HAIR_STYLES = ['short', 'long', 'bob', 'bun', 'curly', 'spiky', 'mohawk', 'bald'];
const GLASSES = ['none', 'round', 'square'];
const FACIAL_HAIR = ['none', 'beard', 'moustache', 'goatee'];

const PARAMS = {
  headWidth:     { type: 'number', label: 'Head width',     min: 0.7,  max: 1.3,  step: 0.01, default: 1 },
  headHeight:    { type: 'number', label: 'Head height',    min: 0.8,  max: 1.25, step: 0.01, default: 1 },
  jawWidth:      { type: 'number', label: 'Jaw width',      min: 0.55, max: 1.25, step: 0.01, default: 0.85 },
  chinLength:    { type: 'number', label: 'Chin length',    min: 0.5,  max: 1.5,  step: 0.01, default: 1 },
  earSize:       { type: 'number', label: 'Ear size',       min: 0.4,  max: 1.8,  step: 0.01, default: 1 },
  neckWidth:     { type: 'number', label: 'Neck width',     min: 0.55, max: 1.5,  step: 0.01, default: 1 },
  browHeight:    { type: 'number', label: 'Brow height',    min: -1,   max: 1,    step: 0.01, default: 0 },
  browThickness: { type: 'number', label: 'Brow thickness', min: 0.4,  max: 2,    step: 0.01, default: 1 },
  browAngle:     { type: 'number', label: 'Brow angle',     min: -1,   max: 1,    step: 0.01, default: 0 },
  eyeSpacing:    { type: 'number', label: 'Eye spacing',    min: 0.65, max: 1.45, step: 0.01, default: 1 },
  eyeSize:       { type: 'number', label: 'Eye size',       min: 0.55, max: 1.7,  step: 0.01, default: 1 },
  eyePosition:   { type: 'number', label: 'Eye position',   min: -1,   max: 1,    step: 0.01, default: 0 },
  eyeOpen:       { type: 'number', label: 'Eye openness',   min: 0.15, max: 1.2,  step: 0.01, default: 1 },
  noseWidth:     { type: 'number', label: 'Nose width',     min: 0.55, max: 1.7,  step: 0.01, default: 1 },
  noseLength:    { type: 'number', label: 'Nose length',    min: 0.55, max: 1.55, step: 0.01, default: 1 },
  mouthWidth:    { type: 'number', label: 'Mouth width',    min: 0.55, max: 1.7,  step: 0.01, default: 1 },
  lipThickness:  { type: 'number', label: 'Lip thickness',  min: 0.4,  max: 2,    step: 0.01, default: 1 },
  mouthOpen:     { type: 'number', label: 'Mouth open',     min: 0,    max: 1,    step: 0.01, default: 0 },
  smile:         { type: 'number', label: 'Smile',          min: -1,   max: 1,    step: 0.01, default: 0.3 },
  blush:         { type: 'number', label: 'Blush',          min: 0,    max: 1,    step: 0.01, default: 0 },
  freckles:      { type: 'number', label: 'Freckles',       min: 0,    max: 1,    step: 0.01, default: 0 },
  hairStyle:     { type: 'enum',   label: 'Hair style',     options: HAIR_STYLES, default: 'short' },
  glasses:       { type: 'enum',   label: 'Glasses',        options: GLASSES, default: 'none' },
  facialHair:    { type: 'enum',   label: 'Facial hair',    options: FACIAL_HAIR, default: 'none' },
  skinTone:      { type: 'color',  label: 'Skin tone',      default: '#e8b48c' },
  hairColor:     { type: 'color',  label: 'Hair colour',    default: '#3b2a20' },
  eyeColor:      { type: 'color',  label: 'Eye colour',     default: '#4a3220' },
  lipColor:      { type: 'color',  label: 'Lip colour',     default: '#b65c4e' },
  shirtColor:    { type: 'color',  label: 'Shirt colour',   default: '#3e6b8f' },
  background:    { type: 'color',  label: 'Background',     default: '#f2e8d5', allowTransparent: true },
};

const SKIN_TONES = ['#ffe0bd', '#f5c99b', '#e8b48c', '#d19a66', '#a96b3f', '#7c4a26', '#54331c'];
const HAIR_COLORS = ['#1c1512', '#3b2a20', '#6b4423', '#a9743f', '#d9b26a', '#b0b0b0', '#8c3b2e', '#2e4a7c', '#3f7c4a', '#7c3a6b'];
const EYE_COLORS = ['#2e1c10', '#4a3220', '#6b4a2a', '#3f5a3a', '#33506e', '#5a6e7c', '#7c5a2e'];
const SHIRT_COLORS = ['#3e6b8f', '#8f3e4a', '#3f7c5a', '#c2a13d', '#5a4a8f', '#37474f', '#a85b2a', '#e8e0d0'];
const BACKGROUNDS = ['#f2e8d5', '#dce8f2', '#e6f2dc', '#f2dce4', '#e8e2f2', '#fdf6e3', '#d8e6e2', 'transparent'];

function defaults() {
  const out = {};
  for (const [name, spec] of Object.entries(PARAMS)) out[name] = spec.default;
  return out;
}

function schema() {
  return {
    version: 1,
    parameters: Object.fromEntries(
      Object.entries(PARAMS).map(([name, spec]) => [name, { ...spec }]),
    ),
  };
}

module.exports = {
  PARAMS, HAIR_STYLES, GLASSES, FACIAL_HAIR,
  SKIN_TONES, HAIR_COLORS, EYE_COLORS, SHIRT_COLORS, BACKGROUNDS,
  defaults, schema,
};
