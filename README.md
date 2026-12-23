# HM-4

A parametric 2D avatar generator. A face is described by a small set of
numeric parameters — head width and height, jaw, chin, brow, eye spacing and
size, nose, mouth, smile, and more — plus discrete choices for hair style,
glasses and facial hair, and colours for skin, hair, eyes, lips, shirt and
background. The same parameters (or the same seed) always produce the
identical SVG, on any machine.

Zero dependencies. Node.js 18 or newer.

Inspired by [google/GNM](https://github.com/google/GNM), an open parametric
3D human head model. HM-4 takes the "controllable parameters in, head out"
idea and applies it to a lightweight, stylised 2D illustration instead; all
code and artwork here are original.

![Example avatar](examples/avatar.svg)

## Install

```sh
git clone <this-repo>
cd HM-4
npm test        # 29 tests, no dependencies to install
```

There is nothing to build. Run the CLI directly with `node bin/hm4.js`, or
`npm link` to get an `hm4` command.

## CLI

```sh
# From a preset, with overrides
node bin/hm4.js generate --preset cheerful --set smile=0.9 --out avatar.svg --recipe recipe.json

# Deterministic random character from a seed
node bin/hm4.js random --seed alice --out alice.svg

# From a parameter file (bare object or HM-4 recipe)
node bin/hm4.js generate --params examples/stern.json --out stern.svg

# Validate a parameter file: prints clamped values and every issue found
node bin/hm4.js validate examples/cheerful.json

# Blend two characters (t = 0 is A, t = 1 is B)
node bin/hm4.js blend examples/cheerful.json examples/stern.json --t 0.5 --out blend.svg

# A labelled grid of seeded variants in one SVG (seeds: crew-1, crew-2, ...)
node bin/hm4.js batch --seed crew --count 12 --columns 4 --out sheet.svg

node bin/hm4.js presets   # all presets as JSON
node bin/hm4.js schema    # full parameter schema as JSON
node bin/hm4.js serve     # web studio on http://127.0.0.1:4173/
node bin/hm4.js mcp       # MCP server over stdio
```

Without `--out`, SVG is written to stdout. Validation notes (clamped or
defaulted values) go to stderr, so stdout stays pipeable.

## Parameters

21 numeric parameters, 3 discrete choices and 6 colours. A few examples:

| Parameter | Range | Default | Effect |
|---|---|---|---|
| `headWidth` | 0.7–1.3 | 1 | Overall head width |
| `headHeight` | 0.8–1.25 | 1 | Overall head height |
| `jawWidth` | 0.55–1.25 | 0.85 | Jaw width relative to the cheeks |
| `chinLength` | 0.5–1.5 | 1 | Chin length |
| `browHeight` / `browThickness` / `browAngle` | −1–1 / 0.4–2 / −1–1 | 0 / 1 / 0 | Brow position, weight and slant (positive angle = stern) |
| `eyeSpacing` / `eyeSize` / `eyePosition` / `eyeOpen` | 0.65–1.45 / 0.55–1.7 / −1–1 / 0.15–1.2 | 1 / 1 / 0 / 1 | Eye placement, size, height and openness |
| `noseWidth` / `noseLength` | 0.55–1.7 / 0.55–1.55 | 1 / 1 | Nose size |
| `mouthWidth` / `lipThickness` / `mouthOpen` / `smile` | 0.55–1.7 / 0.4–2 / 0–1 / −1–1 | 1 / 1 / 0 / 0.3 | Mouth and expression |
| `blush` / `freckles` | 0–1 | 0 | Cheek blush and freckle density |
| `earSize` / `neckWidth` | 0.4–1.8 / 0.55–1.5 | 1 / 1 | Ears and neck |
| `hairStyle` | `short` `long` `bob` `bun` `curly` `spiky` `mohawk` `bald` | `short` | |
| `glasses` | `none` `round` `square` | `none` | |
| `facialHair` | `none` `beard` `moustache` `goatee` | `none` | |
| `skinTone` `hairColor` `eyeColor` `lipColor` `shirtColor` `background` | `#rrggbb` (`background` also accepts `transparent`) | — | |

Run `node bin/hm4.js schema` for the machine-readable version. Out-of-range
numbers are clamped, invalid choices and colours fall back to defaults, and
unknown keys are dropped — every adjustment is reported, never silent.

Presets: `classic`, `cheerful`, `stern`, `gentle`, `bold`, `sleepy`,
`surprised`, `scholar`.

## Recipes

A recipe is the portable JSON form of a character — the full parameter set
plus the seed or preset it came from:

```json
{
  "format": "hm4-recipe",
  "version": 1,
  "seed": "alice",
  "params": { "headWidth": 1.04, "smile": 0.62, "hairStyle": "bun", "...": "..." }
}
```

`generate --params recipe.json` reproduces the character exactly. Bare
parameter objects (like `examples/cheerful.json`) are accepted too.

## Blending

`blendParams(a, b, t)` interpolates numbers and colours smoothly; discrete
choices (hair style, glasses, facial hair) switch at the midpoint.
`t` outside 0–1 is clamped and reported.

## Web studio

```sh
node bin/hm4.js serve            # http://127.0.0.1:4173/
node bin/hm4.js serve --port 8080
```

Sliders, selects and colour pickers for every parameter, preset and seed
pickers, live preview, and SVG / recipe downloads. The studio binds to
127.0.0.1 by default and has no authentication — keep it local.

API (JSON): `GET /api/health`, `GET /api/schema`, `GET /api/presets`,
`POST /api/generate`, `POST /api/random`, `POST /api/validate`,
`POST /api/blend`, `POST /api/batch`.

## MCP server

```sh
node bin/hm4.js mcp
```

Stdio JSON-RPC MCP server with tools `hm4_generate`, `hm4_random`,
`hm4_validate`, `hm4_blend`, `hm4_batch` and `hm4_schema`.

## Library use

```js
const hm4 = require('./src');

const { svg, params, issues, recipe } = hm4.generate({ seed: 'alice' });
const blended = hm4.blendParams(hm4.getPreset('stern'), hm4.getPreset('cheerful'), 0.5);
const sheet = hm4.batchSheet({ seed: 'crew', count: 12, columns: 4 });
const check = hm4.validateParams({ headWidth: 99 }); // clamped, with a report
```

## Determinism

Seeded generation uses a mulberry32 PRNG fed by a string hash; rendering is
pure arithmetic on the parameters. No `Math.random`, no clock, no network.
Same input, byte-identical SVG.

## Limits

- This is a stylised 2D illustration, front-facing only — not a 3D or
  anatomical model, and not a likeness tool. It will not reproduce a real
  person's face from parameters.
- Output is SVG only. Convert with any SVG tool if you need PNG.
- The web studio's API and page serving are covered by automated tests, and
  the generated SVG has been rendered and inspected as images, but the
  studio page itself has not been visually tested in a browser.
- Extreme parameter combinations stay geometrically valid (features are kept
  inside the head outline) but can look odd; the random generator uses
  narrower bands than the schema extremes for that reason.

## License

MIT. See [LICENSE](LICENSE).
