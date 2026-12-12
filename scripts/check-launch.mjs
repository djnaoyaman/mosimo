import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 2 && args[0] === '--out'), 'Use --out <launch folder>');
const output = path.resolve(project, args[1] || 'launch-dist');
const manifest = JSON.parse(fs.readFileSync(path.join(output, '.launch-manifest.json'), 'utf8'));
const { pages, baseUrl, siteRoot } = manifest;
const base = new URL(baseUrl);
const data = JSON.parse(fs.readFileSync(path.join(output, 'content.json'), 'utf8'));
const app = fs.readFileSync(path.join(output, 'app.js'), 'utf8');
const decode = value => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(match => [match[1], decode(match[2])]));
const pngSize = filename => {
  const png = fs.readFileSync(path.join(output, 'assets', filename));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filename} must be a PNG`);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};
assert.deepEqual(pngSize('ogp.png'), [1200, 630]);
assert.deepEqual(pngSize('apple-touch-icon.png'), [180, 180]);
for (const size of [192, 512]) assert.deepEqual(pngSize(`icon-${size}.png`), [size, size]);
assert.deepEqual(pngSize('favicon-32.png'), [32, 32]);
assert.equal(pages.length, 7 + data.topics.length + data.practices.length + data.cases.length);
assert.equal(new Set(pages.map(page => page.path)).size, pages.length, 'Static paths must be unique');

let localReferences = 0;
function checkLocal(value, relativePage, isNavigation = false) {
  if (!value || value.startsWith('#') || /^(?:tel|mailto|data|blob):/.test(value)) return;
  const url = new URL(value, new URL(relativePage, baseUrl));
  if (url.origin !== base.origin) return;
  // An absolute link may lead to another site hosted under the same GitHub Pages origin.
  // Assets and relative links must still resolve inside this project's output.
  if (isNavigation && /^https?:\/\//i.test(value) && !url.pathname.startsWith(siteRoot)) return;
  assert(url.pathname.startsWith(siteRoot), `Local reference leaves site root: ${value}`);
  let relative = decodeURIComponent(url.pathname.slice(siteRoot.length));
  if (!relative || relative.endsWith('/')) relative += 'index.html';
  const file = path.resolve(output, relative);
  assert(file.startsWith(`${output}${path.sep}`), `Unsafe local reference ${value}`);
  assert(fs.existsSync(file) && fs.statSync(file).isFile(), `Missing local reference ${value} in ${relativePage}`);
  localReferences += 1;
}
function verifyHtml(html, page, is404 = false) {
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => attrs(match[0]));
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => attrs(match[0]));
  const meta = (key, field = 'name') => {
    const matches = metas.filter(item => item[field] === key);
    assert.equal(matches.length, 1, `${page.path}: exactly one ${key}`);
    return matches[0].content;
  };
  const canonical = new URL(page.path, baseUrl).href;
  assert.equal(links.filter(item => item.rel === 'canonical').length, 1);
  assert.equal(links.find(item => item.rel === 'canonical').href, canonical);
  assert.equal(meta('og:url', 'property'), canonical);
  assert.equal(meta('og:title', 'property'), page.title);
  assert.equal(meta('description'), page.description);
  assert.equal(meta('og:description', 'property'), page.description);
  assert.equal(meta('og:image', 'property'), new URL('assets/ogp.png', baseUrl).href);
  assert.equal(meta('og:image:width', 'property'), '1200');
  assert.equal(meta('og:image:height', 'property'), '630');
  assert.equal(meta('og:locale', 'property'), 'ja_JP');
  assert.equal(meta('og:site_name', 'property'), 'もしもの話');
  assert.equal(meta('author'), 'MINA');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), meta('og:image', 'property'));
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt', 'property'));
  assert(meta('viewport').includes('width=device-width'));
  assert(meta('robots').includes(is404 ? 'noindex' : 'index'));
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  assert(main && main.length > 150, `${page.path}: readable HTML must exist before JavaScript`);
  assert(!/じゅんびしています|class="loading"/.test(main), `${page.path}: loading placeholder in source`);
  assert(!/\[[^\]|]+\|[^\]]+\]/.test(main), `${page.path}: unconverted ruby in source`);
  assert(!/\bundefined\b|\[object Object\]/.test(main), `${page.path}: invalid rendered content`);
  const json = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(json.length, 1);
  const graph = JSON.parse(json[0][1])['@graph'];
  assert(graph.some(item => item['@type'] === 'Person' && item.name === 'MINA'));
  assert(graph.some(item => item['@type'] === 'WebPage' && item.url === canonical));
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b[^>]*>/gi)) {
    const tag = attrs(match[0]);
    if (tag.href) checkLocal(tag.href, page.path, match[1].toLowerCase() === 'a');
    if (tag.src) checkLocal(tag.src, page.path);
  }
  if (!is404) {
    const htmlAttrs = attrs(html.match(/<html\b[^>]*>/i)[0]);
    assert.equal(htmlAttrs['data-initial-route'], page.route);
    assert.equal(htmlAttrs['data-site-root'], siteRoot);
  }
}
for (const page of pages) verifyHtml(fs.readFileSync(path.join(output, page.path, 'index.html'), 'utf8'), page);
verifyHtml(fs.readFileSync(path.join(output, '404.html'), 'utf8'), { path: '404.html', title: 'ページが見つかりません | もしもの話', description: 'おはなしや練習の一覧から、もういちど選べます。' }, true);
const sitemap = fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => decode(match[1]));
assert.deepEqual(urls, pages.map(page => new URL(page.path, baseUrl).href));
assert(fs.readFileSync(path.join(output, 'robots.txt'), 'utf8').includes(`Sitemap: ${new URL('sitemap.xml', baseUrl).href}`));
assert(fs.existsSync(path.join(output, '.nojekyll')));
const webmanifest = JSON.parse(fs.readFileSync(path.join(output, 'site.webmanifest'), 'utf8'));
assert.equal(webmanifest.start_url, siteRoot);
assert.equal(webmanifest.scope, siteRoot);
for (const icon of webmanifest.icons) checkLocal(icon.src, '');

// A small browser boundary models address changes and registered events, while
// executing the actual app handlers. No network or persisted answers are used.
function browserAt(page) {
  let requested;
  const documentEvents = new Map(), windowEvents = new Map(), nodes = new Map();
  const main = { innerHTML: '', focus() {}, scrollIntoView() {} };
  const node = name => {
    if (!nodes.has(name)) nodes.set(name, { innerHTML: '', textContent: '', attributes: {}, classList: { add() {}, remove() {} }, setAttribute(key, value) { this.attributes[key] = value; } });
    return nodes.get(name);
  };
  const document = {
    title: '', documentElement: { dataset: { initialRoute: page.route, siteRoot } },
    getElementById: id => id === 'main' ? main : node(id),
    addEventListener: (name, handler) => documentEvents.set(name, handler),
    querySelector: selector => /^(?:link|meta|\[data-action="practice-confirm")/.test(selector) ? node(selector) : null,
    querySelectorAll: () => []
  };
  const location = new URL(page.path, baseUrl);
  const window = {
    addEventListener: (name, handler) => windowEvents.set(name, handler), scrollTo() {}, scrollY: 0,
    history: { replaceState: (_, __, address) => { location.href = new URL(address, location.href).href; } }
  };
  const context = vm.createContext({ data, document, location, window, navigator: {}, URL, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, fetch: value => { requested = value; return new Promise(() => {}); } });
  vm.runInContext(app, context, { timeout: 2000 });
  const run = code => vm.runInContext(code, context, { timeout: 2000 });
  return {
    document, location, main, node, run, requested,
    load: () => run('state.data = data; route();'),
    navigate(hash) { location.hash = hash; windowEvents.get('hashchange')(); },
    backTo(address) { location.href = address; windowEvents.get('popstate')(); },
    dispatch: (name, event) => documentEvents.get(name)(event),
    click(dataset) {
      let prevented = false;
      const element = { dataset };
      documentEvents.get('click')({ target: { closest: selector => selector === '[data-action]' ? element : null }, preventDefault() { prevented = true; } });
      return prevented;
    }
  };
}

// Direct deep URLs must fetch the shared content and display their own page.
for (const prefix of ['story/', 'practice/', 'case/']) {
  const page = pages.find(item => item.path.startsWith(prefix) && item.path !== prefix);
  assert(page, `Missing sample ${prefix}`);
  const browser = browserAt(page);
  browser.load();
  const { requested, document, main } = browser;
  assert.equal(requested, `${siteRoot}content.json`);
  assert.equal(document.title, page.title, `Direct page loaded wrong route for ${page.path}`);
  assert(main.innerHTML.includes('<h1'), `No heading on ${page.path}`);
}

// Controls visible in the pre-rendered HTML can be pressed before fetch resolves.
const practice = data.practices.find(item => item.steps[0].options?.length);
assert(practice, 'Need a practice with a choice for the navigation check');
const browser = browserAt(pages.find(page => page.path === `practice/${practice.id}/`));
const beforeLoading = browser.run('JSON.stringify(state)');
assert.equal(browser.click({ action: 'practice-choice', practice: practice.id, step: '1', choice: '0' }), true);
browser.dispatch('change', { target: { matches: () => true, checked: false } });
browser.dispatch('input', { target: { id: 'record-search', value: 'loading' } });
assert.equal(browser.run('JSON.stringify(state)'), beforeLoading, 'Early controls must not change app state');
assert(browser.node('toast').textContent.length > 0, 'Early click should explain that content is loading');

// Complete an actual choice, move between pages, then restore browser history.
browser.load();
browser.click({ action: 'practice-choice', practice: practice.id, step: '1', choice: '0' });
browser.click({ action: 'practice-confirm', practice: practice.id, step: '1' });
browser.navigate(browser.location.hash);
const stepTwoUrl = browser.location.href;
assert.equal(browser.location.pathname, `${siteRoot}practice/${practice.id}/`);
assert.equal(browser.location.hash, `#/practice/${practice.id}/2`);
const progress = browser.run('JSON.stringify(state.sessions)');
assert.equal(browser.run(`state.sessions[${JSON.stringify(practice.id)}].steps[1]`), 'done');
browser.navigate('#/practice');
const hubUrl = browser.location.href;
assert.equal(browser.location.pathname, `${siteRoot}practice/`);
assert.equal(browser.location.hash, '');
browser.navigate('#/topics');
assert.equal(browser.location.pathname, `${siteRoot}topics/`);
browser.backTo(hubUrl);
assert.equal(browser.document.title, pages.find(page => page.path === 'practice/').title);
browser.backTo(stepTwoUrl);
assert(browser.main.innerHTML.includes('れんしゅう 2 / 3'), 'Back should restore the practice step');
assert.equal(browser.run('JSON.stringify(state.sessions)'), progress, 'Address changes must preserve the completed choice');

const topicId = data.topics[0].id;
for (const [route, pathname, hash] of [
  [`#/story/${topicId}/1`, `story/${topicId}/`, ''],
  [`#/story/${topicId}/2`, `story/${topicId}/`, `#/story/${topicId}/2`],
  [`#/read/${topicId}`, `story/${topicId}/`, `#/read/${topicId}`],
  [`#/done/${topicId}`, `story/${topicId}/`, `#/done/${topicId}`],
  [`#/practice-done/${practice.id}`, `practice/${practice.id}/`, `#/practice-done/${practice.id}`],
  [`#/sources/practice/${practice.id}`, 'sources/', `#/sources/practice/${practice.id}`]
]) {
  browser.navigate(route);
  assert.equal(browser.location.pathname, `${siteRoot}${pathname}`);
  assert.equal(browser.location.hash, hash);
  assert.equal(browser.node('link[rel="canonical"]').attributes.href, new URL(pathname, baseUrl).href);
  assert.equal(browser.node('meta[property="og:url"]').attributes.content, new URL(pathname, baseUrl).href);
  assert.equal(browser.node('meta[property="og:title"]').attributes.content, browser.document.title);
  assert.equal(browser.node('meta[name="twitter:title"]').attributes.content, browser.document.title);
}
console.log(`Launch checks passed for ${pages.length} static pages and 404.`);
console.log(`${localReferences} local asset/page references, PNG sizes, metadata, JSON-LD, sitemap, manifest, and direct deep-page loads verified.`);
console.log('Early controls, address synchronization, browser-back restoration, and in-memory practice progress verified.');
