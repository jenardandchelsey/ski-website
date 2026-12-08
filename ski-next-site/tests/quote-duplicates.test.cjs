const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

async function service(store, clock, unavailable = false) {
  const context = vm.createContext({
    URL, Buffer, AbortSignal, console: { warn() {} },
    process: { env: { UPSTASH_REDIS_REST_URL: 'https://store.example', UPSTASH_REDIS_REST_TOKEN: 'test' } },
    fetch: async (_, options) => {
      if (unavailable) throw Error('offline');
      const [operation, ...args] = JSON.parse(options.body);
      let result = null;
      if (operation === 'SET') {
        const [key, value, , , ttl] = args;
        const old = store.get(key);
        if (!old || old.until <= clock.now) {
          store.set(key, { value, until: clock.now + ttl }); result = 'OK';
        }
      } else if (operation === 'EVAL') {
        const [script, , key, owner, ttl] = args;
        const old = store.get(key);
        if (old?.value === owner && old.until > clock.now) {
          if (script.includes("'delivered'")) store.set(key, { value: 'delivered', until: clock.now + ttl });
          else store.delete(key);
          result = 'OK';
        }
      } else throw Error('Unexpected command');
      return { ok: true, json: async () => ({ result }) };
    },
  });
  const module = new vm.SourceTextModule(fs.readFileSync(path.join(__dirname, '../app/lib/quote-duplicates.js'), 'utf8'), { context });
  await module.link((name) => {
    assert.equal(name, 'node:crypto');
    return new vm.SyntheticModule(['createHash', 'randomUUID'], function () {
      this.setExport('createHash', crypto.createHash); this.setExport('randomUUID', crypto.randomUUID);
    }, { context });
  });
  await module.evaluate();
  return module.namespace;
}

const fields = { name: 'Customer', email: 'customer@example.com', phone: '9135550123', address: '123 Main St', details: 'Kitchen installation' };
test('shared store suppresses concurrent copies across independent server instances for 24 hours', async () => {
  const store = new Map(), clock = { now: 0 };
  const a = await service(store, clock), b = await service(store, clock);
  const reservations = await Promise.all([a.reserveQuote(fields, []), b.reserveQuote(fields, [])]);
  assert.equal(reservations.filter((r) => r.duplicate).length, 1);
  await a.finishQuote(reservations.find((r) => !r.duplicate), true);
  clock.now = 86399;
  assert.equal((await b.reserveQuote(fields, [])).duplicate, true);
  clock.now = 86401;
  assert.equal((await b.reserveQuote(fields, [])).duplicate, false);
  assert.ok([...store.keys()].every((key) => /^ski:quote:v1:[a-f0-9]{64}$/.test(key)));
});

test('failed requests can retry; stale owners cannot remove a newer reservation', async () => {
  const store = new Map(), clock = { now: 0 }, api = await service(store, clock);
  const first = await api.reserveQuote(fields, []);
  await api.finishQuote(first, false);
  const second = await api.reserveQuote(fields, []);
  assert.equal(second.duplicate, false);
  clock.now = 301;
  const newer = await api.reserveQuote(fields, []);
  await api.finishQuote(second, false);
  assert.equal((await api.reserveQuote(fields, [])).duplicate, true);
  await api.finishQuote(newer, true);
});

test('normalization preserves changed details, customers, service choices and attachment bytes', async () => {
  const api = await service(new Map(), { now: 0 });
  const fingerprint = api.quoteFingerprint(fields, []);
  assert.equal(api.quoteFingerprint({ ...fields, email: ' CUSTOMER@EXAMPLE.COM ', phone: '+1 (913) 555-0123' }, []), fingerprint);
  for (const change of [{ details: 'Updated kitchen' }, { email: 'another@example.com' }, { inventoryService: 'Yes' }]) {
    assert.notEqual(api.quoteFingerprint({ ...fields, ...change }, []), fingerprint);
  }
  const files = (content) => [{ contentType: 'application/pdf', content: Buffer.from(content) }];
  assert.notEqual(api.quoteFingerprint(fields, files('old plan')), api.quoteFingerprint(fields, files('new plan')));
});

test('a storage outage allows legitimate submissions through', async () => {
  const api = await service(new Map(), { now: 0 }, true);
  const reservation = await api.reserveQuote(fields, []);
  assert.equal(reservation.duplicate, false);
  await api.finishQuote(reservation, false);
});
