// single episodes in an IMDb list, undo after a reload, and copying what is missing
const fs = require('fs');
const path = require('path');
const {APP, OUT, KEY, ok, serve, csv, open, run} = require('./helpers');

const LIST = [
  ['tt0000001', 'First Movie', 'Movie'],
  ['tt5000001', 'Invented Show: Title 1-2', 'TV Episode'],
  ['tt5000002', 'Other: Title 2-4', 'TV Episode', 'keep me'],
  ['tt5000009', 'Nobody Knows', 'TV Episode'],
  ['tt0000086', 'Film The Server Lacks', 'Movie'],
];

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const tmdb = await serve('mock_tmdb.py');
  const real = "const TMDB_API = 'https://api.themoviedb.org/3';";
  const html = fs.readFileSync(APP, 'utf8');
  if (!html.includes(real)) throw new Error('TMDB_API line not found in index.html');
  fs.mkdirSync(OUT, {recursive: true});
  const file = path.join(OUT, 'page-tmdb.html');
  fs.writeFileSync(file, html.replace(real, `const TMDB_API = '${tmdb.url}';`));

  const t = await open({file});
  const {page} = t;
  const load = async () => {
    await page.setInputFiles('#file', csv(LIST));
    await page.waitForFunction(n => document.querySelectorAll('#rows tr').length === n, LIST.length);
  };
  const rows = () => page.evaluate(() => S.rows.map(r => `${r.kind} ${r.tt} ${r.selection} ${r.on}`));

  ok(await page.isHidden('#tmdbBox') && await page.isHidden('#missing'), 'neither shows before they are needed');
  await load();
  ok(await page.isVisible('#tmdbBox') && (await page.textContent('#tmdbWhy')).includes('3 single'), 'asks for a key only when there are episodes');
  await page.fill('#tmdbKey', 'wrong-tmdb-key');
  let s = await t.click('#tmdbLoad');
  ok(/TMDB rejected the API key/.test(s) && (await rows())[1].startsWith('none'), 'a wrong key changes nothing: ' + s);
  await page.fill('#tmdbKey', 'test-tmdb-key');
  s = await t.click('#tmdbLoad');
  ok(s === 'Found 2 of 3 episodes.', s);
  const got = await rows();
  ok(got[1] === 'show tt9000001 1:2 true' && got[2] === 'show tmdb:777 2:4 true', 'episodes become show rows: ' + got);
  ok(await page.evaluate(() => S.rows[2].note.includes('keep me') && /does not know/.test(S.rows[3].flags.join())), 'note kept, unknown one explained');
  const report = await page.evaluate(() => report());
  ok(!report.includes('test-tmdb-key') && !report.includes('wrong-tmdb-key'), 'the key is not in the report');
  ok(!(await page.evaluate(() => JSON.stringify({...localStorage}))).includes('tmdb-key'), 'or in storage');

  await t.connect(server.url);
  s = await t.click('#check');
  ok(/^3 items ready|^4 items ready/.test(s), s);
  ok(await page.isVisible('#missing'), 'offers to copy what is missing');
  s = await (async () => { await page.click('#missing'); await page.waitForFunction(() => /Copied|Could not copy/.test(document.querySelector('#status').textContent)); return page.textContent('#status'); })();
  if (/Could not copy/.test(s)) ok((await page.inputValue('#missingText')).includes('Film The Server Lacks (tt0000086)'), 'missing list shown to copy by hand');
  else ok(/^Copied \d+ title/.test(s), s);

  // make a playlist, then update it with less, reload, and undo
  await page.fill('#name', 'Undo Me');
  await t.click('#build');
  const full = (await t.playlists())[0].ids.join();
  await page.locator('#rows tr').nth(0).locator('input[type=checkbox]').uncheck();
  await t.click('#build');
  await t.click('#build');   // the same again must not replace what can be undone
  ok((await t.playlists())[0].ids.join() !== full, 'updated');

  await page.reload();
  ok(await page.isHidden('#restore'), 'nothing to restore before connecting');
  await t.connect(server.url);
  ok(await page.isVisible('#restore'), 'the undo is still offered after a reload');
  t.answer = false;
  await t.click('#restore');
  ok((await t.playlists())[0].ids.join() !== full && await page.isVisible('#restore'), 'it asks first, and No leaves things alone');
  t.answer = true;
  s = await t.click('#restore');
  ok(/^Put back/.test(s) && (await t.playlists())[0].ids.join() === full, 'put back: ' + s);
  ok(await page.isHidden('#restore') && await page.evaluate(() => localStorage.getItem('list-to-aiostreams-undo')) === null, 'used up');
  ok(!t.errors.length, 'no script errors: ' + t.errors);
});
