'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('1. Profile has no rogue "+ New" highlight circle injected above PFP', () => {
  const stories = read('stories.js');
  assert.doesNotMatch(stories, /drawHighlights\s*\(/, 'stories.js must not inject .nst-hl-row onto Profile');
  assert.doesNotMatch(stories, /className\s*=\s*['"]nst-hl-row['"]/);
});

test('2. Profile/Settings removes stray LETSNAVI Premium button, moves App Store rating link to bottom, compacts Settings', () => {
  const premium = read('premium.js');
  assert.doesNotMatch(premium, /pfSavedToggle.*LETSNAVI Premium|insertAdjacentHTML\(['"]beforebegin['"],\s*['"]<button[^>]*>LETSNAVI Premium/);
  assert.match(premium, /pfAbout\.insertAdjacentHTML\(['"]beforebegin['"],\s*['"]<a class="ln-rate"/);
  assert.match(premium, /trial_days === 14 \? 14 : 0/, 'premium.js trial typo must be fixed to : 0');

  const settings = read('settings.js');
  assert.match(settings, /compactStaticSections/);
  assert.match(settings, /pf-fold/, 'Preferences must be collapsible to compact Settings');
  assert.match(settings, /html\[data-theme=light\] \.stf input/);
});

test('3. Plan my day hides Ask NAVI bottom bar, shortcuts, and budget filter chips', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /_naviMode\(m\);?\s*\$\('apForm'\)\.hidden=false;/);
  assert.match(html, /#askPanel\.planning #apForm,#askPanel\.planning #ccQuick,#askPanel\.planning #naviChipsBar/);
  assert.match(html, /\$\('apForm'\)\.hidden=m!=='ask'/);
});

test('4. Plan my day form uses uniform full-width 2-column grid with stretched controls', () => {
  const html = read('index.html');
  assert.match(html, /\.plgrid\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
  assert.match(html, /\.plgrid select,\.plgrid input\{width:100%;height:44px/);
  assert.match(html, /class="pl-full"><select|class="pl-full">Dietary/);
});

test('5. Profile grid enforces uniform 3:4 aspect-ratio with absolute object-fit:cover tiles (zero gaps)', () => {
  const profile = read('profile_social.js');
  assert.match(profile, /\.pfsgrid button\{[^}]*aspect-ratio:3\/4!important/);
  assert.match(profile, /\.pfsgrid button img\{[^}]*position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:cover!important/);
  assert.match(profile, /pfs-vbadge/, 'Video posts in grid should show play badge without mounting <video>');

  const follows = read('follows.js');
  assert.match(follows, /\.pfsgrid button\{[^}]*aspect-ratio:3\/4!important/);
  assert.match(follows, /\.pfsgrid button img\{[^}]*position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:cover!important/);
});

test('6. Video posting & composer 3:4 locked stage sizing', () => {
  const stories = read('stories.js');
  assert.match(stories, /accept="\$\{orbit && films \? '' : 'image\/\*,'\}video\/mp4,video\/quicktime,video\/webm"/);
  assert.match(stories, /class="ig-stage-vid"/);
  assert.match(stories, /width\s*=\s*`min\(100%, calc\(54vh \* \$\{RATIO_NUM\}\)\)`/);
  assert.match(stories, /MAX_VIDEO_BYTES = 50 \* 1024 \* 1024/);
  assert.match(stories, /previewBlobUrl && previewBlobUrl !== previewUrl/);
  assert.match(stories, /body:\s*JSON\.stringify\(\{\s*text\s*\}\)/, 'Story reply must send {text}');
  assert.match(stories, /location_text.*slice\(0,\s*80\)/);
  assert.match(stories, /Delete story/);
});

test('7. Video feed playback, Video DMs, and Message/Photo/Video reactions UI are wired', () => {
  const social = read('social.js');
  assert.match(social, /IntersectionObserver/, 'Feed videos must autoplay 1 at a time via IntersectionObserver');
  assert.match(social, /class="nvs-vid"/);
  assert.match(social, /Photo or video/);
  assert.match(social, /Record video/);
  assert.match(social, /nvs-rx-bar/);
  assert.match(social, /nvs-rx-chips/);
  assert.match(social, /\/reaction/);
  assert.match(social, /Delete post/);
  assert.match(social, /Delete comment/);
  assert.match(social, /\.nvs-b\{[^}]*flex:none/);
  assert.match(social, /\.nvs-msgs\{[^}]*min-height:0/);
  assert.match(social, /\.nvs-b\{[^}]*overflow:visible/);
  assert.match(social, /z-index:88/, 'Reaction bar must float at z-index 88');
  assert.match(social, /z-index:91/, 'Action sheet must sit above composer (z:76)');
});

test('8. Critical REVIEW fixes applied across index.html, profile_social.js, heat_core.js', () => {
  const html = read('index.html');
  // a ?story= link stays on this map: since 24 Dec 2026 no word in an address sends anyone to the older app (app-review.test.cjs, 4)
  assert.doesNotMatch(html, /NAVI_CLASSIC/);
  assert.doesNotMatch(html, /src="camera\.js/, 'Dead camera.js script must be removed');
  assert.match(html, /body\.pageopen #wxPanel,body\.askopen #wxPanel/);
  const filterBtnLine = html.split(/\r?\n/).find(l => l.includes("$('filterBtn').addEventListener"));
  assert.ok(filterBtnLine, 'filterBtn click handler must exist');
  assert.doesNotMatch(filterBtnLine, /clearFilter/, '#filterBtn must not clear active filters on open');
  assert.match(html, /NAVI_OPEN_MY_PLANS=\(\)=>\{openTab\('profile'\);try\{window\.NAVI_PROFILE&&NAVI_PROFILE\.settings/);

  const profile = read('profile_social.js');
  assert.doesNotMatch(profile, /pfsXp|show_xp/, 'XP is a currency and is never on the profile page (Ammar, 24 December 2026)');
  assert.doesNotMatch(html, /data-pfxp/);
  assert.match(profile, /let gridSeq = 0;/, 'loadGrid must guard stale responses');

  const heat = read('heat_core.js');
  assert.match(heat, /p\.ra != null \? p\.ra : p\.s/);
});

test('9. Messages show user PFP with story ring, tap PFP to view story or profile, tap name for profile', () => {
  const stories = read('stories.js');
  assert.match(stories, /window\.NAVI_STORIES\s*=/);
  assert.match(stories, /openForUser:/);
  assert.match(stories, /forUser:/);

  const social = read('social.js');
  assert.match(social, /nvs-dm-avbtn/);
  assert.match(social, /nvs-dm-meta/);
  assert.match(social, /nvs-m-av/);
  assert.match(social, /NAVI_STORIES\.openForUser/);
  assert.match(social, /NAVI_PEOPLE\.open/);
});

test('10. Signed-in users never see signed-out/unloaded flash; tabs preload and preserve state', () => {
  const html = read('index.html');
  assert.match(html, /<div class="signin" hidden><div><b>Sign in to see your tickets and XP/);
  assert.match(html, /const _warmAll=/);
  assert.match(html, /NAVI_PREM_CHECK/);

  const premium = read('premium.js');
  assert.match(premium, /atlas\.premCache\.v1/);
  assert.doesNotMatch(premium, /if \(community\.hidden\) \{ if \(document\.querySelector\("#pgWallet"\)\.hidden\) \{ \+\+ticket; pending=false; paint\(null\); \}/);

  const profile = read('profile_social.js');
  assert.match(profile, /atlas\.profCache\.v1/);
  assert.match(profile, /preload:\s*\(\)\s*=>\s*load\(false\)/);
  assert.match(profile, /if \(isSignedIn\) \{/);

  const settings = read('settings.js');
  assert.match(settings, /if \(isSignedInFlag\(\)\)/);

  const stories = read('stories.js');
  assert.doesNotMatch(stories, /if \(!signedIn\(\) \|\| !pg \|\| pg\.hidden/);
});
