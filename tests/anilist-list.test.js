// Reading an AniList list by username and making a playlist from it. AniList is answered from here; every title is made up.
const {ok, serve, csv, open, run} = require('./helpers');

const entry = (mediaId, english, year, format = 'TV', status = 'FINISHED', score = 0, createdAt = 0) =>
  ({mediaId, score, createdAt, media: {format, status, title: {english, romaji: english ? `${english} romaji` : `Romaji ${mediaId}`}, startDate: {year, month: 1, day: 1}}});
const list = (name, status, entries, isCustomList = false) => ({name, status, isCustomList, entries});
const LISTS = [
  list('Favourite films', null, [entry(3, 'A Film', 2016, 'MOVIE')], true),
  list('Completed', 'COMPLETED', [entry(1, 'Old Show', 2001)]),
  list('Watching', 'CURRENT', [entry(2, 'Newer Show', 2020), entry(3, 'A Film', 2016, 'MOVIE'), entry(4, null, 2010, 'OVA'),
    entry(2, 'Newer Show', 2020), entry(5, 'Coming Soon', null, 'TV', 'NOT_YET_RELEASED')]),
  list('Paused', 'PAUSED', []),
];

run(async () => {
  const server = await serve('mock_aiostreams.py', '--quick');
  const t = await open(), {page} = t;
  const asked = [];
  await page.route('https://graphql.anilist.co/**', route => {
    const {variables, query} = route.request().postDataJSON();
    asked.push({name: variables.name, query});
    const send = (status, body, headers = {}) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(body),
      headers: {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-RateLimit-Reset', ...headers}});
    if (variables.name === 'nobody') return send(404, {errors: [{message: 'User not found', status: 404}], data: null});
    if (variables.name === 'busy') return send(429, {errors: [{message: 'Too Many Requests.', status: 429}], data: null},
      {'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + 30)});
    send(200, {data: {MediaListCollection: {lists: variables.name === 'empty' ? [] : LISTS}}});
  });
  const load = async name => { await page.fill('#aniUser', name); return t.click('#aniLoad'); };
  const rows = () => page.evaluate(() => S.rows.map(r => `${r.tt} ${r.kind} ${r.on ? 'on' : 'off'}`).join(', '));

  await t.connect(server.url).catch(() => {});
  await page.check('#byQuick', {force: true});
  await t.click('#quick');
  await page.check('#srcAni', {force: true});

  ok((await load('https://anilist.co/user/SecretFan/animelist')).includes('Showing "Watching": 4 titles'), 'a profile link works');
  ok(asked.at(-1).name === 'SecretFan' && asked.at(-1).query.includes('forceSingleCompletedList: true'), 'asks for that user');
  ok(JSON.stringify(await page.$$eval('#aniList option', o => o.map(x => x.textContent))) ===
    '["Watching (5)","Completed (1)","Favourite films (1)"]', 'standard lists first, empty ones left out');
  ok(await rows() === 'anilist:4 show on, anilist:3 movie on, anilist:2 show on, anilist:5 show off', 'oldest first: ' + await rows());
  ok((await page.textContent('#rows')).includes('Romaji 4') && (await page.textContent('#rows')).includes('Not released yet'), 'titles and flags');
  await t.shot('anilist.png');

  await page.selectOption('#aniList', {label: 'Completed (1)'});
  ok(await rows() === 'anilist:1 show on' && asked.length === 1, 'switching list asks nothing again');

  const report = await page.evaluate(() => report());
  ok(!/secretfan/i.test(report) && report.includes('List source: AniList'), 'the report leaves out the username');

  ok((await load('nobody')).includes('no public list for that username'), 'unknown user');
  ok(await page.isHidden('#aniPick') && await rows() === '', 'an earlier list is cleared');
  ok(/Try again in (29|30|31)s/.test(await load('busy')), 'rate limit');
  ok((await load('empty')).includes('no anime on its public lists'), 'empty account');
  ok((await load('two words')).startsWith('Enter your AniList username'), 'not a username');

  await load('SecretFan');
  await page.reload();
  ok(await page.isChecked('#srcAni') && await page.inputValue('#aniUser') === 'SecretFan', 'remembered');
  await page.check('#srcImdb', {force: true});
  await page.setInputFiles('#file', csv([['tt0000001', 'A film', 'Movie']]));
  await page.waitForFunction(() => S.rows.length === 1);
  ok(!(await page.textContent('#need')).includes('AniList'), 'another list can be built again');
  await page.click('#forget');
  ok(await page.inputValue('#aniUser') === '', 'forgotten');

  await page.setViewportSize({width: 390, height: 800});
  await page.check('#srcAni', {force: true});
  await page.fill('#aniUser', 'SecretFan');
  await t.click('#aniLoad');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await t.shot('anilist-phone.png');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();

  for (const [server, flag, path] of [['AIOStreams', '--quick', ''], ['AIOMetadata', '--aiometadata', '/jellyfin/test-user']]) await builds(server, flag, path);
  await heldBack();
});

/* A server can call an OVA or special unaired only because it has no date for it. AniList knows it is over. */
async function heldBack() {
  const server = await serve('mock_aiostreams.py', '--quick');
  const t = await open(), {page} = t;
  const entries = [entry(109, 'Finished Special', 2014, 'SPECIAL'), entry(110, 'Running Show', 2015, 'TV', 'RELEASING')];
  await page.route('https://graphql.anilist.co/**', route => route.fulfill({status: 200, contentType: 'application/json',
    headers: {'Access-Control-Allow-Origin': '*'}, body: JSON.stringify({data: {MediaListCollection: {lists: [list('Watching', 'CURRENT', entries)]}}})}));
  await page.fill('#server', server.url);
  await page.click('#quick');
  await t.done();
  await page.check('#srcAni', {force: true});
  await page.fill('#aniUser', 'Viewer');
  await t.click('#aniLoad');
  const built = await t.click('#build');
  const held = (await t.playlists())[0].ids.map(id => parseInt(id.slice(6, 18), 16));
  ok(built.startsWith('Created') && String(held) === '109', 'a finished entry with no air date is added: ' + held);
  ok(await page.evaluate(() => S.rows[1].problems.join()) === 'No aired episodes found', 'a running one is left out');
  await t.browser.close();
}

/* 101 is a series to the addon, 102 anime; films 103 and 104 likewise. 105 is only specials, 106 comes back
   with two seasons, and there is nothing on 107 or the film 108. */
const WATCH = [list('Watching', 'CURRENT', [
  entry(101, 'Series Show', 2010, 'TV', 'FINISHED', 50, 300), entry(102, 'Anime Show', 2011, 'TV', 'FINISHED', 90, 100),
  entry(103, 'Film One', 2012, 'MOVIE', 'FINISHED', 0, 500), entry(104, 'Film Two', 2013, 'MOVIE', 'FINISHED', 70, 200),
  entry(105, 'Specials', 2014, 'SPECIAL', 'FINISHED', 0, 400), entry(106, 'Franchise', 2015, 'TV', 'FINISHED', 0, 600),
  entry(107, 'Unknown Show', 2016), entry(108, 'Unknown Film', 2017, 'MOVIE'),
]), list('Planning', 'PLANNING', [entry(101, 'Series Show', 2010)])];

async function builds(name, flag, path) {
  const server = await serve('mock_aiostreams.py', flag);
  const t = await open(), {page} = t;
  await page.route('https://graphql.anilist.co/**', route => route.fulfill({status: 200, contentType: 'application/json',
    headers: {'Access-Control-Allow-Origin': '*'}, body: JSON.stringify({data: {MediaListCollection: {lists: WATCH}}})}));
  await page.fill('#server', server.url + path);
  await page.click('#quick');
  await t.done();
  await page.check('#srcAni', {force: true});
  const load = async () => { await page.fill('#aniUser', 'Viewer'); return t.click('#aniLoad'); };
  await load();
  ok(await page.inputValue('#name') === 'AniList Watching' && await page.isEnabled('#build'), name + ' named after the list');

  // the made-up numbers inside what a playlist holds, one per item
  const held = async () => (await t.playlists())[0].ids.map(id => parseInt(id.slice(6, 18), 16));
  const problems = () => page.evaluate(() => S.rows.filter(r => r.problems.length).map(r => r.tt.slice(8) + ': ' + r.problems.join()).join(' / '));
  const checked = await t.click('#check');
  ok(checked.startsWith('13 items ready'), name + ' check: ' + checked);
  const said = await problems();
  ok(/^106: Check this one: your server gave 2 seasons[^/]* \/ 107: Your server has no episode list[^/]* \/ 108: No metadata/.test(said),
    name + ' problems: ' + said);
  const built = await t.click('#build');
  ok(built.startsWith('Created "AniList Watching"') && String(await held()) === '101,101,101,102,102,103,104,105,105,106,106,106,106',
    name + ' created, oldest first: ' + await held());

  await page.locator('#rows tr').nth(5).locator('input[type=checkbox]').uncheck();
  await page.selectOption('#aniOrder', 'score');
  ok(await page.evaluate(() => S.rows.map(r => r.tt.slice(8) + (r.on ? '' : '-')).join()) === '102,104,101,103,105,106-,107,108',
    name + ' score order keeps the tick');
  const updated = await t.click('#build');
  ok(updated.startsWith('Updated') && String(await held()) === '102,102,104,101,101,101,103,105,105', name + ' updated: ' + await held());
  for (const [order, expected] of [['newest', '108,107,106,105,104,103,102,101'], ['title', '102,103,104,106,101,105,108,107'],
    ['added', '102,104,101,105,103,106,107,108']]) {
    await page.selectOption('#aniOrder', order);
    const got = await page.evaluate(() => S.rows.map(r => r.tt.slice(8)).join());
    ok(got === expected, `${name} ${order}: ${got}`);
  }

  await page.fill('#name', 'My anime');
  await t.click('#build');
  await page.selectOption('#aniList', {label: 'Planning (1)'});
  ok(await page.inputValue('#name') === 'AniList Planning', name + ' each list has its own name');
  await page.selectOption('#aniList', {label: 'Watching (8)'});
  ok(await page.inputValue('#name') === 'My anime', name + ' the name used comes back');

  await page.reload();
  await page.check('#byQuick', {force: true});
  await page.click('#quick');
  await t.done();
  await load();
  ok(await page.inputValue('#aniOrder') === 'added' && await page.inputValue('#name') === 'My anime' &&
    (await page.textContent('#build')) === 'Update playlist', name + ' order, list and name remembered');
  ok(!t.errors.length, name + ' no script errors ' + t.errors);
  await t.browser.close();
}
