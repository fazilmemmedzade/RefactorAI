import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCode, detectLanguage } from '../../src/engine/analyzer.mjs';
import { computeLineDiff } from '../../src/engine/diff.mjs';
import { prepareRequest, redact } from '../../src/engine/pipeline.mjs';
import { sendPreparedMessage } from '../../src/engine/client.mjs';

const apiKey = 'gsk_' + 'b'.repeat(30);

test('detectLanguage and analyzeCode identify unfenced code and deterministic signals', () => {
  const py = 'def add_item(item, bucket=[]):\n    try:\n        bucket.append(item)\n    except:\n        pass\n    return bucket';
  assert.equal(detectLanguage(py), 'python');
  const analysis = analyzeCode(py);
  assert.ok(analysis.languages.includes('python'));
  assert.ok(analysis.signals.some(s => s.includes('Mutable default')));
  assert.ok(analysis.signals.some(s => s.includes('Bare except')));
});

test('analyzeCode detects SQL injection and nested loops', () => {
  const js = 'const q = "SELECT * FROM users WHERE id = " + req.query.id;\nfor (let i=0;i<n;i++){ for(let j=0;j<m;j++){} }';
  const analysis = analyzeCode(js);
  assert.ok(analysis.signals.some(s => s.includes('SQL string concatenation')));
  assert.ok(analysis.signals.some(s => s.includes('SELECT *')));
  assert.ok(analysis.signals.some(s => s.includes('Nested loop')));
});

test('redact masks JWTs, AWS keys, and DB URI credentials', () => {
  const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
  const aws = 'AKIAIOSFODNN7EXAMPLE';
  const db = 'postgres://admin:supersecret123@db.example.com:5432/app';
  const out = redact(`${jwt}\n${aws}\n${db}`);
  assert.ok(!out.includes('supersecret123'));
  assert.ok(!out.includes(aws));
  assert.ok(!out.includes('eyJhbGci'));
  assert.match(out, /\[REDACTED_JWT\]/);
  assert.match(out, /\[REDACTED_TOKEN\]/);
  assert.match(out, /postgres:\/\/admin:\[REDACTED\]@db\.example\.com/);
});

test('prepareRequest applies active mode and redacts customRules', () => {
  const prepared = prepareRequest([{ role: 'user', content: 'Audit this' }], {
    mode: 'security',
    customRules: 'Use token gsk_' + 'c'.repeat(24),
  });
  assert.equal(prepared.metadata.mode, 'security');
  assert.match(prepared.messages[0].content, /Active mode \(Security Audit\)/);
  assert.ok(!prepared.messages[0].content.includes('gsk_'));
});

test('computeLineDiff computes added, removed, and unchanged lines', () => {
  const diff = computeLineDiff('const a = 1;\nconst b = 2;', 'const a = 1;\nconst b = 3;\nconst c = 4;');
  assert.equal(diff.removed, 1);
  assert.equal(diff.added, 2);
  assert.equal(diff.hunks[0].type, 'same');
});

test('sendPreparedMessage runs 2-pass self-critique when boost is enabled', async () => {
  const phases = [];
  let calls = 0;
  let metaSeen = null;

  const result = await sendPreparedMessage(
    [{ role: 'user', content: 'Refactor:\n```js\neval(x)\n```' }],
    apiKey,
    {
      boost: true,
      mode: 'refactor',
      onPhase: (p) => phases.push(p),
      onMetadata: (m) => { metaSeen = m; },
      fetchImpl: async (_url, opts) => {
        calls++;
        const body = JSON.parse(opts.body);
        if (calls === 1) {
          return { ok: true, json: async () => ({ choices: [{ message: { content: 'draft answer' } }] }) };
        }
        assert.match(body.messages[0].content, /second-pass verification/);
        assert.match(body.messages[1].content, /draft answer/);
        return { ok: true, json: async () => ({ choices: [{ message: { content: 'strengthened final answer' } }] }) };
      },
    }
  );

  assert.equal(calls, 2);
  assert.equal(result, 'strengthened final answer');
  assert.deepEqual(phases, ['analyzing', 'drafting', 'critiquing']);
  assert.ok(metaSeen.analysis.signals.some(s => s.includes('eval')));
});

test('sendPreparedMessage parses SSE stream and emits incremental tokens', async () => {
  const tokens = [];
  const encoder = new TextEncoder();
  const chunks = [
    encoder.encode('data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n'),
    encoder.encode('data: {"choices":[{"delta":{"content":"RefactorAI"}}]}\n\n'),
    encoder.encode('data: [DONE]\n\n'),
  ];
  let idx = 0;

  const result = await sendPreparedMessage(
    [{ role: 'user', content: 'Explain async/await' }],
    apiKey,
    {
      stream: true,
      boost: false,
      onToken: (t) => tokens.push(t),
      fetchImpl: async () => ({
        ok: true,
        body: {
          getReader: () => ({
            read: async () => idx < chunks.length
              ? { done: false, value: chunks[idx++] }
              : { done: true, value: undefined },
          }),
        },
      }),
    }
  );

  assert.equal(result, 'Hello RefactorAI');
  assert.deepEqual(tokens, ['Hello ', 'Hello RefactorAI']);
});
