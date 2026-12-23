# HM-4 skill

Generate deterministic parametric 2D avatars (SVG) from numeric parameters,
presets or seeds. Zero dependencies, Node.js 18+.

## When to use

- Placeholder/profile avatars, character sheets, or test fixtures that need
  stable, reproducible faces.
- Exploring a face design space: sweep or blend parameters and compare SVGs.
- Anywhere a seed should map to the same character every time (user IDs,
  usernames, room codes).

## How

CLI (from the repo root):

```sh
node bin/hm4.js random --seed alice --out alice.svg --recipe alice.json
node bin/hm4.js generate --preset cheerful --set smile=0.9 --out avatar.svg
node bin/hm4.js generate --params recipe.json --out avatar.svg
node bin/hm4.js blend a.json b.json --t 0.5 --out blend.svg
node bin/hm4.js batch --seed crew --count 12 --columns 4 --out sheet.svg
node bin/hm4.js validate params.json
node bin/hm4.js schema
node bin/hm4.js serve        # studio at http://127.0.0.1:4173/
node bin/hm4.js mcp          # MCP stdio server
```

Library:

```js
const hm4 = require('./src');
hm4.generate({ seed: 'alice' });                 // { svg, params, issues, recipe }
hm4.generate({ preset: 'stern', params: { smile: 0 } });
hm4.validateParams({ headWidth: 99 });           // clamped params + issue report
hm4.blendParams(a, b, 0.5);                      // interpolated parameter set
hm4.batchSheet({ seed: 'crew', count: 12 });     // one SVG grid, seeds crew-1...
hm4.schema();                                    // ranges, defaults, options
```

MCP tools: `hm4_generate`, `hm4_random`, `hm4_validate`, `hm4_blend`,
`hm4_batch`, `hm4_schema`.

## Rules of thumb

- Always keep the recipe JSON next to a generated SVG; it reproduces the
  character exactly.
- Check `issues` after validation — out-of-range values are clamped and
  invalid choices defaulted, and the report says what changed.
- Discrete choices switch at the blend midpoint; numbers and colours blend
  smoothly.
- Output is a stylised front-facing 2D illustration, not a 3D/anatomical
  model and not a likeness of any real person.
