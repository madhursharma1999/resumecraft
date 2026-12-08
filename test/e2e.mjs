const { chromium } = await import(process.env.PW || 'playwright');
const out = process.argv[2] || 'test';
const b = await chromium.launch({ channel: 'chrome' });
const pg = await b.newPage({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
await pg.goto('http://localhost:4700/');
await pg.evaluate(() => localStorage.clear()); await pg.reload();
await pg.waitForSelector('#sheet .page'); await pg.waitForTimeout(1200);
await pg.screenshot({ path: `${out}/01-editor.png` });
// open experience section + first item
await pg.click('.card[data-sec] .card-t >> nth=1'); await pg.click('.item-t >> nth=0'); await pg.waitForTimeout(200);
await pg.fill('[data-p$=".role"] >> nth=0', 'Staff Software Engineer');
await pg.click('[data-verb=Led] >> nth=0');
await pg.screenshot({ path: `${out}/02-content.png` });
// add section
await pg.click('[data-a=add-menu]'); await pg.click('[data-a=add-sec][data-type=volunteer]'); await pg.waitForTimeout(200);
await pg.keyboard.type('Mentor');
// design tab
await pg.click('[data-tab=design]'); await pg.waitForTimeout(500);
await pg.screenshot({ path: `${out}/03-design.png` });
const tpls = await pg.$$eval('[data-tpl]', x => x.map(e => e.dataset.tpl));
for (const t of tpls) {
  await pg.click(`[data-tpl=${t}]`); await pg.waitForTimeout(350);
  await (await pg.$('#sheet')).screenshot({ path: `${out}/tpl-${t}.png` });
}
await pg.click('[data-tpl=modern]'); await pg.waitForTimeout(200);
await pg.click('[data-tab=review]'); await pg.waitForTimeout(300);
await pg.fill('#jd', 'We are hiring a Senior Software Engineer with TypeScript, React, Kubernetes, GraphQL and AWS experience. Terraform and Kafka are a plus. Mentoring junior engineers.');
await pg.screenshot({ path: `${out}/04-review.png` });
// undo works
const before = await pg.evaluate(() => window.__rc.cur.template);
await pg.click('#undoBtn'); await pg.waitForTimeout(200);
console.log('undo template', before, '->', await pg.evaluate(() => window.__rc.cur.template));
// downloads
for (const k of ['doc', 'txt', 'json']) {
  await pg.click('#exportBtn');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click(`[data-exp=${k}]`)]);
  await dl.saveAs(`${out}/out.${k}`);
}
// PDF via print path
for (const t of ['professional', 'modern']) {
  await pg.evaluate(t => { window.__rc.cur.template = t; window.print = () => {}; }, t);
  await pg.click('#pdfBtn'); await pg.waitForTimeout(400);
  await pg.emulateMedia({ media: 'print' });
  await pg.pdf({ path: `${out}/out-${t}.pdf`, preferCSSPageSize: true, printBackground: true });
  await pg.emulateMedia({ media: 'screen' });
}
// home
await pg.click('#homeBtn'); await pg.waitForTimeout(500);
await pg.screenshot({ path: `${out}/05-home.png` });
// mobile
const m = await b.newPage({ viewport: { width: 390, height: 844 } });
m.on('pageerror', e => errs.push('mobile: ' + e.message));
await m.goto('http://localhost:4700/'); await m.waitForTimeout(1000);
await m.screenshot({ path: `${out}/06-mobile-edit.png` });
await m.click('[data-mv=preview]'); await m.waitForTimeout(400);
await m.screenshot({ path: `${out}/07-mobile-preview.png` });
console.log('score', await pg.evaluate(() => 1));
console.log('errors:', errs);
await b.close();
