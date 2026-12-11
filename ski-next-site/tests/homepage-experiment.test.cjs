const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const experimentSource = fs.readFileSync(path.join(__dirname, '../app/lib/homepage-experiment.js'), 'utf8');
const experimentUrl = moduleUrl(experimentSource);

test('50/50 boundary and stable returning assignments', async () => {
  const { chooseHomeVariant, readHomeVariant } = await import(experimentUrl);
  assert.equal(chooseHomeVariant('', 0), 'current');
  assert.equal(chooseHomeVariant('', 0.4999999), 'current');
  assert.equal(chooseHomeVariant('', 0.5), 'immersive');
  assert.equal(chooseHomeVariant('', 0.9999999), 'immersive');
  assert.equal(chooseHomeVariant('current', 0.99), 'current');
  assert.equal(chooseHomeVariant('immersive', 0), 'immersive');
  assert.equal(readHomeVariant('other=abc; ski_home_v1=immersive; x=1'), 'immersive');
  assert.equal(readHomeVariant('ski_home_v1=invalid'), '');
});

test('quote attribution requires delivered success; spam and duplicates have no reference', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../app/lib/analytics.js'), 'utf8').replace("'./homepage-experiment'", JSON.stringify(experimentUrl));
  const events = [];
  global.window = { location: { href: 'https://swedishkitcheninstallers.com/quote?email=private' }, gtag: (...args) => events.push(args) };
  global.document = { cookie: 'ski_home_v1=immersive' };
  const { trackQuoteSuccess } = await import(moduleUrl(source));
  const form = new FormData();
  trackQuoteSuccess(form, { ok: false });
  trackQuoteSuccess(form, { ok: true });
  assert.equal(events.length, 0);
  trackQuoteSuccess(form, { ok: true, reference: 'test-reference' });
  assert.deepEqual(events.map(event => event[1]), ['generate_lead', 'homepage_quote_immersive', 'conversion']);
  assert.ok(events.every(event => event[2].homepage_variant === 'immersive'));
  assert.ok(events.every(event => !JSON.stringify(event).includes('private') && !JSON.stringify(event).includes('test-reference')));
  form.set('companyWebsite', 'spam');
  trackQuoteSuccess(form, { ok: true, reference: 'honeypot' });
  assert.equal(events.length, 3);
  delete global.window; delete global.document;
});
