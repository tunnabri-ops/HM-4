'use strict';

// Minimal MCP server over stdio (newline-delimited JSON-RPC 2.0).
// Zero dependencies: implements initialize, ping, tools/list and tools/call.

const readline = require('node:readline');
const {
  schema, presetNames, getPreset, validateParams,
  randomParams, blendParams, generate, batchSheet,
} = require('./index');

const TOOLS = [
  {
    name: 'hm4_generate',
    description: 'Generate a parametric 2D avatar as SVG from explicit parameters, a preset name, or a seed. Returns the SVG, the resolved parameters, any validation/clamping issues, and a JSON recipe.',
    inputSchema: {
      type: 'object',
      properties: {
        params: { type: 'object', description: 'Parameter overrides (see hm4_schema).' },
        preset: { type: 'string', description: `Preset name: ${presetNames().join(', ')}.` },
        seed: { type: 'string', description: 'Seed for a deterministic random character.' },
        title: { type: 'string', description: 'Accessible title embedded in the SVG.' },
      },
    },
  },
  {
    name: 'hm4_random',
    description: 'Generate a deterministic random character from a seed. The same seed always returns the identical avatar.',
    inputSchema: {
      type: 'object',
      properties: { seed: { type: 'string', description: 'Any string seed.' } },
      required: ['seed'],
    },
  },
  {
    name: 'hm4_validate',
    description: 'Validate avatar parameters against the schema. Returns clamped/defaulted parameters and a report of every issue found.',
    inputSchema: {
      type: 'object',
      properties: { params: { type: 'object' } },
      required: ['params'],
    },
  },
  {
    name: 'hm4_blend',
    description: 'Blend (interpolate) two parameter sets at t between 0 and 1 and render the result as SVG.',
    inputSchema: {
      type: 'object',
      properties: {
        a: { type: 'object' },
        b: { type: 'object' },
        t: { type: 'number', minimum: 0, maximum: 1 },
      },
      required: ['a', 'b'],
    },
  },
  {
    name: 'hm4_batch',
    description: 'Render a grid sheet of seeded avatar variants as one SVG. Cell seeds are "<seed>-1", "<seed>-2", and so on.',
    inputSchema: {
      type: 'object',
      properties: {
        seed: { type: 'string' },
        count: { type: 'integer', minimum: 1, maximum: 60 },
        columns: { type: 'integer', minimum: 1, maximum: 12 },
      },
    },
  },
  {
    name: 'hm4_schema',
    description: 'Return the full parameter schema (ranges, defaults, options) and the preset list.',
    inputSchema: { type: 'object', properties: {} },
  },
];

function callTool(name, args = {}) {
  switch (name) {
    case 'hm4_generate':
      return generate({ params: args.params, preset: args.preset, seed: args.seed, title: args.title });
    case 'hm4_random': {
      if (args.seed === undefined) throw new Error('seed is required');
      const params = randomParams(String(args.seed));
      return { seed: String(args.seed), params, ...generate({ params }) };
    }
    case 'hm4_validate':
      return validateParams(args.params);
    case 'hm4_blend': {
      const blended = blendParams(args.a || {}, args.b || {}, args.t);
      return { ...blended, ...generate({ params: blended.params }) };
    }
    case 'hm4_batch':
      return { svg: batchSheet({ seed: args.seed, count: args.count, columns: args.columns }) };
    case 'hm4_schema':
      return {
        ...schema(),
        presets: Object.fromEntries(presetNames().map((preset) => [preset, getPreset(preset)])),
      };
    default:
      throw new Error(`unknown tool: ${name}`);
  }
}

function handleMessage(message) {
  if (!message || typeof message !== 'object') return null;
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  const reply = (result) => (isNotification ? null : { jsonrpc: '2.0', id, result });
  const fail = (code, text) => (isNotification ? null : { jsonrpc: '2.0', id, error: { code, message: text } });

  switch (method) {
    case 'initialize':
      return reply({
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'hm4', version: '1.0.0' },
      });
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return null;
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call': {
      try {
        const result = callTool(params && params.name, (params && params.arguments) || {});
        return reply({
          content: [{ type: 'text', text: JSON.stringify(result) }],
          isError: false,
        });
      } catch (error) {
        return reply({
          content: [{ type: 'text', text: error.message }],
          isError: true,
        });
      }
    }
    default:
      return fail(-32601, `method not found: ${method}`);
  }
}

function startMcp(input = process.stdin, output = process.stdout) {
  const rl = readline.createInterface({ input });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } })}\n`);
      return;
    }
    const response = handleMessage(message);
    if (response) output.write(`${JSON.stringify(response)}\n`);
  });
  return rl;
}

module.exports = { TOOLS, callTool, handleMessage, startMcp };
