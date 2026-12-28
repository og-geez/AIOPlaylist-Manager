// Remembering the ticks and Episodes boxes changed by hand.
const {ok, csv, open, run} = require('./helpers');

run(async () => {
  const t = await open(), {page} = t;
  const rows = () => page.evaluate(() => S.rows.map(r => `${r.kind} ${r.tt} ${r.selection} ${r.on}`).join('|'));

  const file = csv([['tt0000001', 'A film', 'Movie'], ['tt9000001', 'A show', 'TV Series', 'Season 1'], ['tt9000001', 'A show', 'TV Series', 'Season 2']]);
  const load = async () => { await page.check('#srcImdb', {force: true}); await page.setInputFiles('#file', file); await page.waitForFunction(() => S.rows.length === 3); };
  await load();
  await page.locator('#rows tr').nth(2).locator('input[type=checkbox]').uncheck();
  await page.reload();
  await load();
  ok(await rows() === 'movie tt0000001 movie true|show tt9000001 1 true|show tt9000001 2 false', 'two rows of one show stay apart: ' + await rows());
  ok((await page.textContent('#restoredText')).includes('1 unticked'), 'and says so');
  await page.click('#resetEdits');
  ok((await rows()).endsWith('2 true') && await page.isHidden('#restored') &&
    await page.evaluate(() => localStorage.getItem('list-to-aiostreams-edits')) === null, 'undone, and no longer stored');
  await page.locator('#rows tr').nth(2).locator('input[type=text]').fill('3');
  await page.locator('#rows tr').nth(2).locator('input[type=text]').press('Tab');
  await page.reload();
  await load();
  ok((await rows()).endsWith('show tt9000001 3 true'), 'a changed box comes back: ' + await rows());
  await page.click('#forget');
  await load();
  ok((await rows()).endsWith('2 true') && await page.evaluate(() => localStorage.length) <= 1, 'Forget them clears it');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
