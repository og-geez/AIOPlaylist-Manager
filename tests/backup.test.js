// What an update says it will change, and backing playlists up to a file and restoring them.
const fs = require('fs');
const {KEY, ok, serve, csv, open, run} = require('./helpers');

run(async () => {
  const server = await serve('mock_aiostreams.py', '--quick');
  const t = await open(), {page} = t;
  await page.fill('#server', server.url);
  await page.click('#quick');
  await t.done();

  const load = async list => { await page.setInputFiles('#file', csv(list)); await page.waitForFunction(n => S.rows.length === n, list.length); };
  const A = [['tt0000001', 'First Film', 'Movie'], ['tt9000001', 'Invented Show', 'TV Series', 'Season 1'], ['tt0000002', 'Second Film', 'Movie']];
  await load(A);
  await page.fill('#name', 'Changes');
  await t.click('#build');

  const asked = async () => { t.answer = false; await t.click('#build'); t.answer = true; return t.dialogs.at(-1); };
  ok((await asked()).includes('Nothing would change'), 'same list: nothing to change');
  await load([A[2], A[1], A[0]]);
  ok((await asked()).includes('Same items, in a different order'), 'only the order');
  await load([A[0], A[2], ['tt0000003', 'Third Film', 'Movie'], ['tt9000002', 'Other Show', 'TV Series', 'Season 2 Ep. 1-2']]);
  const said = await asked();
  ok(said.includes('Adds 3 items:\n+ Third Film\n+ Show tt9000002, S2E1, S2E2'), 'what is added: ' + said);
  ok(/Removes 4 items:\n\u2212 Show tt9000001, 4 episodes \(S1E1 to S1E4\)/.test(said), 'what is removed, by show');
  ok(!said.includes('order of other items'), 'nothing that stays has moved');
  await load([A[2], A[0], ['tt0000003', 'Third Film', 'Movie']]);
  ok((await asked()).includes('The order of other items changes too'), 'and a reorder is mentioned with other changes');

  // back up, delete, restore
  await page.check('#modeManage', {force: true});
  await t.done();
  await page.selectOption('#mList', {index: 1});
  await t.done();
  const grab = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
    await t.done();
    return {name: file.suggestedFilename(), text: fs.readFileSync(await file.path(), 'utf8')};
  };
  const one = await grab('#mBackup');
  const data = JSON.parse(one.text);
  const before = (await t.playlists())[0].ids.join();
  ok(one.name === 'Changes backup.json' && data.playlists[0].ids.join() === before, 'backup holds the playlist: ' + one.name);
  ok(data.playlists[0].titles.length === 6 && !one.text.includes(KEY) && !one.text.includes('127.0.0.1'), 'with titles, without key or address');

  const restore = async (text, name = 'b.json') => {
    await page.evaluate(() => { $('backups').open = true; $('status').textContent = ''; });
    await page.setInputFiles('#mFile', {name, mimeType: 'application/json', buffer: Buffer.from(text)});
    await page.waitForFunction(() => $('status').textContent !== '');
    return t.done();
  };
  t.answer = false;
  ok((await restore(one.text)).startsWith('Cancelled') && (await t.playlists()).length === 1, 'asks first');
  t.answer = true;
  let s = await restore(one.text);
  let lists = await t.playlists();
  ok(s === 'Restored "Changes (restored)".' && lists.length === 2 && lists[1].ids.join() === before, 'restored beside the old one: ' + s);
  await t.click('#mDelete');
  s = await restore(one.text);
  lists = await t.playlists();
  ok(lists.some(p => p.name === 'Changes' && p.ids.join() === before), 'restored after deleting: ' + s);

  const all = JSON.parse((await grab('#mBackupAll')).text);
  ok(all.playlists.length === 2, 'all playlists in one file');
  for (const [what, text] of [['not JSON', 'hello'], ['another file', '{"playlists":[]}'],
    ['bad IDs', JSON.stringify({...data, playlists: [{name: 'x', ids: ['../../x']}]})]])
    ok((await restore(text)).includes('not a playlist backup'), 'refuses ' + what);
  ok((await restore(JSON.stringify({...data, server: 'AIOMetadata'}))).includes('AIOMetadata server'), 'refuses the other kind of server');
  ok((await t.playlists()).length === 2, 'refusals change nothing');

  await page.setViewportSize({width: 390, height: 800});
  await page.evaluate(() => { $('backups').open = true; });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await t.shot('backup-phone.png');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
