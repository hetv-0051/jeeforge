/* Renders every JEEForge icon from tools/brand/mark.html. Run: NODE_PATH=$(npm root -g) node tools/brand/make_icons.js */
const { chromium } = require('playwright'); const path = require('path');
const R = path.join(__dirname, '..', '..'); const RES = R + '/android/project/app/src/main/res/';
const JOBS = [
  ...[48, 72, 96, 144, 192, 512].map((n) => ['round', n, 'icons/icon-' + n + '.png']),
  ['round', 32, 'icons/favicon-32.png'], ['full', 180, 'icons/apple-touch-icon.png', true],
  ['full', 192, 'icons/maskable-192.png'], ['full', 512, 'icons/maskable-512.png'],
  ['round', 256, 'img/04143dac943c.png'],                                   // in-app logo (splash + sign-in)
  ...[['mdpi', 48, 82, 300], ['hdpi', 72, 123, 450], ['xhdpi', 96, 164, 600], ['xxhdpi', 144, 246, 900], ['xxxhdpi', 192, 328, 1200]].flatMap(([d, l, m, sp]) => [
    ['round', l, RES + 'mipmap-' + d + '/ic_launcher.png'], ['full', m, RES + 'mipmap-' + d + '/ic_maskable.png'], ['round', Math.round(sp * 0.5), RES + 'drawable-' + d + '/splash.png', false, sp]]),
  ['full', 512, 'android/project/store_icon.png', true], ['full', 512, 'store-listing/play/app-icon-512.png', true],
  ['feature', 0, 'store-listing/play/feature-graphic.png', true],
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 1300 } });
  await p.goto('file://' + __dirname + '/mark.html'); await p.waitForTimeout(400);
  for (const [kind, n, out, opaque, canvas] of JOBS) {
    await p.evaluate(([k, s, c]) => { draw(k, s); const st = document.getElementById('stage'); st.style.width = c ? c + 'px' : ''; st.style.height = c ? c + 'px' : '';
      st.style.display = c ? 'flex' : 'block'; st.style.alignItems = 'center'; st.style.justifyContent = 'center'; }, [kind, n, canvas || 0]);
    await p.evaluate(() => document.fonts.ready);
    const el = await p.$(kind === 'feature' ? '#stage > div' : (canvas ? '#stage' : '#stage svg'));
    await el.screenshot({ path: path.isAbsolute(out) ? out : R + '/' + out, omitBackground: !opaque });
  }
  await b.close(); console.log('icons written:', JOBS.length);
})();
