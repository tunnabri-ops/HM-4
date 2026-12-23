'use strict';

const { PARAMS, defaults, schema } = require('./schema');
const {
  validateParams, PRESETS, presetNames, getPreset,
  randomParams, blendParams, makeRecipe, parseRecipe,
} = require('./params');
const { geometry, renderSVG, batchSheet, escapeXml } = require('./render');

// Resolve a character from any combination of preset, seed and explicit
// parameters. Explicit parameters win over preset/seed values.
function resolveParams(options = {}) {
  let base = {};
  const meta = {};
  if (options.preset !== undefined) {
    const preset = getPreset(options.preset);
    if (!preset) throw new Error(`unknown preset "${options.preset}" (known: ${presetNames().join(', ')})`);
    base = { ...preset };
    meta.preset = options.preset;
  } else if (options.seed !== undefined) {
    base = { ...randomParams(options.seed) };
    meta.seed = String(options.seed);
  }
  const merged = { ...base, ...(options.params || {}) };
  const { params, issues } = validateParams(merged);
  return { params, issues, meta };
}

function generate(options = {}) {
  const { params, issues, meta } = resolveParams(options);
  const svg = renderSVG(params, { title: options.title, size: options.size });
  return { svg, params, issues, recipe: makeRecipe(params, meta) };
}

module.exports = {
  PARAMS, defaults, schema,
  validateParams, PRESETS, presetNames, getPreset,
  randomParams, blendParams, makeRecipe, parseRecipe,
  geometry, renderSVG, batchSheet, escapeXml,
  resolveParams, generate,
};
