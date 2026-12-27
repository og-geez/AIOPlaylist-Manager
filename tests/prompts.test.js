// The page's own "are you sure" box, pressed for real. window.confirm() answers no, as inside another app's viewer.
const {ok, serve, csv, open, run} = require('./helpers');

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const t = await open({answers: false, viewport: {width: 390, height: 800}}), {page} = t;
  await t.connect(server.url);
  await page.setInputFiles('#file', csv([['tt9000001', 'A show', 'TV Series'], ['tt0000001', 'A film', 'Movie']]));
  await page.waitForFunction(() => S.rows.length === 2);
  await page.fill('#name', 'Order');
  ok((await t.click('#build')).startsWith('Created'), 'a new playlist is not asked about');
  await page.locator('#rows tr').nth(1).locator('input[type=checkbox]').uncheck();

  const asked = async () => {
    await page.click('#build');
    await page.waitForSelector('#ask[open]');
    return page.textContent('#askText');
  };
  ok((await asked()).startsWith('Replace everything in "Order"?') && await page.textContent('#askOk') === 'Replace', 'asks before replacing');
  ok(await page.evaluate(() => document.activeElement.id === 'askNo'), 'Cancel is where Enter lands');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await t.shot('prompt-phone.png');
  await page.click('#askNo');
  ok((await t.done()).startsWith('Cancelled') && await t.sizes() === '[["Order",9]]', 'Cancel changes nothing');
  await asked();
  await page.keyboard.press('Escape');
  ok((await t.done()).startsWith('Cancelled'), 'Escape cancels');
  await asked();
  await page.click('#askOk');
  ok((await t.done()).startsWith('Updated') && await t.sizes() === '[["Order",8]]', 'Replace replaces');
  await asked();
  await page.keyboard.press('Escape');
  ok((await t.done()).startsWith('Cancelled'), 'Escape still cancels after a yes');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
