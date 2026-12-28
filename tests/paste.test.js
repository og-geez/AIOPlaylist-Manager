// Pasted IMDb links, and remembering the ticks and Episodes boxes changed by hand.
const {ok, serve, csv, open, run} = require('./helpers');

const PASTED = [
  'https://www.imdb.com/title/tt0000001/?ref_=fn_all',
  'Invented show tt9000001 Season 1 Ep. 1-2',
  '',
  'some words with no number',
  'https://m.imdb.com/title/tt9000002/',
  'tt0000086',
  'tt0000002, tt0000003',
].join('\n');

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const t = await open(), {page} = t;
  const rows = () => page.evaluate(() => S.rows.map(r => `${r.kind} ${r.tt} ${r.selection} ${r.on}`).join('|'));
  const paste = async text => { await page.fill('#pasteText', text); await page.click('#pasteLoad'); };

  await page.check('#srcPaste', {force: true});
  await paste('nothing here');
  ok((await page.textContent('#status')).includes('No IMDb links'), 'text without numbers is explained');
  await paste(PASTED);
  ok(await rows() === ['auto tt0000001 all true', 'auto tt9000001 1:1-2 true', 'auto tt9000002 all true', 'auto tt0000086 all true',
    'auto tt0000002 all true', 'auto tt0000003 all true'].join('|'), 'one row for each number, in order: ' + await rows());
  ok((await page.textContent('#summary')).includes('6 not checked yet'), 'kind is unknown before checking');

  await t.connect(server.url);
  const checked = await t.click('#check');
  ok(checked.startsWith('14 items ready'), 'check: ' + checked);
  ok(await rows() === ['movie tt0000001 all true', 'show tt9000001 1:1-2 true', 'show tt9000002 all true', 'auto tt0000086 all true',
    'movie tt0000002 all true', 'movie tt0000003 all true'].join('|'), 'movies and shows told apart: ' + await rows());
  const table = await page.textContent('#rows');
  ok(table.includes('A movie') && table.includes('Show tt9000001') && table.includes('No metadata'), 'titles filled in from the server');
  await page.fill('#name', 'Pasted');
  ok((await t.click('#build')).startsWith('Created "Pasted"'), 'built');

  // changes made by hand come back with the same list, also once it has grown
  await page.locator('#rows tr').nth(0).locator('input[type=checkbox]').uncheck();
  await page.locator('#rows tr').nth(2).locator('input[type=text]').fill('2');
  await page.locator('#rows tr').nth(2).locator('input[type=text]').press('Tab');
  await page.reload();
  ok(await page.isChecked('#srcPaste'), 'the choice of source comes back');
  await paste('tt0000009\n' + PASTED);
  ok((await rows()).startsWith('auto tt0000009 all true|auto tt0000001 all false|auto tt9000001 1:1-2 true|auto tt9000002 2 true'),
    'tick and box put back: ' + await rows());
  ok((await page.textContent('#restoredText')).includes('1 unticked, 1 Episodes box changed'), 'and says so');
  ok(await page.inputValue('#name') === 'Pasted', 'name comes back too');
  await paste('tt0000001\ntt0000005\ntt0000006');
  ok(await rows() === 'auto tt0000001 all true|auto tt0000005 all true|auto tt0000006 all true' && await page.isHidden('#restored'),
    'a different list is left alone');

  await paste(PASTED);
  await page.click('#resetEdits');
  ok((await rows()).startsWith('auto tt0000001 all true|auto tt9000001 1:1-2 true|auto tt9000002 all true') &&
    await page.isHidden('#restored'), 'undone: ' + await rows());
  ok(await page.evaluate(() => localStorage.getItem('list-to-aiostreams-edits')) === null, 'and no longer stored');

  // the same for an IMDb file, then forgotten
  const file = csv([['tt0000001', 'A film', 'Movie'], ['tt9000001', 'A show', 'TV Series', 'Season 1'], ['tt9000001', 'A show', 'TV Series', 'Season 2']]);
  const load = async () => { await page.check('#srcImdb', {force: true}); await page.setInputFiles('#file', file); await page.waitForFunction(() => S.rows.length === 3); };
  await load();
  await page.locator('#rows tr').nth(2).locator('input[type=checkbox]').uncheck();
  await page.reload();
  await load();
  ok(await rows() === 'movie tt0000001 movie true|show tt9000001 1 true|show tt9000001 2 false', 'two rows of one show stay apart: ' + await rows());
  await page.click('#forget');
  await load();
  ok((await rows()).endsWith('2 true') && await page.evaluate(() => localStorage.length) <= 1, 'Forget them clears it');
  await page.setViewportSize({width: 390, height: 800});
  await page.check('#srcPaste', {force: true});
  await paste(PASTED);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await t.shot('paste-phone.png');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
