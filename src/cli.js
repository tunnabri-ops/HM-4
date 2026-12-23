'use strict';

const fs = require('node:fs');
const {
  schema, presetNames, getPreset, validateParams, randomParams,
  blendParams, parseRecipe, generate, batchSheet,
} = require('./index');
const { serve } = require('./server');
const { startMcp } = require('./mcp');

const HELP = `HM-4 — parametric 2D avatar generator

Usage:
  hm4 generate [--preset NAME] [--seed SEED] [--params FILE] [--set key=value ...]
               [--out avatar.svg] [--recipe recipe.json] [--title TEXT]
  hm4 random --seed SEED [--out avatar.svg] [--recipe recipe.json]
  hm4 validate FILE.json
  hm4 blend A.json B.json [--t 0.5] [--out avatar.svg] [--recipe recipe.json]
  hm4 batch [--seed SEED] [--count 12] [--columns 4] [--out sheet.svg]
  hm4 presets
  hm4 schema
  hm4 serve [--port 4173] [--host 127.0.0.1]
  hm4 mcp
  hm4 help

Without --out, SVG is written to stdout. Parameter files may be a bare
parameter object or an HM-4 recipe (see examples/). --set accepts numbers,
enum values and #rrggbb colours, e.g. --set smile=0.8 --set hairStyle=bun.
`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const sets = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--set') {
      if (i + 1 >= argv.length) throw new Error('--set needs a key=value argument');
      sets.push(argv[++i]);
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = argv[++i];
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags, sets };
}

function parseSets(sets) {
  const params = {};
  for (const entry of sets) {
    const eq = entry.indexOf('=');
    if (eq < 1) throw new Error(`--set expects key=value, got "${entry}"`);
    const key = entry.slice(0, eq).trim();
    const raw = entry.slice(eq + 1).trim();
    params[key] = raw !== '' && Number.isFinite(Number(raw)) && !raw.startsWith('#') ? Number(raw) : raw;
  }
  return params;
}

function readParamsFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    throw new Error(`cannot read file: ${file}`);
  }
  try {
    return parseRecipe(text);
  } catch (error) {
    throw new Error(`invalid JSON in ${file}: ${error.message}`);
  }
}

function writeOut(flags, svg, recipe, io) {
  if (flags.out) {
    fs.writeFileSync(flags.out, svg);
    io.stderr(`wrote ${flags.out}\n`);
  } else {
    io.stdout(svg);
  }
  if (flags.recipe) {
    if (!recipe) throw new Error('--recipe is not available for this command');
    fs.writeFileSync(flags.recipe, `${JSON.stringify(recipe, null, 2)}\n`);
    io.stderr(`wrote ${flags.recipe}\n`);
  }
}

function reportIssues(issues, io) {
  for (const issue of issues) io.stderr(`note: ${issue.message}\n`);
}

async function run(argv, io = { stdout: (s) => process.stdout.write(s), stderr: (s) => process.stderr.write(s) }) {
  const [command, ...rest] = argv;
  const { positional, flags, sets } = parseArgs(rest);

  switch (command) {
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      io.stdout(HELP);
      return 0;

    case 'generate': {
      let fileParams = {};
      if (flags.params) {
        const parsed = readParamsFile(flags.params);
        fileParams = parsed.params;
        reportIssues(parsed.issues, io);
      }
      const result = generate({
        preset: flags.preset,
        seed: flags.seed,
        params: { ...fileParams, ...parseSets(sets) },
        title: flags.title,
      });
      reportIssues(result.issues, io);
      writeOut(flags, result.svg, result.recipe, io);
      return 0;
    }

    case 'random': {
      const seed = flags.seed === undefined ? 'hm4' : String(flags.seed);
      const result = generate({ seed, params: parseSets(sets), title: flags.title });
      reportIssues(result.issues, io);
      writeOut(flags, result.svg, result.recipe, io);
      return 0;
    }

    case 'validate': {
      if (!positional[0]) throw new Error('validate needs a JSON file');
      const parsed = readParamsFile(positional[0]);
      const result = validateParams(parsed.params);
      io.stdout(`${JSON.stringify({ valid: parsed.issues.length === 0, issues: parsed.issues, params: result.params }, null, 2)}\n`);
      return parsed.issues.length === 0 ? 0 : 1;
    }

    case 'blend': {
      if (positional.length < 2) throw new Error('blend needs two JSON files: hm4 blend A.json B.json');
      const a = readParamsFile(positional[0]);
      const b = readParamsFile(positional[1]);
      reportIssues([...a.issues, ...b.issues], io);
      const t = flags.t === undefined ? 0.5 : Number(flags.t);
      if (!Number.isFinite(t)) throw new Error('--t must be a number between 0 and 1');
      const blended = blendParams(a.params, b.params, t);
      if (blended.clamped) io.stderr(`note: t ${t} clamped to ${blended.t}\n`);
      const result = generate({ params: blended.params, title: flags.title });
      writeOut(flags, result.svg, result.recipe, io);
      return 0;
    }

    case 'batch': {
      const svg = batchSheet({
        seed: flags.seed === undefined ? 'hm4' : String(flags.seed),
        count: flags.count === undefined ? 12 : Number(flags.count),
        columns: flags.columns === undefined ? 4 : Number(flags.columns),
        title: flags.title,
      });
      writeOut(flags, svg, null, io);
      return 0;
    }

    case 'presets': {
      const out = Object.fromEntries(presetNames().map((name) => [name, getPreset(name)]));
      io.stdout(`${JSON.stringify(out, null, 2)}\n`);
      return 0;
    }

    case 'schema':
      io.stdout(`${JSON.stringify(schema(), null, 2)}\n`);
      return 0;

    case 'serve': {
      const port = flags.port === undefined ? 4173 : Number(flags.port);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('--port must be an integer between 0 and 65535');
      const host = flags.host === undefined ? '127.0.0.1' : String(flags.host);
      const server = await serve({ port, host });
      const address = server.address();
      io.stderr(`HM-4 studio at http://${host}:${address.port}/ (Ctrl+C to stop)\n`);
      return 0;
    }

    case 'mcp':
      startMcp();
      return 0;

    default:
      io.stderr(`unknown command: ${command}\n\n${HELP}`);
      return 2;
  }
}

module.exports = { run, parseArgs, parseSets, HELP };
