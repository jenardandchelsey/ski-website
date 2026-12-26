const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = file => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, '../app/lib', file), 'utf8')).toString('base64'));
const options = values => { const data = new FormData(); Object.entries(values).forEach(([key, value]) => data.set(key, value)); return data; };

test('complimentary scan requires kitchen and inventory; stale or forged opt-ins are discarded', async () => {
  const { readQuoteOptions } = await load('quote-options.js');
  for (const projectType of ['Kitchen','Closet / wardrobe','Other IKEA system']) for (const inventoryService of ['Yes','No']) {
    const result = readQuoteOptions(options({ projectType, inventoryService, complimentaryClosetScanDesign:'Yes' }));
    assert.equal(result.complimentaryClosetScanDesign, projectType === 'Kitchen' && inventoryService === 'Yes' ? 'Yes' : 'Not applicable');
    assert.equal(result.inventoryFeeNotice.includes('$200'), inventoryService === 'No');
  }
  assert.equal(readQuoteOptions(options({projectType:'Kitchen',inventoryService:'Yes'})).complimentaryClosetScanDesign,'No');
});

test('new forms require explicit choices while previously opened forms still work', async () => {
  const { quoteOptionsError, readQuoteOptions } = await load('quote-options.js');
  assert.match(quoteOptionsError(options({quoteOptionsVersion:'2'})), /project type/);
  assert.match(quoteOptionsError(options({quoteOptionsVersion:'2',projectType:'Kitchen'})), /inventory/);
  assert.equal(quoteOptionsError(options({quoteOptionsVersion:'2',projectType:'Kitchen',inventoryService:'No'})), '');
  assert.equal(quoteOptionsError(options({inventoryService:'Yes'})), '');
  assert.equal(readQuoteOptions(options({isCloset:'Yes'})).projectType,'Closet / wardrobe');
});

test('saved PDF includes complimentary choice and fee policy on applicable requests', async () => {
  const { readQuoteOptions } = await load('quote-options.js');
  const { buildQuotePdf } = await load('quote-package.js');
  const fields = {name:'Sample Customer',email:'sample@example.com',phone:'9135550100',address:'123 Example St, Kansas City, KS 66101'};
  const decoder = new TextDecoder();
  const optedIn = decoder.decode(buildQuotePdf({...fields,...readQuoteOptions(options({projectType:'Kitchen',inventoryService:'Yes',complimentaryClosetScanDesign:'Yes'}))}));
  assert.match(optedIn, /Complimentary closet scan and design: Yes/);
  assert.ok(!optedIn.includes('$200'));
  const declined = decoder.decode(buildQuotePdf({...fields,...readQuoteOptions(options({projectType:'Kitchen',inventoryService:'No'}))}));
  assert.match(declined, /\$200 trip and rescheduling fee/);
  assert.match(declined, /missing pieces/);
  assert.match(declined, /delay your installation/);
});
