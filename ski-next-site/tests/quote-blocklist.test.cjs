const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

async function loadHandler({ mailFailure = false } = {}) {
  const calls = { mail: 0, pdf: 0, zip: 0, key: 0 };
  const messages = [];
  const pdfSubmissions = [];
  const seen = new Set();
  const context = vm.createContext({
    Response, Buffer, URL, console,
    process: { env: { SMTP_USER: 'test@example.com', SMTP_APP_PASSWORD: 'test-only' } },
  });
  const moduleFromFile = (file) => new vm.SourceTextModule(fs.readFileSync(path.join(root, file), 'utf8'), { context });
  const modules = {
    '../../lib/quote-blocklist': moduleFromFile('app/lib/quote-blocklist.js'),
    '../../lib/quote-marketing': moduleFromFile('app/lib/quote-marketing.js'),
    '../../lib/quote-duplicates': new vm.SyntheticModule(['reserveQuote', 'finishQuote'], function () {
      this.setExport('reserveQuote', async (fields, files) => {
        const key = JSON.stringify([fields, files]);
        if (seen.has(key)) return { duplicate: true };
        seen.add(key);
        return { key };
      });
      this.setExport('finishQuote', async (reservation, delivered) => {
        if (!delivered && reservation) seen.delete(reservation.key);
      });
    }, { context }),
    '../../lib/project-address': moduleFromFile('app/lib/project-address.js'),
    '../../lib/quote-options': moduleFromFile('app/lib/quote-options.js'),
    '../../lib/smtp': new vm.SyntheticModule(['sendSmtpMail'], function () {
      this.setExport('sendSmtpMail', async message => { calls.mail++; messages.push(message); if (mailFailure) throw Error('SMTP unavailable'); });
    }, { context }),
    '../../lib/quote-package': new vm.SyntheticModule(['buildQuoteKey', 'buildQuotePdf', 'buildZip'], function () {
      this.setExport('buildQuoteKey', () => { calls.key++; return 'Test-Quote'; });
      this.setExport('buildQuotePdf', fields => { calls.pdf++; pdfSubmissions.push(fields); return Buffer.from('test PDF'); });
      this.setExport('buildZip', () => { calls.zip++; return Buffer.from('test ZIP'); });
    }, { context }),
  };
  const route = moduleFromFile('app/api/quote/route.js');
  await route.link((specifier) => {
    assert.ok(modules[specifier], `Unexpected import: ${specifier}`);
    return modules[specifier];
  });
  await route.evaluate();
  return { POST: route.namespace.POST, calls, messages, pdfSubmissions };
}

function submission(overrides = {}) {
  const data = new FormData();
  const fields = {
    name: 'Test Customer', email: 'customer@example.com', phone: '9135550123',
    projectStreet: '123 Main St', projectCity: 'Shawnee', projectState: 'KS', projectZip: '66203',
    details: 'Please quote an IKEA kitchen installation.', ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const blockedContacts = [
  { email: 'lane.forman@websitedesignernearmenow.com' },
  { email: ' OTHER@MAIL.WEBSITEDESIGNERNEARMENOW.COM ' },
  { details: 'See https://www.websitedesignernearmenow.com/pricing' },
  { details: 'websitedesignernearmenow.com' },
  { details: 'Visit (OFFERS.WEBSITEDESIGNERNEARMENOW.COM), thanks.' },
  { details: 'Some websites still make customers pinch and squint on their phones. Know a business owner with one of those? They can pick a new design before they pay a cent. No setup fee. Just 12 payments, then the site is theirs.' },
  { details: 'We can help you get more customers with SEO and lead generation. Book a free demo.' },
  { details: 'I offer website redesign and digital marketing services. Are you interested in a call?' },
  { details: 'Our agency can generate qualified leads for your kitchen installation company.' },
  { details: "My partners and I are interested in backing kitchen remodelers. Who is the right person to talk to?" },
  { details: 'Try it free for 7 days. Discover new customers and track competitors. Plans start at $20/month.' },
  { email: 'admin21008300@zenvobirdteam.com' },
  { email: 'sales+followup@MAIL.ZENVOBIRDTEAM.COM' },
  { phone: '+1 (917) 768-7952' },
  { details: 'Try it free for 7 days. Start here: https://start.zenvobird.com' },
  { details: 'See HTTPS://START.ZENVOBIRD.COM/pricing?source=quote' },
  { details: 'Visit www.zenvobird.com or https://automaxrevenue.com.' },
  { details: 'Visit https://zenvobird.com./' },
  { email: 'kenneth.cruz@team.cobbleridge.co' },
  { email: ' KENNETH.CRUZ@TEAM.COBBLERIDGE.CO ' },
  { email: 'kenneth.cruz+followup@team.cobbleridge.co' },
  { email: 'sales@cobbleridge.co' },
  { phone: '(607) 463-9525' },
  { phone: '+1 607 463 9525 ext. 9' },
  { email: 'connor@automaxrevenue.com' },
  { email: ' CONNOR@AUTOMAXREVENUE.COM ' },
  { email: 'another-salesperson@automaxrevenue.com' },
  { email: 'connor+new@automaxrevenue.com' },
  { email: 'sales@mail.automaxrevenue.com' },
  { phone: '4786062782' },
  { phone: '(478) 606-2782' },
  { phone: '+1 478-606-2782' },
  { phone: '1 (478) 606-2782 ext. 123' },
];

for (const contact of blockedContacts) {
  test(`quietly discards ${JSON.stringify(contact)} before files, PDFs or email`, async () => {
    const { POST, calls } = await loadHandler();
    const data = submission(contact);
    const response = await POST({ formData: async () => ({
      get: (key) => data.get(key),
      getAll: () => { throw Error('Blocked submission reached attachment processing'); },
    }) });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.deepEqual(calls, { mail: 0, pdf: 0, zip: 0, key: 0 });
  });
}

for (const contact of [
  {},
  { email: 'customer@notwebsitedesignernearmenow.com' },
  { email: 'customer@websitedesignernearmenow.com.example.org' },
  { details: 'Please see https://example.org/websitedesignernearmenow.com/plans' },
  { details: 'Please see https://example.org/?reference=websitedesignernearmenow.com' },
  { details: 'Our website shows our kitchen photos. Can we make 12 payments for the installation?' },
  { details: 'We want to choose a new kitchen design before we pay. Our website has photos.' },
  { details: 'I work in digital marketing. Please quote installation of my IKEA kitchen.' },
  { details: 'I work in SEO. We can provide plans and photos for our kitchen installation.' },
  { details: 'We can provide plans for our digital marketing agency kitchenette.' },
  { details: 'Would you be interested in quoting our SEO agency office kitchen?' },
  { details: 'We can provide the kitchen plans. Are you interested in quoting our project?' },
  { details: 'Our SEO agency office needs a new kitchenette. Can you install cabinets?' },
  { details: 'I want to buy cabinets and need financing. We are investing in our kitchen.' },
  { details: 'I do not want SEO or lead generation. I need a kitchen installer.' },
  { details: 'Our contractor asked us to contact you. We can send plans and photos.' },
  { email: 'customer@notautomaxrevenue.com' },
  { email: 'customer@automaxrevenue.com.example.org' },
  { email: 'automaxrevenue.com@example.org' },
  { phone: '4786062783' },
  { email: 'customer@notcobbleridge.co' },
  { email: 'customer@cobbleridge.co.example.org' },
  { phone: '6074639526' },
  { details: 'Please quote cabinets from https://www.ikea.com/us/en/.' },
  { details: 'Please see https://notzenvobird.com/plans' },
  { details: 'Please see https://zenvobird.com.example.org/plans' },
  { details: 'Please see https://example.org/zenvobird.com/plans' },
  { details: 'Please see https://zenvobird.com@example.org/plans' },
  { details: 'Please see https://example.org/?campaign=zenvobird.com' },
]) {
  test(`preserves legitimate submission ${JSON.stringify(contact)}`, async () => {
    const { POST, calls } = await loadHandler();
    const data = submission(contact);
    const response = await POST({ formData: async () => data });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, reference: 'Test-Quote' });
    assert.deepEqual(calls, { mail: 2, pdf: 1, zip: 0, key: 1 });
  });
}

test('preserves existing required-field validation for other visitors', async () => {
  const { POST, calls } = await loadHandler();
  const response = await POST({ formData: async () => submission({ projectStreet: '' }) });
  assert.equal(response.status, 400);
  assert.equal(calls.mail, 0);
  assert.equal(calls.pdf, 0);
});

test('repeated requests send one notification and one confirmation; changed plans are accepted', async () => {
  const { POST, calls } = await loadHandler();
  const responses = await Promise.all([1, 2, 3].map(() => POST({ formData: async () => submission() })));
  const payloads = await Promise.all(responses.map((response) => response.json()));
  assert.equal(payloads.filter((payload) => payload.reference).length, 1);
  assert.equal(calls.mail, 2);
  const updated = await POST({ formData: async () => submission({ details: 'Updated plan: add a pantry cabinet.' }) });
  assert.equal((await updated.json()).reference, 'Test-Quote');
  assert.equal(calls.mail, 4);
});

test('failed delivery releases its reservation so a customer can retry', async () => {
  const { POST, calls } = await loadHandler({ mailFailure: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await POST({ formData: async () => submission() })).status, 500);
  }
  assert.equal(calls.mail, 2);
});

test('only counts submissions with a server-issued quote reference as leads and conversions', async () => {
  const events = [];
  const context = vm.createContext({ URL, document: { cookie: '' }, window: {
    location: { href: 'https://swedishkitcheninstallers.com/quote' },
    gtag: (...args) => events.push(args),
  } });
  const analytics = new vm.SourceTextModule(fs.readFileSync(path.join(root, 'app/lib/analytics.js'), 'utf8'), { context });
  await analytics.link(specifier => {
    assert.equal(specifier, './homepage-experiment');
    return new vm.SourceTextModule(fs.readFileSync(path.join(root, 'app/lib/homepage-experiment.js'), 'utf8'), { context });
  });
  await analytics.evaluate();
  const { POST } = await loadHandler();
  const blockedData = submission({ email: 'connor@automaxrevenue.com' });
  const discarded = await POST({ formData: async () => blockedData });
  analytics.namespace.trackQuoteSuccess(blockedData, await discarded.json());
  assert.equal(events.length, 0);

  const legitimateData = submission();
  const accepted = await POST({ formData: async () => legitimateData });
  analytics.namespace.trackQuoteSuccess(legitimateData, await accepted.json());
  assert.equal(events.length, 2);
  assert.equal(events[0][1], 'generate_lead');
  assert.equal(events[1][1], 'conversion');
});

for (const scenario of [
  { projectType: 'Kitchen', inventoryService: 'Yes', complimentaryClosetScanDesign: 'Yes', expected: 'Yes', fee: false },
  { projectType: 'Kitchen', inventoryService: 'No', complimentaryClosetScanDesign: 'Yes', expected: 'Not applicable', fee: false },
  { projectType: 'Closet / wardrobe', inventoryService: 'Yes', complimentaryClosetScanDesign: 'Yes', expected: 'Not applicable', fee: false },
  { projectType: 'Other IKEA system', inventoryService: 'No', expected: 'Not applicable', fee: false },
]) {
  test(`delivers correct visit choices and customer reminder for ${scenario.projectType}, inventory ${scenario.inventoryService}`, async () => {
    const { POST, messages, pdfSubmissions } = await loadHandler();
    const response = await POST({ formData: async () => submission({ quoteOptionsVersion: '2', ...scenario }) });
    assert.equal(response.status, 200);
    assert.equal(messages.length, 2);
    assert.equal(pdfSubmissions[0].complimentaryClosetScanDesign, scenario.expected);
    assert.equal(pdfSubmissions[0].projectType, scenario.projectType);
    assert.equal(messages[0].text.includes('$200'), scenario.fee);
    assert.equal(messages[1].text.includes('$200'), scenario.fee);
    assert.equal(messages[1].html.includes('$200'), scenario.fee);
    assert.equal(messages[1].text.includes('You requested a complimentary closet scan and design'), scenario.expected === 'Yes');
  });
}
