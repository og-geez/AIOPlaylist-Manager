// The Debugger's look-up for one AniList number, tried as each type a metadata addon might use.
const {ok, serve, open, run} = require('./helpers');

run(async () => {
  for (const [name, flag, path] of [['AIOStreams', '--quick', ''], ['AIOMetadata', '--aiometadata', '/jellyfin/test-user']]) {
    const server = await serve('mock_aiostreams.py', flag);
    const t = await open(), {page} = t;
    await page.fill('#server', server.url + path);
    await page.click('#quick');
    await t.done();
    await page.click('#debug summary');

    const look = async ref => { await page.fill('#inspect', ref); return t.click('#inspectBtn'); };
    const series = await look('anilist:101');
    ok(series.includes('found 3 episodes as series') && !series.includes('as anime'), name + ' series: ' + series);
    const anime = await look(' AniList:102 ');
    ok(anime.includes('found 2 episodes as anime') && !anime.includes('film'), name + ' anime: ' + anime);
    const film = await look('anilist:103');
    ok(film.includes('a film "A movie" as movie') && !film.includes('as anime'), name + ' film: ' + film);

    const log = await page.textContent('#log');
    ok(log.includes('anilist:101 show as anime') && log.includes('season 1: 1 2 3'), name + ' every try is in the log');
    const bytes = /anilist:101 show as series, ID ([0-9a-f]{32})/.exec(log)[1];
    ok(bytes === 'a12602000000000065ffffffff' + (flag === '--aiometadata' ? '01' : '00') + '0000', name + ' item ID ' + bytes);

    ok((await look('anilist:abc')).startsWith('Enter a tt number'), name + ' bad number is explained');
    ok(!t.errors.length, name + ' no script errors ' + t.errors);
    await t.browser.close();
  }
});
