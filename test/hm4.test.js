'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const hm4 = require('../src/index');
const { handleMessage, TOOLS } = require('../src/mcp');
const { run, parseSets } = require('../src/cli');
const { serve } = require('../src/server');

test('defaults are complete and valid', () => {
  const params = hm4.defaults();
  assert.equal(Object.keys(params).length, Object.keys(hm4.PARAMS).length);
  const { issues, valid } = hm4.validateParams(params);
  assert.equal(valid, true);
  assert.deepEqual(issues, []);
});

test('empty input yields defaults with no issues', () => {
  for (const input of [undefined, null, {}]) {
    const { params, issues } = hm4.validateParams(input);
    assert.deepEqual(params, hm4.defaults());
    assert.deepEqual(issues, []);
  }
});

test('numeric parameters are clamped and reported', () => {
  const { params, issues, valid } = hm4.validateParams({ headWidth: 5, smile: -9 });
  assert.equal(params.headWidth, hm4.PARAMS.headWidth.max);
  assert.equal(params.smile, hm4.PARAMS.smile.min);
  assert.equal(valid, false);
  assert.equal(issues.filter((i) => i.type === 'clamped').length, 2);
  const head = issues.find((i) => i.field === 'headWidth');
  assert.equal(head.from, 5);
  assert.equal(head.to, hm4.PARAMS.headWidth.max);
});

test('invalid enum, colour and number fall back to defaults with a report', () => {
  const { params, issues } = hm4.validateParams({
    hairStyle: 'afro', skinTone: 'red', eyeSize: 'big', glasses: 3,
  });
  assert.equal(params.hairStyle, 'short');
  assert.equal(params.skinTone, hm4.defaults().skinTone);
  assert.equal(params.eyeSize, 1);
  assert.equal(params.glasses, 'none');
  assert.equal(issues.filter((i) => i.type === 'invalid').length, 4);
});

test('unknown keys are dropped and reported; non-object input is rejected', () => {
  const { params, issues } = hm4.validateParams({ smile: 0.5, wings: true });
  assert.equal(params.smile, 0.5);
  assert.equal('wings' in params, false);
  assert.equal(issues[0].type, 'unknown');

  const bad = hm4.validateParams([1, 2, 3]);
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.params, hm4.defaults());
});

test('numeric strings are accepted and colours normalised', () => {
  const { params, issues } = hm4.validateParams({ smile: '0.75', hairColor: '#AABBCC' });
  assert.equal(params.smile, 0.75);
  assert.equal(params.hairColor, '#aabbcc');
  assert.deepEqual(issues, []);
});

test('transparent background is allowed only where the schema permits it', () => {
  assert.equal(hm4.validateParams({ background: 'transparent' }).params.background, 'transparent');
  const { params, issues } = hm4.validateParams({ skinTone: 'transparent' });
  assert.equal(params.skinTone, hm4.defaults().skinTone);
  assert.equal(issues.length, 1);
});

test('seeded random characters are deterministic', () => {
  assert.deepEqual(hm4.randomParams('alice'), hm4.randomParams('alice'));
  assert.notDeepEqual(hm4.randomParams('alice'), hm4.randomParams('bob'));
  assert.equal(hm4.generate({ seed: 'alice' }).svg, hm4.generate({ seed: 'alice' }).svg);
});

test('random parameters always satisfy the schema', () => {
  for (let i = 0; i < 200; i++) {
    const params = hm4.randomParams(`seed-${i}`);
    assert.equal(hm4.validateParams(params).valid, true, `seed-${i}`);
  }
});

test('rendering is deterministic for identical parameters', () => {
  const params = { ...hm4.getPreset('cheerful'), smile: 0.42 };
  assert.equal(hm4.renderSVG(params), hm4.renderSVG({ ...params }));
});

test('every preset is valid and renders a distinct face', () => {
  const svgs = new Set();
  for (const name of hm4.presetNames()) {
    const params = hm4.getPreset(name);
    assert.ok(params, name);
    assert.equal(hm4.validateParams(params).valid, true, name);
    svgs.add(hm4.renderSVG(params));
  }
  assert.equal(svgs.size, hm4.presetNames().length);
  assert.equal(hm4.getPreset('nope'), null);
});

test('blend midpoint averages numbers and colours', () => {
  const { params, t, clamped } = hm4.blendParams(
    { smile: -1, headWidth: 0.8, hairColor: '#000000' },
    { smile: 1, headWidth: 1.2, hairColor: '#ffffff' },
    0.5,
  );
  assert.equal(t, 0.5);
  assert.equal(clamped, false);
  assert.equal(params.smile, 0);
  assert.equal(params.headWidth, 1);
  assert.equal(params.hairColor, '#808080');
});

test('blend endpoints reproduce the inputs and t is clamped', () => {
  const a = hm4.getPreset('stern');
  const b = hm4.getPreset('cheerful');
  assert.deepEqual(hm4.blendParams(a, b, 0).params, a);
  assert.deepEqual(hm4.blendParams(a, b, 1).params, b);
  const over = hm4.blendParams(a, b, 7);
  assert.equal(over.t, 1);
  assert.equal(over.clamped, true);
  assert.deepEqual(over.params, b);
});

test('discrete choices switch at the blend midpoint', () => {
  const a = { hairStyle: 'bald', glasses: 'none' };
  const b = { hairStyle: 'mohawk', glasses: 'round' };
  assert.equal(hm4.blendParams(a, b, 0.49).params.hairStyle, 'bald');
  assert.equal(hm4.blendParams(a, b, 0.5).params.hairStyle, 'mohawk');
  assert.equal(hm4.blendParams(a, b, 0.5).params.glasses, 'round');
});

test('SVG output is a single well-formed document with a viewBox', () => {
  const svg = hm4.renderSVG(hm4.defaults());
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.trimEnd().endsWith('</svg>'));
  assert.match(svg, /viewBox="0 0 400 400"/);
  // No unescaped ampersands outside entities.
  assert.equal(/&(?!(amp|lt|gt|quot|apos);)/.test(svg), false);
  // Balanced tags for the elements we emit.
  for (const tag of ['svg', 'title', 'g']) {
    const open = (svg.match(new RegExp(`<${tag}[ >]`, 'g')) || []).length;
    const close = (svg.match(new RegExp(`</${tag}>`, 'g')) || []).length;
    assert.equal(open, close, tag);
  }
});

test('titles are XML-escaped', () => {
  const svg = hm4.renderSVG({}, { title: 'A <b> & "quoted" \'face\'' });
  assert.ok(svg.includes('A &lt;b&gt; &amp; &quot;quoted&quot; &apos;face&apos;'));
  assert.equal(svg.includes('<b>'), false);
  assert.equal(hm4.escapeXml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});

test('face geometry invariants hold for presets and random seeds', () => {
  const cases = [
    ...hm4.presetNames().map((name) => hm4.getPreset(name)),
    ...Array.from({ length: 60 }, (_, i) => hm4.randomParams(`geo-${i}`)),
  ];
  for (const params of cases) {
    const g = hm4.geometry(params);
    assert.ok(g.topY < g.browY, 'brow below hairline');
    assert.ok(g.browY < g.eyeY, 'brow above eyes');
    assert.ok(g.eyeY < g.noseTipY, 'nose below eyes');
    assert.ok(g.noseTipY < g.mouthY, 'mouth below nose');
    assert.ok(g.mouthY < g.chinY, 'mouth above chin');
    assert.ok(g.eyeLeft.x < g.cx && g.eyeRight.x > g.cx, 'eyes either side of centre');
    assert.ok(g.eyeRight.x + g.eyeRx <= g.cx + g.halfW, 'right eye inside head');
    assert.ok(g.eyeLeft.x - g.eyeRx >= g.cx - g.halfW, 'left eye inside head');
    assert.ok(g.cx - g.mouthHalf >= g.cx - g.halfW, 'mouth inside head');
    assert.ok(g.topY >= 0 && g.chinY <= 400, 'head inside canvas');
  }
});

test('geometry invariants survive extreme parameter combinations', () => {
  const extremes = {};
  for (const [name, spec] of Object.entries(hm4.PARAMS)) {
    if (spec.type === 'number') extremes[name] = spec.max;
  }
  const g = hm4.geometry(extremes);
  assert.ok(g.eyeY < g.noseTipY && g.noseTipY < g.mouthY && g.mouthY < g.chinY);
  assert.ok(g.eyeRight.x + g.eyeRx <= g.cx + g.halfW + 0.001);
  assert.ok(hm4.renderSVG(extremes).includes('</svg>'));

  const mins = {};
  for (const [name, spec] of Object.entries(hm4.PARAMS)) {
    if (spec.type === 'number') mins[name] = spec.min;
  }
  const g2 = hm4.geometry(mins);
  assert.ok(g2.browY < g2.eyeY && g2.eyeY < g2.noseTipY && g2.noseTipY < g2.mouthY);
  assert.ok(hm4.renderSVG(mins).includes('</svg>'));
});

test('every hair style, glasses and facial hair option renders', () => {
  for (const hairStyle of hm4.PARAMS.hairStyle.options) {
    assert.ok(hm4.renderSVG({ hairStyle }).length > 500, hairStyle);
  }
  for (const glasses of hm4.PARAMS.glasses.options) {
    assert.ok(hm4.renderSVG({ glasses }).includes('</svg>'), glasses);
  }
  for (const facialHair of hm4.PARAMS.facialHair.options) {
    assert.ok(hm4.renderSVG({ facialHair }).includes('</svg>'), facialHair);
  }
  // Bald and mohawk must actually differ from the default cap.
  assert.notEqual(hm4.renderSVG({ hairStyle: 'bald' }), hm4.renderSVG({ hairStyle: 'short' }));
  assert.notEqual(hm4.renderSVG({ hairStyle: 'mohawk' }), hm4.renderSVG({ hairStyle: 'short' }));
});

test('transparent background omits the backdrop', () => {
  assert.equal(hm4.renderSVG({ background: 'transparent' }).includes('<rect width="400"'), false);
  assert.ok(hm4.renderSVG({}).includes('<rect width="400"'));
});

test('recipe round-trips through JSON', () => {
  const { recipe, params } = hm4.generate({ seed: 'round-trip' });
  const parsed = hm4.parseRecipe(JSON.stringify(recipe));
  assert.deepEqual(parsed.params, params);
  assert.equal(parsed.seed, 'round-trip');
  assert.deepEqual(parsed.issues, []);
  // Bare parameter objects are accepted too.
  assert.equal(hm4.parseRecipe({ smile: 0.9 }).params.smile, 0.9);
  assert.throws(() => hm4.parseRecipe('"nope"'), /JSON object/);
});

test('batch sheet is deterministic, labelled and sized to the grid', () => {
  const sheet = hm4.batchSheet({ seed: 'crew', count: 6, columns: 3 });
  assert.equal(sheet, hm4.batchSheet({ seed: 'crew', count: 6, columns: 3 }));
  assert.match(sheet, /viewBox="0 0 600 448"/);
  for (let i = 1; i <= 6; i++) assert.ok(sheet.includes(`crew-${i}`), `crew-${i}`);
  assert.throws(() => hm4.batchSheet({ count: 0 }), RangeError);
  assert.throws(() => hm4.batchSheet({ count: 61 }), RangeError);
  assert.throws(() => hm4.batchSheet({ columns: 0 }), RangeError);
});

test('generate resolves preset, seed and overrides in order', () => {
  const fromPreset = hm4.generate({ preset: 'cheerful', params: { smile: -0.2 } });
  assert.equal(fromPreset.params.smile, -0.2);
  assert.equal(fromPreset.params.hairStyle, 'curly');
  assert.equal(fromPreset.recipe.preset, 'cheerful');
  assert.throws(() => hm4.generate({ preset: 'nope' }), /unknown preset/);
});

test('schema describes every parameter with ranges or options', () => {
  const { parameters } = hm4.schema();
  for (const [name, spec] of Object.entries(parameters)) {
    assert.ok(spec.label, name);
    if (spec.type === 'number') assert.ok(spec.min < spec.max, name);
    if (spec.type === 'enum') assert.ok(spec.options.includes(spec.default), name);
  }
});

test('CLI generate writes an SVG file and a recipe', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hm4-'));
  const out = path.join(dir, 'avatar.svg');
  const recipeFile = path.join(dir, 'recipe.json');
  let stderr = '';
  const code = await run(
    ['generate', '--seed', 'cli-test', '--set', 'smile=0.9', '--out', out, '--recipe', recipeFile],
    { stdout: () => {}, stderr: (s) => { stderr += s; } },
  );
  assert.equal(code, 0);
  assert.ok(fs.readFileSync(out, 'utf8').includes('<svg '));
  const recipe = JSON.parse(fs.readFileSync(recipeFile, 'utf8'));
  assert.equal(recipe.params.smile, 0.9);
  assert.equal(recipe.seed, 'cli-test');
  assert.match(stderr, /wrote/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('CLI validate reports issues and exits non-zero for bad input', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hm4-'));
  const file = path.join(dir, 'bad.json');
  fs.writeFileSync(file, JSON.stringify({ headWidth: 99, hairStyle: 'afro' }));
  let stdout = '';
  const code = await run(['validate', file], { stdout: (s) => { stdout += s; }, stderr: () => {} });
  assert.equal(code, 1);
  const report = JSON.parse(stdout);
  assert.equal(report.valid, false);
  assert.equal(report.issues.length, 2);
  assert.equal(report.params.headWidth, hm4.PARAMS.headWidth.max);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('CLI rejects unknown commands and bad --set values', async () => {
  let stderr = '';
  const code = await run(['frobnicate'], { stdout: () => {}, stderr: (s) => { stderr += s; } });
  assert.equal(code, 2);
  assert.match(stderr, /unknown command/);
  assert.throws(() => parseSets(['smile']), /key=value/);
  assert.deepEqual(parseSets(['smile=0.5', 'hairColor=#aabbcc', 'hairStyle=bun']),
    { smile: 0.5, hairColor: '#aabbcc', hairStyle: 'bun' });
});

test('MCP initialize, tools/list and tools/call follow JSON-RPC', () => {
  const init = handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'hm4');

  const list = handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(list.result.tools.map((t) => t.name), TOOLS.map((t) => t.name));

  const call = handleMessage({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'hm4_random', arguments: { seed: 'mcp-test' } },
  });
  assert.equal(call.result.isError, false);
  const payload = JSON.parse(call.result.content[0].text);
  assert.equal(payload.seed, 'mcp-test');
  assert.ok(payload.svg.includes('<svg '));

  const bad = handleMessage({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'hm4_nope', arguments: {} },
  });
  assert.equal(bad.result.isError, true);

  assert.equal(handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.equal(handleMessage({ jsonrpc: '2.0', id: 5, method: 'nope' }).error.code, -32601);
});

test('studio server serves the page and the JSON API', async () => {
  const server = await serve({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /HM-4 Studio/);

    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);

    const schemaRes = await (await fetch(`${base}/api/schema`)).json();
    assert.ok(schemaRes.parameters.headWidth);

    const generated = await (await fetch(`${base}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params: { smile: 5 } }),
    })).json();
    assert.ok(generated.svg.includes('<svg '));
    assert.equal(generated.params.smile, 1);
    assert.equal(generated.issues.length, 1);

    const blended = await (await fetch(`${base}/api/blend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ a: { smile: -1 }, b: { smile: 1 }, t: 0.5 }),
    })).json();
    assert.equal(blended.params.smile, 0);

    const missing = await fetch(`${base}/api/nope`);
    assert.equal(missing.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
