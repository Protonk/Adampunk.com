// After building, run node checks/bee-webkit.cjs with Playwright and its
// WebKit browser installed. Serve only the local dist files in this context.
const { webkit } = require('playwright');
const { resolve, sep } = require('node:path');
const assert = require('node:assert/strict');

async function check() {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const root = resolve(__dirname, '../dist');
    const host = 'http://bee.test';
    let fail = true;
    await page.route('**/*', (route) => {
      const { origin, pathname } = new URL(route.request().url());
      if (fail && pathname === '/bee/record.json') return route.fulfill({ status: 503 });
      const path = resolve(root, '.' + (pathname === '/bee/' ? '/bee/index.html' : pathname));
      if (origin !== host || !path.startsWith(root + sep)) return route.abort();
      return route.fulfill({ path });
    });
    const by = (id) => page.locator('#' + id);
    const tap = async (id) => {
      await by(id).tap();
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    const open = async (hash) => {
      await page.goto(host + '/bee/' + hash);
      await page.waitForSelector('main.ready');
    };
    // Discover the actual painted label in this font, without hard-coding its coordinates.
    await page.addInitScript(() => {
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (word, x, y, ...args) {
        if (this.canvas.id === 'lantern' && word === 'palama') {
          window.palama = [x + this.measureText(word).width / 2, y];
        }
        return fill.call(this, word, x, y, ...args);
      };
    });
    await page.goto(host + '/bee/#deals');
    await by('retry').waitFor();
    assert(await by('play').isHidden());
    fail = false;
    await tap('retry');
    await page.waitForFunction(() => window.palama);
    await page.touchscreen.tap(...await page.evaluate(() => window.palama));
    await page.waitForFunction(() => document.getElementById('dealNo').textContent !== '1');
    assert.equal(await by('pairings div:first-child button:last-child').textContent(), 'palama');
    await tap('undoDeal');
    assert.equal(await by('dealTime').inputValue(), '1');
    assert(await by('prevDeal').isDisabled());
    for (let i = 1; i <= 7; i++) await tap('pairings div:nth-child(' + i + ') button:first-child');
    assert(await by('pairings div:last-child button:last-child').isDisabled());
    assert(await by('nextDeal').isDisabled());
    await tap('history');
    await tap('deals');
    assert.equal(await by('of').textContent(), 'of 1');
    await tap('unpin');
    await tap('history');
    await tap('find');
    await by('search').fill('tettigoniid');
    await tap('matches button:first-child');
    const time = await by('time').inputValue();
    await tap('still');
    assert.equal(await by('time').inputValue(), '21');
    await tap('still');
    assert.equal(await by('trail button').count(), 14);
    await tap('deals');
    await tap('nextDeal');
    await tap('deals');
    assert.equal(await by('time').inputValue(), time);
    assert.equal(await by('trail button').count(), 14);
    const first = by('trail button').first();
    await first.press('Enter');
    await page.waitForFunction(() => document.getElementById('place').textContent.startsWith('Round 2 '));
    assert(await first.evaluate((b) => document.activeElement === b));

    await tap('deals');
    await tap('nextDeal');
    await tap('showDeal');
    assert.equal(await by('attempt').textContent(), 'Outcome unknown');
    const name = await by('who').textContent();
    await tap('letters');
    const simone = await by('slipTurn option').filter({ hasText: 'tettigoniid' }).getAttribute('value');
    await by('slipTurn').selectOption(simone);
    assert.match(await by('loupe').getAttribute('aria-label'), /tettogoniid/);
    await tap('earlier');
    assert.match(await by('gauge').textContent(), /417/);
    assert.match(await by('loupe').getAttribute('aria-label'), /tettogoniid/);
    await tap('branch');
    await tap('history');
    await tap('restore');
    assert.equal(await by('who').textContent(), name);
    assert.equal(await by('attempt').textContent(), 'Co-champion');
    await tap('branch');
    // A late dictionary response should annotate results in place.
    let release;
    const pending = new Promise((done) => { release = done; });
    await page.route('**/bee/webster.json', async (route) => {
      await pending;
      return route.fallback();
    });
    await tap('openIndex');
    await page.getByRole('button', { name: 'Show more' }).tap();
    const sixtyFirst = by('rootResults .wordLine').nth(60).locator('[data-turn]');
    const focused = () => sixtyFirst.evaluate((row) => row === document.activeElement);
    assert(await focused());
    release();
    await by('coverage a').first().waitFor();
    assert.equal(await by('rootResults .wordLine').count(), 120);
    assert(await focused());
    await tap('lexicon .close');
    await tap('returnTurn');
    assert.equal(await by('word').textContent(), 'grandiloquent');
    assert.match(await by('attempt').textContent(), /grandiliquent/);
    await tap('find');
    await by('search').fill('D’Sa');
    assert.match(await by('matches').textContent(), /Nicholas D'Sa/);
    await by('search').fill('#11');
    await tap('matches button:first-child');
    assert.match(await by('who').textContent(), /Ganesh Nair/);
    assert(await by('play').isDisabled());
    await page.keyboard.press('Escape');
    await tap('finals');
    await by('time').press('ArrowLeft');
    assert.equal(await by('time').inputValue(), '9');
    await by('time').press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#place').textContent.includes('2 of 16'));
    await by('time').press('End');
    await by('finale').waitFor();
    assert.equal(await by('eight button').count(), 8);
    assert.equal(await by('run').textContent(), '47 in a row');
    for (const [width,height] of [[320,454],[568,256],[390,844],[768,1024],[1340,840]]) {
      await page.setViewportSize({ width, height });
      const clipped = await page.evaluate(() => Array.from(
        document.querySelectorAll('nav button, #eight button, #controls button, footer button'),
      ).filter((button) => {
        const box = button.getBoundingClientRect();
        return box.width && (box.left < 0 || box.right > innerWidth + 1 || box.top < 0 ||
          box.bottom > innerHeight + 1 || button.scrollWidth > button.clientWidth + 2);
      }).map((button) => button.textContent));
      assert.deepEqual(clipped, [], width + ' × ' + height);
    }
    await tap('eight button:last-child');
    assert.match(await by('who').textContent(), /Rohan Raja/);
    await tap('who');
    assert.equal(await by('finals').getAttribute('aria-pressed'), 'true');
    await tap('letters');
    const firstWord = await by('slipTurn option').nth(1).textContent();
    await by('slipTurn').selectOption({ index: 1 });
    await tap('slipWho');
    assert(firstWord.includes(await by('word').textContent()));
    assert.match(await by('place').textContent(), /Round 9/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

check().then(() => console.log('Bee WebKit checks passed.')).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
