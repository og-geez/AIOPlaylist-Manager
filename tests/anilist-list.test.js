// Reading an AniList list by username. AniList is answered from here; every title is made up.
const {ok, serve, csv, open, run} = require('./helpers');

const entry = (mediaId, english, year, format = 'TV', status = 'FINISHED') =>
  ({mediaId, media: {format, status, title: {english, romaji: english ? `${english} romaji` : `Romaji ${mediaId}`}, startDate: {year, month: 1, day: 1}}});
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
  ok(await page.isDisabled('#build') && await page.isDisabled('#check') && (await page.textContent('#need')).includes("isn't ready yet"),
    'no playlist from AniList yet');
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
});
