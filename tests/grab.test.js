// Reordering by the handle with a finger, on a phone-sized screen. The touches go in the way a screen reports them.
const {ok, serve, csv, open, run} = require('./helpers');

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const t = await open({touch: true, viewport: {width: 390, height: 700}}), {page} = t;
  const screen = await page.context().newCDPSession(page);
  const touch = (type, at) => screen.send('Input.dispatchTouchEvent', {type, touchPoints: at ? [at] : []});
  /* Puts a finger down on one point, slides it to another, and holds it there before lifting. */
  const swipe = async (from, to, {hold = 0, lift = 'touchEnd'} = {}) => {
    await touch('touchStart', from);
    for (let i = 1; i <= 10; i++) await touch('touchMove', {x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10});
    await page.waitForTimeout(hold);
    await touch(lift);
    await page.waitForTimeout(100);
  };
  const middle = async selector => {
    const box = await page.locator(selector).boundingBox();
    return {x: box.x + box.width / 2, y: box.y + box.height / 2};
  };
  const order = () => page.evaluate(() => S.edit.list.map(x => x.title.replace(/\D*/, '')).slice(0, 5).join(' '));
  const grab = n => `#mRows li:nth-child(${n}) .grab`;

  await t.connect(server.url);
  await page.setInputFiles('#file', csv([['tt9100001', 'A long show', 'TV Series']]));
  await page.waitForFunction(() => S.rows.length === 1);
  await page.fill('#name', 'Long');
  ok((await t.click('#build')).startsWith('Created'), 'a long playlist to work on');
  await page.check('#modeManage', {force: true});
  await t.done();
  await page.selectOption('#mList', {index: 1});
  await t.done();
  // the list in the upper part of the screen
  await page.evaluate(() => scrollTo(0, $('mRows').getBoundingClientRect().top + scrollY - 80));

  ok(await order() === '1-1 1-2 1-3 1-4 1-5', 'opened: ' + await order());
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  const size = await page.locator(grab(1)).boundingBox();
  ok(size.width >= 40 && size.height >= 40, `the handle is big enough for a finger: ${size.width}x${size.height}`);
  await t.shot('grab-phone.png');

  await swipe(await middle(grab(1)), await middle(grab(3)));
  ok(await order() === '1-2 1-3 1-1 1-4 1-5', 'dragged down: ' + await order());
  await swipe(await middle(grab(4)), await middle(grab(1)));
  ok(await order() === '1-4 1-2 1-3 1-1 1-5', 'dragged up: ' + await order());
  ok((await page.textContent('#mSummary')).includes('Not saved yet'), 'counts as a change');

  // held, the row is lifted off the list and follows the finger until put down
  const held = await middle(grab(2)), row = await page.locator('#mRows li:nth-child(2)').boundingBox();
  await touch('touchStart', held);
  for (let i = 1; i <= 10; i++) await touch('touchMove', {x: held.x, y: held.y + 8 * i});
  await page.waitForTimeout(250);
  const up = await page.locator('#lift li').boundingBox();
  ok(up.width > row.width && Math.abs(up.y + up.height / 2 - (row.y + row.height / 2) - 80) < 8, 'a held row is lifted and follows the finger');
  const slid = () => page.evaluate(() => [...$('mRows').children].slice(0, 5).map(li => Math.sign(parseInt(li.style.translate.split(' ')[1] || 0))).join(' '));
  ok(await page.locator('#mRows li.moving').count() === 1 && await slid() === '0 1 -1 0 0', 'the next row makes way, leaving a gap: ' + await slid());
  await t.shot('grab-held.png');
  await touch('touchCancel');
  await page.waitForTimeout(400);
  ok(await page.locator('#lift, #mRows li.moving, #mRows li[style*=translate]').count() === 0, 'and it is set down again');

  const before = await order();
  await swipe(await middle(grab(1)), await middle(grab(3)), {lift: 'touchCancel'});
  ok(await order() === before, 'a touch the phone takes away moves nothing');
  await page.waitForTimeout(300);
  ok(await page.locator('#lift, #mRows li.moving, #mRows li[style*=translate]').count() === 0, 'and leaves no marks');

  // a swipe anywhere else still scrolls
  const title = await middle('#mRows li:nth-child(4) .what');
  await swipe(title, {x: title.x, y: title.y - 200});
  ok(await page.evaluate(() => $('mRows').scrollTop) > 50 && await order() === before, 'swiping the title scrolls the list');
  // the swipe leaves the list coasting, and a touch during that only stops it
  await page.waitForTimeout(800);
  await page.evaluate(() => { $('mRows').scrollTop = 0; });

  // held at the bottom of the list, it scrolls on to rows that were out of sight
  const list = await page.locator('#mRows').boundingBox();
  const from = await middle(grab(1));
  await swipe(from, {x: from.x, y: Math.min(list.y + list.height, 700) - 8}, {hold: 1500});
  const landed = await page.evaluate(() => S.edit.list.findIndex(x => x.title.endsWith(' 1-4')));
  ok(landed > 12, 'carried past the rows on screen, to place ' + (landed + 1));

  const saved = await t.click('#mSave');
  ok(saved.startsWith('Saved "Long"'), 'saved: ' + saved);
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
