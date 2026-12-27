// The playlist manager: open, move, sort, remove, save, undo, rename and delete, on both kinds of server.
const {ok, serve, open, run} = require('./helpers');

run(async () => {
  for (const [server, flag, path] of [['AIOStreams', '--quick', ''], ['AIOMetadata', '--aiometadata', '/jellyfin/test-user']]) await manage(server, flag, path);
});

async function manage(name, flag, path) {
  const server = await serve('mock_aiostreams.py', flag);
  const t = await open(), {page} = t;
  await page.check('#modeManage', {force: true});
  ok(await page.isHidden('#listBox') && await page.isHidden('#buildBox') && await page.isVisible('#mNeed'), name + ' manage view before signing in');
  await page.fill('#server', server.url + path);
  await page.click('#quick');
  await t.done();

  // three films (1, 2, 3) and two episodes of show 9000001, made the way the page makes them
  await page.evaluate(async () => {
    const eps = (await listEpisodes(itemId('series', 'tt9000001'))).filter(x => x.s === 1).slice(0, 2).map(x => x.id);
    await createPlaylist('Mine', [itemId('movie', 'tt0000003'), eps[0], itemId('movie', 'tt0000001'), eps[1], itemId('movie', 'tt0000002')]);
    await createPlaylist('Other', [itemId('movie', 'tt0000005')]);
    await loadPlaylists();
  });
  // one letter and number for each entry: f3 is film 3, e2 is episode 2
  const code = id => { const kind = parseInt(id.slice(2, 3), 16); return kind === 4 ? 'e' + parseInt(id.slice(22, 26), 16) : 'f' + parseInt(id.slice(6, 18), 16); };
  const held = async (playlist = 'Mine') => (await t.playlists()).find(p => p.name === playlist).ids.map(code).join(' ');
  const shown = async () => (await page.evaluate(() => S.edit.list.map(x => x.id))).map(code).join(' ');
  const openOne = async label => { await page.selectOption('#mList', {label}); return t.done(); };
  const press = label => page.click(`#mRows button[aria-label="${label}"]`);

  await openOne('Mine (5)');
  ok(await shown() === 'f3 e1 f1 e2 f2' && (await page.textContent('#mRows')).includes('Show tt9000001 \u00b7 S1E1'), name + ' opened: ' + await shown());
  ok(await page.isDisabled('#mSave') && await page.isDisabled('#mRemove'), name + ' nothing to save yet');

  await press('Move Film 3 down');
  ok(await shown() === 'e1 f3 f1 e2 f2' && await page.isEnabled('#mSave') && await held() === 'f3 e1 f1 e2 f2', name + ' moved, not saved');
  await page.fill('#mRows li:nth-child(5) input.pos', '1');
  await page.locator('#mRows li:nth-child(5) input.pos').press('Tab');
  ok(await shown() === 'f2 e1 f3 f1 e2', name + ' moved by number: ' + await shown());
  await page.locator('#mRows li:nth-child(1) .what').dragTo(page.locator('#mRows li:nth-child(3)'));
  ok(await shown() === 'e1 f3 f2 f1 e2', name + ' dragged: ' + await shown());

  for (const [by, expected] of [['title', null], ['oldest', null], ['unwatched', null], ['reverse', null]]) {
    const before = await shown();
    await page.selectOption('#mSort', by);
    ok(await shown() !== '' && (await shown()).split(' ').sort().join() === before.split(' ').sort().join(), `${name} sort ${by}: ${await shown()}`);
  }
  await page.selectOption('#mSort', 'title');
  ok(await shown() === 'f1 f2 f3 e1 e2', name + ' by title: ' + await shown());
  await page.selectOption('#mSort', 'oldest');
  ok(await shown() === 'f1 f2 f3 e1 e2', name + ' oldest first: ' + await shown());

  await page.fill('#mFind', 'film');
  await press('Move Film 3 up');
  await page.fill('#mFind', '');
  ok(await shown() === 'f1 f3 f2 e1 e2', name + ' arrow during a search: ' + await shown());

  await page.check('#mRows li:nth-child(1) input[type=checkbox]');
  await page.click('#mBottom');
  ok(await shown() === 'f3 f2 e1 e2 f1', name + ' to the bottom: ' + await shown());
  await page.click('#mNone');
  await page.click('#mWatched');
  await page.click('#mRemove');
  ok(await shown() === 'f3 e2 f1' && (await page.textContent('#mSummary')).includes('2 removed'), name + ' removed watched: ' + await shown());

  t.answer = false;
  ok((await t.click('#mSave')).startsWith('Cancelled') && await held() === 'f3 e1 f1 e2 f2', name + ' cancel keeps the playlist');
  ok(await page.evaluate(() => { $('mList').value = ''; $('mList').onchange(); return !!S.edit; }), name + ' unsaved changes are not dropped silently');
  t.answer = true;
  const saved = await t.click('#mSave');
  ok(saved.startsWith('Saved "Mine"') && await held() === 'f3 e2 f1' && await page.isDisabled('#mSave'), name + ' saved: ' + saved);
  const undone = await t.click('#mUndo');
  ok(await held() === 'f3 e1 f1 e2 f2' && await shown() === 'f3 e1 f1 e2 f2', name + ' undone: ' + undone);

  // changed somewhere else after it was opened
  await press('Move Film 3 down');
  await page.evaluate(() => updatePlaylist(S.edit.id, S.edit.before.slice(1)));
  ok((await t.click('#mSave')).includes('changed somewhere else') && await held() === 'e1 f1 e2 f2', name + ' does not overwrite it');
  await t.click('#mReset');
  ok(await shown() === 'e1 f1 e2 f2', name + ' read again');

  // the server loses a film's details: it stays in the playlist through a reorder
  await page.evaluate(() => call('POST', '/_forget', {query: {ref: 'tt0000001'}}));
  await page.evaluate(() => openPlaylist(S.edit.id));
  ok((await page.textContent('#mRows')).includes('Unknown item') && await shown() === 'e1 f1 e2 f2', name + ' unknown item listed');
  await page.selectOption('#mSort', 'reverse');
  const reordered = await t.click('#mSave');
  ok(reordered.startsWith('Saved') && await held() === 'f2 e2 f1 e1', `${name} kept through a reorder: ${await held()} ${reordered}`);
  await t.click('#mUndo');
  ok(await held() === 'e1 f1 e2 f2', name + ' and through undo: ' + await held());

  await page.fill('#mName', 'Renamed');
  ok((await t.click('#mRename')) === 'Renamed to "Renamed".' && await held('Renamed') === 'e1 f1 e2 f2', name + ' renamed');
  t.answer = false;
  ok((await t.click('#mDelete')).startsWith('Cancelled') && (await t.playlists()).length === 2, name + ' delete can be cancelled');
  t.answer = true;
  ok((await t.click('#mDelete')) === 'Deleted "Renamed".' && (await t.playlists()).map(p => p.name).join() === 'Other' &&
    await page.isHidden('#editor') && await page.isHidden('#mUndo'), name + ' deleted');

  await page.check('#modeImport', {force: true});
  ok(await page.isVisible('#listBox') && await page.isHidden('#manageBox') && (await page.textContent('#serverTitle')).startsWith('3.'), name + ' back to import');
  const report = await page.evaluate(() => report());
  ok(!['test-jellyfin-key', 'test-user', 'test-secret'].some(x => report.includes(x)), name + ' report leaves out sign-in details');

  await page.setViewportSize({width: 390, height: 800});
  await page.check('#modeManage', {force: true});
  await t.done();
  await openOne('Other (1)');
  await page.evaluate(async () => {
    const eps = (await listEpisodes(itemId('series', 'tt9000002'))).map(x => x.id);
    await updatePlaylist(S.edit.id, [itemId('movie', 'tt0000005'), ...eps]);
    await openPlaylist(S.edit.id);
    $('debug').open = false;
  });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' fits a phone');
  await t.shot(`manage-${name}.png`);
  ok(!t.errors.length, name + ' no script errors ' + t.errors);
  await t.browser.close();
}
