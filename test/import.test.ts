import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { dealCsv } from './deal-fixture.js';

const url = '/api/deals/import';
const postgres = { query: async () => ({ rows: [] }) };
function form(file: Buffer, name = 'file', copies = 1) {
  const part = Buffer.concat([
    Buffer.from(
      `--madlan\r\nContent-Disposition: form-data; name="${name}"; filename="deals.csv"\r\nContent-Type: text/csv\r\n\r\n`,
    ),
    file,
    Buffer.from('\r\n'),
  ]);
  return {
    method: 'POST' as const,
    url,
    headers: { 'content-type': 'multipart/form-data; boundary=madlan' },
    payload: Buffer.concat([...Array(copies).fill(part), Buffer.from('--madlan--\r\n')]),
  };
}

test('multipart accepts valid rows, reports errors and skips existing IDs', async (t) => {
  const ids = new Set<string>();
  const app = buildApp({
    postgres,
    insertDeals: async (deals) => {
      const before = ids.size;
      for (const deal of deals) ids.add(deal.dealId);
      return ids.size - before;
    },
  });
  t.after(() => app.close());
  const record = dealCsv.toString().split('\n')[1];
  const invalid = record.replace('fixture-1', 'fixture-2').replace('Mar 2020', 'wrong');
  const request = form(Buffer.from(dealCsv.toString() + record + '\n' + invalid));
  const result = await app.inject(request);
  assert.equal(result.statusCode, 200);
  const report = result.json();
  assert.equal(report.rawRows, 3);
  assert.equal(report.inserted, 1);
  assert.equal(report.duplicateRows, 1);
  assert.equal(report.invalidRows, 1);
  assert.equal(report.errors[0].row, 4);
  assert.ok(report.errors[0].reasons.length);
  assert.ok(!result.body.includes('fixture-'));
  const repeated = (await app.inject(request)).json();
  assert.equal(repeated.existing, 1);
  assert.equal(repeated.inserted, 0);
});

test('rejects invalid envelopes, cross-origin submissions and oversized files before writes', async (t) => {
  let writes = 0;
  const app = buildApp({
    postgres,
    insertDeals: async () => {
      writes++;
      return 0;
    },
  });
  t.after(() => app.close());
  const request = form(dealCsv);
  for (const bad of [
    form(Buffer.from('bad header')),
    form(dealCsv, 'wrong'),
    form(dealCsv, 'file', 2),
    form(Buffer.alloc(0)),
  ]) {
    assert.equal((await app.inject(bad)).statusCode, 400);
  }
  assert.equal(
    (await app.inject({ ...request, headers: { ...request.headers, origin: 'https://other.invalid' } }))
      .statusCode,
    403,
  );
  assert.equal((await app.inject(form(Buffer.alloc(2097153)))).statusCode, 413);
  assert.equal((await app.inject({ method: 'POST', url, payload: 'bad' })).statusCode, 415);
  assert.equal(writes, 0);
});

test('upload disabled by default and failed writes return no internals', async (t) => {
  const disabled = buildApp({ postgres });
  const app = buildApp({
    postgres,
    insertDeals: async () => {
      throw new Error('private');
    },
  });
  t.after(async () => {
    await disabled.close();
    await app.close();
  });
  assert.equal((await disabled.inject(form(dealCsv))).statusCode, 404);
  const result = await app.inject(form(dealCsv));
  assert.equal(result.statusCode, 503);
  assert.ok(!result.body.includes('private'));
});

test('invalid UTF-8 and NUL bytes cannot enter PostgreSQL', async (t) => {
  let writes = 0;
  const app = buildApp({ postgres, insertDeals: async () => ++writes });
  t.after(() => app.close());
  for (const byte of [0xff, 0]) {
    const file = Buffer.from(dealCsv);
    file[file.indexOf('fixture-1')] = byte;
    assert.equal((await app.inject(form(file))).statusCode, 400);
  }
  assert.equal(writes, 0);
});

test('accepts a 2 MiB file and reports invalid rows without writing', async (t) => {
  const app = buildApp({ postgres, insertDeals: async () => assert.fail('Unexpected write') });
  t.after(() => app.close());
  const invalid = Buffer.from(dealCsv.toString().replace('Mar 2020', 'wrong').trimEnd());
  const file = Buffer.concat([invalid, Buffer.alloc(2 * 1024 * 1024 - invalid.length, 32)]);
  const result = await app.inject(form(file));
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.json().errors, [{ row: 2, reasons: ['deal_date'] }]);
  assert.equal(result.json().inserted, 0);
});
