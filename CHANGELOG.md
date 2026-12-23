# Changelog

## 1.0.0 — 2026-12-23

Initial release.

- Parameter schema with 21 numeric parameters, 3 discrete choices
  (hair style, glasses, facial hair) and 6 colours, each with ranges,
  defaults and labels.
- Validation with clamping and a per-field issue report; unknown keys are
  dropped and reported.
- Deterministic seeded character generation (mulberry32 PRNG, string seeds).
- Eight presets: classic, cheerful, stern, gentle, bold, sleepy, surprised,
  scholar.
- Blending/interpolation between two parameter sets.
- SVG renderer: front-facing stylised head computed from the parameters,
  with geometry landmarks exported for invariant testing.
- JSON recipes for exact reproduction; batch sheets of seeded variants.
- CLI (`generate`, `random`, `validate`, `blend`, `batch`, `presets`,
  `schema`, `serve`, `mcp`), local web studio with sliders, and an MCP
  stdio server. Zero dependencies, Node.js 18+.
