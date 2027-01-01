import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// Source files remain editable in dist/. This script creates a separate publish folder.
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let baseValue = process.env.BASE_URL || 'https://djnaoyaman.github.io/mosimo/';
let outValue = 'launch-dist';
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === '--base-url' && args[index + 1]) baseValue = args[++index];
  else if (arg === '--out' && args[index + 1]) outValue = args[++index];
  else if (arg === '--help') {
    console.log('node scripts/build-launch.mjs [--base-url https://example.com/site/] [--out launch-dist]');
    process.exit(0);
  } else throw new Error(`Unknown or incomplete argument: ${arg}`);
}
const base = new URL(baseValue);
if (base.protocol !== 'https:' || base.search || base.hash || base.username || base.password) {
  throw new Error('BASE_URL must be an HTTPS URL without credentials, query, or fragment.');
}
base.pathname = `${base.pathname.replace(/\/+$/, '')}/`;
const baseUrl = base.href;
const siteRoot = base.pathname;
const source = path.join(project, 'dist');
const output = path.resolve(project, outValue);
if (path.dirname(output) !== project || !/^launch-dist(?:-[a-z0-9-]+)?$/.test(path.basename(output))) {
  throw new Error('--out must be launch-dist or launch-dist-<name> directly inside this project.');
}
const data = JSON.parse(fs.readFileSync(path.join(source, 'content.json'), 'utf8'));
const app = fs.readFileSync(path.join(source, 'app.js'), 'utf8');
const template = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
const siteName = 'もしもの話';
const defaultDescription = '実際の事例と公的な安全資料から、子どもと大人が一緒に話し、行動を試す防犯サイト。短いことばとふりがな、3つの練習で備えます。制作 MINA。';
const ogAlt = 'もしもの話。もしも、のとき。どうする？ 親子で、話して、やってみる。MINA';
const requiredAssets = ['ogp.png', 'favicon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
for (const name of requiredAssets) {
  if (!fs.existsSync(path.join(source, 'assets', name))) throw new Error(`Missing launch asset: assets/${name}`);
}
const plain = (value = '') => String(value).replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$1');
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const jsonForHtml = value => JSON.stringify(value).replace(/</g, '\\u003c');
const publicUrl = relative => new URL(relative, baseUrl).href;
const assetPath = name => `${siteRoot}assets/${name}`;
const safeId = id => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Unsafe content ID: ${id}`);
  return id;
};
const pages = [
  { path: '', route: '#/', description: defaultDescription },
  { path: 'about/', route: '#/about', description: '「気をつけてね」の中身。動画をきっかけに、子どもと大人が防犯を話し、いっしょに試す場所をつくった理由。MINAのエッセイと、このサイトの使い方。' },
  { path: 'help/', route: '#/help', description: 'こまったら、ひとりでかかえなくていい。子どもと大人が相談先を確認するためのページ。日本国内の緊急時と相談の窓口を、公式案内とともに掲載しています。' },
  { path: 'coverage/', route: '#/coverage', description: '事例の収集範囲と、これから補う分野を公開しています。場所、相手、手段、年齢から抜けを見つけ、子どもと大人の備えを増やします。' },
  { path: 'topics/', route: '#/topics', description: `${data.topics.length}のおはなしから、きょうの一枚を。短い問いをきっかけに、子どもと大人が話し合い、行動を試す5枚のカードです。` },
  { path: 'practice/', route: '#/practice', description: `${data.practices.length}の練習を、子どもと大人でいっしょに。えらぶ、ためす、そなえる。ことば、指さし、大人の備えを3つの手順で試します。` },
  { path: 'sources/', route: '#/sources', description: `確認した${data.cases.length}の事例と、それぞれの備え。保護者向けに、出典、確認できた捜査・裁判の段階、関連する行動の練習をまとめています。` },
  ...data.topics.map(topic => ({ path: `story/${safeId(topic.id)}/`, route: `#/story/${topic.id}/1`, description: `${plain(topic.child.description)} 子どもと大人が話して、ためす5枚のカード。「${plain(topic.child.title)}」` })),
  ...data.practices.map(practice => ({ path: `practice/${safeId(practice.id)}/`, route: `#/practice/${practice.id}/1`, description: `${plain(practice.goal)} 「${plain(practice.title)}」を、子どもと大人でいっしょに試す3つの練習。いまはパスしても、だいじょうぶ。` })),
  ...data.cases.map(record => ({ path: `case/${safeId(record.id)}/`, route: `#/case/${record.id}`, description: `保護者向けの記録「${plain(record.title)}」。公表された資料で確認できる範囲と、関連する備え、出典を掲載しています。` }))
];
const knownPaths = new Set(pages.map(page => page.path));
const minaPublic = baseUrl === 'https://djnaoyaman.github.io/mosimo/';

function render(route) {
  const main = { innerHTML: '', focus() {}, scrollIntoView() {} };
  const document = {
    title: '', documentElement: { dataset: { initialRoute: route, siteRoot } },
    getElementById: () => main, addEventListener() {}, querySelector: () => null, querySelectorAll: () => []
  };
  const context = vm.createContext({
    data, document,
    location: { hash: '', origin: base.origin, pathname: siteRoot },
    window: { addEventListener() {}, scrollTo() {}, scrollY: 0 },
    navigator: {}, URL, URLSearchParams, setTimeout, clearTimeout,
    fetch: () => new Promise(() => {})
  });
  vm.runInContext(app, context, { timeout: 2000 });
  vm.runInContext('state.data = data; state.recordLimit = data.cases.length; route();', context, { timeout: 2000 });
  if (!main.innerHTML || !document.title) throw new Error(`Failed to render ${route}`);
  return { html: main.innerHTML, title: document.title };
}

// HTML supplied to search/share crawlers uses real static URLs. app.js keeps its
// hash navigation after loading, so in-memory practice selections are preserved.
function staticHref(hash) {
  const parts = hash.slice(2).split('/').filter(Boolean);
  if (!parts.length) return siteRoot;
  let relative;
  let retainHash = false;
  if (['story', 'read', 'done'].includes(parts[0]) && parts[1]) {
    relative = `story/${parts[1]}/`;
    retainHash = parts[0] !== 'story' || (parts[2] && parts[2] !== '1');
  } else if (['practice', 'practice-done'].includes(parts[0]) && parts[1]) {
    relative = `practice/${parts[1]}/`;
    retainHash = parts[0] !== 'practice' || (parts[2] && parts[2] !== '1') || Boolean(parts[3]);
  } else if (parts[0] === 'case' && parts[1]) relative = `case/${parts[1]}/`;
  else { relative = `${parts[0]}/`; retainHash = parts.length > 1; }
  if (!knownPaths.has(relative)) throw new Error(`No static page for internal link ${hash}`);
  return `${siteRoot}${relative}${retainHash ? hash : ''}`;
}

function head(page, noindex = false) {
  const canonical = publicUrl(page.path);
  const image = publicUrl('assets/ogp.png');
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Person', '@id': `${baseUrl}#creator`, name: 'MINA' },
      { '@type': 'WebSite', '@id': `${baseUrl}#website`, url: baseUrl, name: siteName, inLanguage: 'ja', description: defaultDescription, creator: { '@id': `${baseUrl}#creator` } },
      { '@type': 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: page.title, description: page.description, inLanguage: 'ja', isPartOf: { '@id': `${baseUrl}#website` }, author: { '@id': `${baseUrl}#creator` }, primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 } }
    ]
  };
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <meta name="color-scheme" content="light">
  <meta name="description" content="${escapeHtml(page.description)}">
  <meta name="author" content="MINA">
  <meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
  <title>${escapeHtml(page.title)}</title>
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:site_name" content="${siteName}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:secure_url" content="${escapeHtml(image)}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${ogAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(page.title)}">
  <meta name="twitter:description" content="${escapeHtml(page.description)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  <meta name="twitter:image:alt" content="${ogAlt}">
  <link rel="icon" href="${assetPath('favicon.ico')}" sizes="any">
  <link rel="icon" href="${assetPath('favicon.svg')}" type="image/svg+xml">
  <link rel="icon" href="${assetPath('favicon-32.png')}" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${assetPath('apple-touch-icon.png')}" sizes="180x180">
  <link rel="manifest" href="${siteRoot}site.webmanifest">
  <link rel="stylesheet" href="${siteRoot}styles.css">
  <script type="application/ld+json">${jsonForHtml(graph)}</script>
  ${!noindex && minaPublic ? `<script src="${siteRoot}mina.js" defer></script>\n  ` : ''}${noindex ? '' : `<script src="${siteRoot}app.js" defer></script>`}
</head>`;
}

function createHtml(page, mainHtml, noindex = false) {
  let html = template
    .replace(/<html\b[^>]*>/i, `<html lang="ja" prefix="og: https://ogp.me/ns#" data-initial-route="${escapeHtml(page.route)}" data-site-root="${escapeHtml(siteRoot)}">`)
    .replace(/<head>[\s\S]*?<\/head>/i, head(page, noindex))
    .replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/i, (_, opening, closing) => `${opening}${mainHtml}${closing}`);
  html = html.replace(/href="#\/([^"]*)"/g, (_, route) => `href="${escapeHtml(staticHref(`#/${route}`))}"`);
  html = html.replace(/(src|href)="(assets\/[^"<>]+)"/g, (_, attribute, value) => `${attribute}="${siteRoot}${value}"`);
  if (!noindex && minaPublic) html = html.replace('<p class="footer-note">', '<button type="button" data-mina-settings class="mina-settings">プライバシー設定</button><p class="footer-note">');
  if (/<div class="loading">/.test(html)) throw new Error(`Unrendered main in ${page.path}`);
  return html;
}

fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(source, output, { recursive: true, filter: file => !path.basename(file).startsWith('__qa') });
const minaTarget=path.join(output, 'mina.js');
if (minaPublic) {
  const loader=fs.readFileSync(minaTarget,'utf8');
  if (!loader.includes('/*MINA_ROUTES*/[]')) throw new Error('MINA route placeholder missing');
  fs.writeFileSync(minaTarget,loader.replace('/*MINA_ROUTES*/[]',JSON.stringify(pages.map(page=>siteRoot+page.path))));
} else fs.rmSync(minaTarget,{force:true});
for (const page of pages) {
  const rendered = render(page.route);
  page.title = rendered.title;
  const target = path.join(output, page.path, 'index.html');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, createHtml(page, rendered.html));
}
const notFound = { path: '404.html', route: '#/', title: 'ページが見つかりません | もしもの話', description: 'おはなしや練習の一覧から、もういちど選べます。' };
fs.writeFileSync(path.join(output, '404.html'), createHtml(notFound, `<div class="page-container article-narrow"><p class="eyebrow">もしもの話</p><h1>もういちど、<br>えらんでみよう。</h1><p>このページは、みつかりませんでした。</p><div class="inline-actions"><a class="button primary" href="${siteRoot}practice/">れんしゅうを えらぶ</a><a class="button secondary" href="${siteRoot}">はじめに もどる</a></div><p><a href="${siteRoot}help/">こまったら、そうだんさきを みる</a></p></div>`, true));
const manifest = {
  id: siteRoot, name: siteName, short_name: siteName, description: defaultDescription,
  lang: 'ja', dir: 'ltr', start_url: siteRoot, scope: siteRoot, display: 'standalone',
  background_color: '#ffffff', theme_color: '#ffffff',
  icons: [192, 512].map(size => ({ src: assetPath(`icon-${size}.png`), sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' }))
};
fs.writeFileSync(path.join(output, 'site.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
fs.writeFileSync(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${publicUrl('sitemap.xml')}\n`);
fs.writeFileSync(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(page => `  <url><loc>${escapeHtml(publicUrl(page.path))}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(output, '.nojekyll'), '');
fs.writeFileSync(path.join(output, '.launch-manifest.json'), `${JSON.stringify({ baseUrl, siteRoot, sourceUpdatedAt: data.updatedAt, pageCount: pages.length, pages }, null, 2)}\n`);
console.log(`Built ${pages.length} static pages in ${path.relative(project, output)}/`);
console.log(`Canonical base URL ${baseUrl}`);
console.log('OGP, Twitter cards, JSON-LD, icons, manifest, sitemap, robots, and 404 generated.');
