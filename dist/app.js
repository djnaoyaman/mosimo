'use strict';

const main = document.getElementById('main');
const state = { data:null, ruby:true, choices:Object.create(null), sessions:Object.create(null), topic:null, practiceCategory:'all', topicCategory:'all', recordQuery:'', recordCategory:'all', recordPractice:'', recordLimit:12 };
const labels = ['みてみよう', 'どうする？', 'やってみよう', 'おとなのばん', 'ひとつきめよう'];

const support = [
  { title: 'いま、危険が迫っている', number: '110', tel: '110', label: '緊急の通報', text: '事件や事故など、警察にすぐ来てほしいとき。安全な場所から助けを求めてください。', hours: '緊急の事件・事故', source: 'https://www.npa.go.jp/goiken_index.html', sourceTitle: '警察庁の案内', urgent: true },
  { title: '警察に相談したい', number: '#9110', tel: '%239110', label: '警察相談専用電話', text: '緊急ではない、身の安全や困りごとの相談。', hours: '受付時間は都道府県によって異なります。時間外は当直や音声案内で対応する場合があります。', source: 'https://www.npa.go.jp/hanzaihigai/whitepaper/2025/zenbun/siryo/siryo-9.html', sourceTitle: '警察庁の相談窓口一覧' },
  { title: 'だれかに話を聞いてほしい', number: '0120-0-78310', tel: '0120078310', label: '24時間子供SOSダイヤル', text: '子どもも保護者も相談できます。家の人や先生に話しにくいときにも。', hours: '夜間・休日を含め24時間。原則、電話をかけた地域の教育委員会の相談機関につながります。', source: 'https://www.mext.go.jp/a_menu/shotou/seitoshidou/1306988.htm', sourceTitle: '文部科学省の案内' }
];
const guidanceSources = [
  { title: 'おやこでまなぼう！「いかのおすし」で毎日安全！', publisher: '警視庁', url: 'https://www.keishicho.metro.tokyo.lg.jp/kurashi/higai/kodomo/kodomo110.html' },
  { title: '子どもの性被害防止のためのリーフレット', publisher: '警察庁', url: 'https://www.npa.go.jp/policy_area/no_cp/uploads/2024_selfy_1.pdf' },
  { title: '生命の安全教育の教材・指導の手引き', publisher: '文部科学省', url: 'https://www.mext.go.jp/a_menu/danjo/anzen/index2.html' }
];


function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
}
function plain(value = '') { return String(value).replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$1'); }
function tx(value = '') {
  return esc(value).replace(/\[([^\]|]+)\|([^\]]+)\]/g, (_, word, reading) => state.ruby ? `<ruby>${word}<rt>${reading}</rt></ruby>` : word);
}
function headline(value = '') {
  return (String(value).match(/[^、]+、?/g) || ['']).map(part => `<span class="headline-phrase">${tx(part)}</span>`).join('');
}
function external(url, title) {
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}<span class="sr-only">（別のタブで開きます）</span></a>`;
}
function storyUrl(topic, step = 1) { return `#/story/${topic.id}/${step}`; }
function getCase(topic) { return state.data.cases.find(c => c.id === topic.caseId); }
function getSources(record) { return state.data.sources.filter(s => record.sourceIds.includes(s.id)); }
function formatDate(date) { const [y,m,d] = date.split('-'); return `${y}年${Number(m)}月${Number(d)}日`; }
function sourceLinks(record) {
  return `<div class="source-links"><strong>出典</strong><ul>${getSources(record).map(s => `<li>${external(s.url, s.title)}<br><small>${esc(s.publisher)} · 内容確認日 ${formatDate(s.checkedAt)}</small></li>`).join('')}</ul></div>`;
}

// These diagrams show the relationship between people and actions, not the incidents.
function person(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><circle cx="0" cy="0" r="24" fill="#151515"/><circle cx="-7" cy="-2" r="2.5" fill="white"/><circle cx="7" cy="-2" r="2.5" fill="white"/><path d="M-33 82V54a33 33 0 0 1 66 0v28Z" fill="#151515"/></g>`;
}
function phone(x, y, scale = 1, revealed = false) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><rect width="85" height="139" rx="14" fill="white" stroke="#151515" stroke-width="6"/><rect x="10" y="22" width="65" height="92" rx="3" fill="${revealed ? '#ffe23a' : '#f0f0ed'}"/><path d="M32 12h21M34 127h17" stroke="#151515" stroke-width="4" stroke-linecap="round"/><path d="M25 83h35V51H25Z" fill="none" stroke="#151515" stroke-width="3"/><circle cx="49" cy="61" r="4" fill="#151515"/><path d="m26 80 12-15 10 12 6-6 6 8" fill="none" stroke="#151515" stroke-width="3"/></g>`;
}
function car(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="m21 50 22-34h75l31 34 24 9v44H6V60Z" fill="#ffe23a" stroke="#151515" stroke-width="5" stroke-linejoin="round"/><path d="m49 29-14 22h44V29Zm44 0v22h40l-22-22Z" fill="white" stroke="#151515" stroke-width="4"/><circle cx="43" cy="104" r="19" fill="#151515"/><circle cx="136" cy="104" r="19" fill="#151515"/><circle cx="43" cy="104" r="7" fill="white"/><circle cx="136" cy="104" r="7" fill="white"/></g>`;
}
function bubble(x, y, text = '…', accent = false) {
  return `<g transform="translate(${x} ${y})"><path d="M14 0h98a14 14 0 0 1 14 14v44a14 14 0 0 1-14 14H46L25 91V72H14A14 14 0 0 1 0 58V14A14 14 0 0 1 14 0Z" fill="${accent ? '#ffe23a' : 'white'}" stroke="#151515" stroke-width="5" stroke-linejoin="round"/><text x="63" y="50" fill="#151515" text-anchor="middle" font-family="sans-serif" font-size="39" font-weight="800">${esc(text)}</text></g>`;
}
function connection(x1, y, x2) {
  return `<path d="M${x1} ${y}H${x2}" fill="none" stroke="#151515" stroke-width="4" stroke-dasharray="2 13" stroke-linecap="round"/>`;
}
function sceneDiagram(topic, revealed = false) {
  let drawing = '', description = '';
  if (topic.art === 'phone') {
    drawing = revealed
      ? `${person(125,100,.88)}${connection(175,140,245)}${phone(258,46,1,true)}${connection(355,140,425)}<g class="appear">${person(475,84,1.07)}${bubble(380,5,'…',true)}</g>`
      : `${person(185,100,.88)}${phone(325,46,1)}${bubble(92,5,'？',false)}`;
    description = revealed ? 'ひとりで見ていた画面を、頼れる大人といっしょに見ている図' : 'ひとりでスマホの画面を見て、困っている子どもの図';
  } else if (topic.art === 'car') {
    drawing = revealed
      ? `${person(145,105,.88)}${connection(197,144,328)}<g class="appear">${person(400,88,1.03)}${bubble(245,5,'？',true)}</g>`
      : `${person(145,105,.88)}${car(330,80,1.05)}${bubble(205,5,'？')}`;
    description = revealed ? '車に乗る前に、頼れる大人に予定を確かめている図' : 'いつもと違う迎えの車を見て、迷っている子どもの図';
  } else {
    drawing = revealed
      ? `${person(145,105,.88)}${connection(195,145,365)}<g class="appear">${person(425,85,1.05)}${bubble(226,5,'…',true)}</g><path d="M225 135h85v52h-85zM240 150h54m-54 17h40" fill="white" stroke="#151515" stroke-width="4"/>`
      : `${person(255,105,.88)}${bubble(315,8,'…')}<circle cx="133" cy="135" r="34" fill="#ffe23a"/><path d="M121 135h24" stroke="#151515" stroke-width="4" stroke-linecap="round"/>`;
    description = revealed ? 'ことばやメモで、頼れる大人に気持ちを伝える図' : '気持ちを言えずに、ひとりで考えている子どもの図';
  }
  return `<svg viewBox="80 0 480 230" role="img" aria-label="${description}">${drawing}</svg>`;
}
function tileArt(topic) {
  if (topic.art === 'phone') return `<svg viewBox="0 0 240 170" aria-hidden="true"><circle cx="128" cy="87" r="65" fill="#ffe23a"/>${phone(88,19,.88)}</svg>`;
  if (topic.art === 'car') return `<svg viewBox="0 0 240 170" aria-hidden="true">${car(28,29,1.03)}</svg>`;
  return `<svg viewBox="0 0 240 170" aria-hidden="true"><circle cx="112" cy="90" r="67" fill="#ffe23a"/>${bubble(72,42,'…')}</svg>`;
}
function homeFigure() {
  return `<svg viewBox="0 0 620 220" role="img" aria-label="子どもと大人が、ひとつのはてなをいっしょに考えている図">${person(118,77,.95)}${person(502,68,1.08)}${connection(170,120,242)}${connection(376,120,448)}<circle cx="310" cy="112" r="65" fill="#ffe23a"/><text x="310" y="138" text-anchor="middle" fill="#151515" font-family="sans-serif" font-size="84" font-weight="900">？</text></svg>`;
}

function helpPage() {
  const cards = [
    {...support[0],childTitle:'けいさつに、すぐきてほしい。',childText:'いま、あぶない。けいさつの たすけが ほしいとき。'},
    {number:'119',tel:'119',label:'消防・救急の緊急通報',childTitle:'きゅうきゅうしゃ・しょうぼうしゃ。',childText:'ひどい けがや びょうき、かじで たすけが ほしいとき。',hours:'救急車・消防車が必要なとき。つながらないときは、公衆電話や周囲の人に通報を頼む方法もあります。',source:'https://www.fdma.go.jp/mission/enrichment/kyukyumusen_kinkyutuhou/119.html',sourceTitle:'消防庁の119番案内',urgent:true},
    {...support[1],childTitle:'けいさつに、そうだんしたい。',childText:'いそぎではないけれど、こわいことや こまったことが あるとき。'},
    {...support[2],childTitle:'だれかに、きいてほしい。',childText:'いえのひとや せんせいに はなせないことも、はなしていいよ。'},
    {number:'189',tel:'189',label:'児童相談所虐待対応ダイヤル',childTitle:'いえで、こわいことがある。',childText:'たたかれる、せわをしてもらえない。こどものことを そうだんしたいとき。',hours:'匿名でも通告・相談できます。通話無料。地域を確認したうえで担当の児童相談所につながります。一部のIP電話はつながりません。',source:'https://www.cfa.go.jp/policies/jidougyakutai/gyakutai-taiou-dial',sourceTitle:'こども家庭庁の189案内'},
    {number:'188',tel:'188',label:'消費者ホットライン',childTitle:'おかねや、おかいもののこと。',childText:'ゲームの おかねや、かいものの トラブル。おとなと いっしょに そうだん。',hours:'最寄りの消費生活センターなどを案内します。受付時間は相談先により異なります。',source:'https://www.kokusen.go.jp/news/data/n-20240313_1.html',sourceTitle:'国民生活センターの案内'}
  ];
  return `<div class="page-container"><div class="page-heading"><p class="eyebrow">にほんの そうだんさき</p><h1>ひとりで、<br>かかえなくていい。</h1><p>うまく はなせなくても、だいじょうぶ。</p></div><div class="info-grid">${cards.map(s=>`<section class="help-card ${s.urgent?'urgent':''}"><span class="help-tag">${s.urgent?'きんきゅう':'そうだん'}</span><h2>${s.childTitle}</h2><p>${s.childText}</p><a class="phone-number" href="tel:${s.tel}" aria-label="${s.number}にでんわ">${s.number}</a><a class="button ${s.urgent?'primary':'secondary'}" href="tel:${s.tel}">でんわを かける</a><details><summary>くわしいこと</summary><p>${esc(s.label)}<br>${esc(s.hours)}</p><div class="source-links">${external(s.source,s.sourceTitle)}</div></details></section>`).join('')}</div><div class="supportive-message"><h2>あなたは、わるくないよ。</h2><p>ことわれなかったときも、あとから はなしたくなったときも。<br>さいしょの ひとに はなせなかったら、べつの たよれる おとなに はなしてね。</p></div><details class="info-section"><summary>おとなの方へ</summary><p>子どもの話を否定せずに聞き、話してくれたことに感謝します。詳しいことを何度も尋ねず、必要な相談機関につなぎます。</p>${external('https://www.npa.go.jp/policy_area/no_cp/uploads/2024_selfy_1.pdf','警察庁の保護者向け資料')}<p>窓口の掲載内容は2026年12月12日に確認。電話ボタンを押すと端末の通話画面が開きます。練習のための発信はしません。このサイトは相談を受け付ける窓口ではありません。</p></details><a class="back-link" href="#/practice">れんしゅうに もどる</a></div>`;
}

function category(id) { return state.data.categories.find(c => c.id === id) || {id,label:'いっしょに備える',childLabel:'いっしょに'}; }
function practiceById(id) { return state.data.practices.find(p => p.id === id); }
function practiceForTopic(topic) { return practiceById(topic.practiceId); }
function topicForPractice(practice) { return state.data.topics.find(t => t.practiceId === practice.id); }
function casesForPractice(practice) { return state.data.cases.filter(c => c.practiceIds.includes(practice.id)); }
function casesForTopic(topic) { return state.data.cases.filter(c => (topic.caseIds || [topic.caseId]).includes(c.id)); }
function caseDate(record) { return record.yearLabel || record.dateLabel || (record.year ? `${record.year}年` : '発生年非公表'); }
function practiceHref(practice,step=1,origin='') { return `#/practice/${practice.id}/${step}${origin ? `/${origin}` : ''}`; }
function practiceState(practice) {
  return state.sessions[practice.id] || (state.sessions[practice.id] = {choices:{},steps:{}});
}
function practiceSourceLinks(practice) {
  const ids = new Set(practice.sourceIds || []);
  return `<ul class="practice-source-links">${state.data.practiceSources.filter(s=>ids.has(s.id)).map(s=>`<li>${external(s.url,s.title)}<small>${esc(s.publisher)} · 確認日 ${formatDate(s.checkedAt)}</small></li>`).join('')}</ul>`;
}
function categoryIcon(id) {
  const paths = {
    online:'M11 5h22v34H11zM18 10h8M19 34h6M17 17h10v9H17z',
    information:'M11 19h22v20H11zM15 19v-7a7 7 0 0 1 14 0v7M22 27v5',
    money:'M6 12h32v23H6zM6 19h32M11 28h7',
    outside:'M7 36V19l15-12 15 12v17M17 36V24h10v12',
    home:'M10 38V6h24v32M27 24h1M6 38h32',
    public:'M8 7h28v27H8zM8 23h28M15 34l-4 5M29 34l4 5M15 28h1M29 28h1',
    body:'M22 7a7 7 0 1 0 0 14a7 7 0 1 0 0-14M10 38v-5a12 12 0 0 1 24 0v5',
    school:'M7 9h30v23H7zM13 38h18M22 32v6M14 17h16M14 24h10',
    support:'M8 9h28v22H22l-8 7v-7H8zM15 20h1M22 20h1M29 20h1',
    teens:'M7 13h30v24H7zM15 13V7h14v6M7 23h30M19 21v5h6v-5'
  };
  return `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${paths[id] || paths.support}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function practiceTile(p) {
  return `<a class="practice-tile" href="${practiceHref(p)}"><span class="practice-tile-icon">${categoryIcon(p.category)}</span><span class="practice-tile-meta">${tx(category(p.category).childLabel)} · 3つの れんしゅう</span><h3 class="practice-tile-title">${headline(p.title)}</h3><p>${tx(p.goal)}</p><span class="topic-practice-link">いっしょに やってみる →</span></a>`;
}
function filterButtons(selected,action,child=true) {
  return `<div class="filter-row" role="group" aria-label="ばめんをえらぶ"><button class="filter-chip" data-action="${action}" data-category="all" aria-pressed="${selected==='all'}">ぜんぶ</button>${state.data.categories.map(c=>`<button class="filter-chip" data-action="${action}" data-category="${c.id}" aria-pressed="${selected===c.id}">${child ? tx(c.childLabel) : esc(c.label)}</button>`).join('')}</div>`;
}
function home() {
  const featured = ['safe-place','pickup-check','screen-help'].map(practiceById).filter(Boolean);
  return `<div class="home-wrap"><section class="home-hero" aria-labelledby="hero-title"><p class="eyebrow">おやこで　3〜5ふん</p><h1 class="hero-title" id="hero-title">もしも、のとき。<br>どうする？</h1><p class="hero-subtitle">みて、ためして、いっしょにはなそう。</p><div class="hero-figure">${homeFigure()}</div><div class="hero-action"><a class="button primary" href="#/practice">いっしょに やってみる</a><p><a href="#/topics">おはなしから えらぶ</a></p></div></section><section class="topics-section"><div class="section-top"><h2 class="topics-heading">きょう、ひとつ。</h2><span class="small-label">えらぶ → ためす → そなえる</span></div><div class="practice-grid">${featured.map(practiceTile).join('')}</div><div class="inline-actions"><a class="button secondary" href="#/practice">${state.data.practices.length}の れんしゅうを みる</a></div></section><section class="home-note"><span class="note-symbol" aria-hidden="true">？</span><div class="note-copy"><h2>「わからない」も、だいじ。</h2><p>こえに できなければ、ゆびさしでも。<br>きょうは パスしても、だいじょうぶ。</p></div></section><div class="home-adult-link"><p>おとなの資料室</p><a href="#/sources">${state.data.cases.length}の事例と、それぞれの備えを見る →</a><a href="#/coverage">集めている分野と、これからの調査</a></div></div>`;
}
function practiceHub() {
  const filtered = state.data.practices.filter(p=>state.practiceCategory==='all'||p.category===state.practiceCategory);
  const regular = filtered.filter(p=>p.category!=='teens'), advanced = filtered.filter(p=>p.category==='teens');
  return `<div class="home-wrap"><header class="hub-intro"><p class="eyebrow">こえと、ゆびと、おとなのじゅんび。</p><h1 class="hub-title">いっしょに<br>やってみる。</h1><p class="hub-lead">あんしんして はなせる おとなと、<br>きょうは ひとつ えらぼう。</p><p class="audience-note">おとなに はなせないときは、ひとりで みてもいいよ。<br>あぶない ばめんを、ほんとうに やってみることは ありません。</p></header><div class="browse-controls">${filterButtons(state.practiceCategory,'practice-filter')}<p class="browse-count" aria-live="polite">${filtered.length}の れんしゅう</p></div><div class="practice-grid">${regular.map(practiceTile).join('')}</div>${advanced.length ? `<details class="advanced-section" ${state.practiceCategory==='teens'?'open':''}><summary>もうすこし おおきくなったら · ${advanced.length}の れんしゅう</summary><p>中高生と、安心して相談できる大人の方へ。</p><div class="practice-grid">${advanced.map(practiceTile).join('')}</div></details>` : ''}<div class="home-note"><div class="note-copy"><h2>じぶんの ペースで。</h2><p>ことわれなかったときも、あなたは わるくないよ。<br>はなしたくなったら、あとからでも。</p></div></div></div>`;
}
function topicsPage() {
  const topics = state.data.topics.filter(t=>state.topicCategory==='all'||t.category===state.topicCategory);
  return `<div class="home-wrap"><header class="hub-intro"><p class="eyebrow">ひとつの おはなし、5まい。</p><h1 class="hub-title">どの おはなしに<br>する？</h1><p class="hub-lead">みて、はなして、ためしてみよう。</p></header><div class="browse-controls">${filterButtons(state.topicCategory,'topic-filter')}<p class="browse-count" aria-live="polite">${topics.length}の おはなし</p></div><div class="practice-grid">${topics.map(t=>`<a class="practice-tile" href="${storyUrl(t)}"><span class="practice-tile-icon">${categoryIcon(t.category)}</span><span class="practice-tile-meta">${tx(category(t.category).childLabel)}${t.category==='teens'?' · 中高生とおとな':''}</span><h2 class="practice-tile-title">${headline(t.child.title)}</h2><p>${tx(t.child.description)}</p><span class="topic-practice-link">おはなしを ひらく →</span></a>`).join('')}</div></div>`;
}
function promises(topic) {
  const c = topic.child;
  return `<div class="promise-grid"><div class="promise-box"><span class="promise-label">じぶん</span><p>${tx(c.childPromise)}</p></div><div class="promise-box adult"><span class="promise-label">おとな</span><p>${tx(c.adultPromise)}</p></div></div>`;
}
function sharePrint(topic) {
  return `<div class="share-actions"><button class="button secondary small" data-action="print">いんさつする</button><button class="button secondary small" data-action="share" data-topic="${topic.id}">リンクをコピー</button></div><div id="share-fallback"></div>`;
}
function adultFacts(topic) {
  const records = casesForTopic(topic), p=practiceForTopic(topic);
  return `<details class="facts-details"><summary>おとなへ · 事例と練習の根拠</summary><div class="facts-body"><p class="content-warning">${esc(topic.contentNote || '会話のための例です。実際の事件を再現した場面ではありません。')}</p><p>練習は、助けを求めたり大人が備えたりするためのものです。被害の責任は加害者にあり、子どもの行動で必ず防げるとは扱いません。</p>${records.length?records.map(r=>`<section class="record-card"><p class="facts-year">${esc(caseDate(r))} · ${esc(r.region)}</p><h2 class="facts-heading">${esc(r.title)}</h2>${r.contentNote?`<p class="sensitive-note">${esc(r.contentNote)}</p>`:''}<p class="facts-summary">${esc(r.summary)}</p><p class="fact-status">${esc(r.status)}</p>${r.contextNote?`<p>${esc(r.contextNote)}</p>`:''}${sourceLinks(r)}<a href="#/case/${r.id}">この記録と関連する練習を見る</a></section>`).join(''):'<p>このテーマでは、個別の刑事事件を掲載していません。公的な安全資料に基づく練習です。想定場面や消費者トラブルは事件数に含めていません。</p>'}<h3>この練習の参考資料</h3>${practiceSourceLinks(p)}</div></details>`;
}
function cardBody(topic, step) {
  const c=topic.child,p=practiceForTopic(topic);
  if(step===1) return `<h1 class="card-headline">${headline(c.introTitle)}</h1><div class="practice-visual">${categoryIcon(topic.category)}</div><p class="card-copy">${tx(c.intro)}</p><p class="scene-example">いっしょに かんがえるための おはなしです。</p>`;
  if(step===2) return `<h1 class="card-headline">${headline(c.questionTitle)}</h1><p class="card-copy">${tx(c.question)}</p><div class="choice-list" role="group" aria-label="はなすきっかけをえらぶ">${c.choices.map((choice,i)=>`<button class="choice" data-action="choice" data-topic="${topic.id}" data-choice="${i}" aria-pressed="${state.choices[topic.id]===i}"><span class="choice-mark" aria-hidden="true"></span><span class="choice-label">${tx(choice.label)}</span></button>`).join('')}</div><div id="choice-response" aria-live="polite">${choiceResponse(topic)}</div><p class="question-note">えらばずに、つぎへ すすんでもいいよ。</p>`;
  if(step===3) return `<h1 class="card-headline">いっしょに、<br>ためしてみよう。</h1><div class="practice-visual">${categoryIcon(p.category)}</div><p class="card-copy">${tx(p.goal)}</p><div class="practice-summary"><p>① えらぶ　② ためす　③ そなえる</p><p>${tx(p.steps[1].title)}</p></div><a class="button primary" href="${practiceHref(p,1,topic.id)}">3つの れんしゅうへ</a><p class="question-note">いまは、つぎの カードへ すすんでもいいよ。</p>`;
  if(step===4) return `<span class="adult-mark" aria-hidden="true">おとな</span><h1 class="card-headline">こんどは、おとな。</h1><p class="card-copy">${tx(c.parentQuestion)}</p><p class="question-note">おとなの かんがえも、きいてみよう。</p><details class="adult-tip"><summary>おとなのためのヒント</summary><p>${esc(topic.parentNote || p.parentTip)}</p></details>`;
  return `<h1 class="card-headline">ひとつ、<br>そなえておこう。</h1>${promises(topic)}<p class="practice">${tx(c.practice)}</p><p class="question-note">できなかったときも、はなしていいよ。</p>`;
}
function choiceResponse(topic) {
  const choice=topic.child.choices[state.choices[topic.id]];
  return choice?`<p class="choice-response">${tx(choice.feedback)}</p>`:'';
}
function readingTools(topic) {
  return `<details class="read-tools"><summary>よみかた</summary><div class="tool-options"><label class="ruby-toggle"><input type="checkbox" data-action="ruby" ${state.ruby?'checked':''}>ふりがな</label>${topic?`<a href="#/read/${topic.id}">おとなと よむ</a>`:''}</div></details>`;
}
function reader(topic,step) {
  return `<div class="reader-wrap"><div class="reader-topline"><a class="back-link" href="#/topics">えらびなおす</a>${readingTools(topic)}</div><p class="story-title">${tx(topic.child.title)}</p><section class="deck" aria-label="${step}まいめ ${labels[step-1]}"><div class="deck-top"><span class="step-name">${labels[step-1]}</span><nav class="step-dots" aria-label="カードをえらぶ">${labels.map((label,i)=>`<a href="${storyUrl(topic,i+1)}" aria-label="${i+1}まいめ ${label}" ${step===i+1?'aria-current="step"':''}><span></span></a>`).join('')}</nav><span class="step-count">${step} / 5</span></div><div class="deck-stage">${cardBody(topic,step)}</div><nav class="deck-nav" aria-label="つぎのカードへ">${step>1?`<a class="previous" href="${storyUrl(topic,step-1)}">もどる</a>`:'<span></span>'}<a class="button ${step===3?'secondary':'primary'}" href="${step===5?`#/done/${topic.id}`:storyUrl(topic,step+1)}">${step===5?'きょうは、おしまい':step===3?'おとなのばんへ':'つぎへ'}</a></nav></section><div class="reader-foot"><a href="#/">ここで おしまいにする</a></div>${adultFacts(topic)}</div>${printArticle(topic)}`;
}
function practiceFeedback(option) {
  if(!option)return '';
  return `<p>${tx(option.response)}</p>${option.url?`<a class="text-link" href="${esc(option.url)}" target="_blank" rel="noopener noreferrer">${tx(option.linkLabel || 'そうだんさきの あんないをみる')}<span class="sr-only">（別のタブで開きます）</span></a>`:''}`;
}
function practiceReader(p,index,origin='') {
  const s=p.steps[index-1],session=practiceState(p),selected=session.choices[index],hasOptions=Array.isArray(s.options)&&s.options.length>0;
  const option=hasOptions?s.options[selected]:null;
  const firstChoice=p.steps[0].options?.[session.choices[1]];
  const quoted=(s.body.match(/「([^」]+)」/)||[])[1];
  const script=s.script || (index===2 ? quoted || (['body-boundaries','help-friend'].includes(p.id)?(firstChoice || p.steps[0].options?.[0])?.label:'') : '');
  const instructionBody=script&&quoted&&p.id!=='emergency-call'?s.body.replace(`「${quoted}」と`,'つぎのことばを').replace(`「${quoted}」を`,'つぎのことばを'):s.body;
  const role=index===3?(s.roleLabel || p.roleLabel || 'おとなの じゅんび'):index===2?'こえ・ゆびで ためす':'いっしょに えらぶ';
  const options=hasOptions?`<div class="practice-options" role="group" aria-label="ためすほうほうをえらぶ">${s.options.map((o,i)=>`<button class="practice-option" data-action="practice-choice" data-practice="${p.id}" data-step="${index}" data-choice="${i}" aria-pressed="${selected===i}"><span class="practice-option-mark" aria-hidden="true">${selected===i?'●':'○'}</span><span class="practice-option-text">${tx(o.label)}</span></button>`).join('')}</div>`:'';
  return `<div class="practice-wrap"><div class="practice-topline"><a class="back-link" href="${origin?storyUrl(state.data.topics.find(t=>t.id===origin)||topicForPractice(p),3):'#/practice'}">${origin?'カードに もどる':'えらびなおす'}</a>${readingTools(null)}</div><p class="practice-kicker">${tx(p.title)}</p>${p.adultRequired===false?'<p class="audience-note">ひとりで みてもいいよ。<br>いえの そとにも、そうだんできる ひとがいるよ。</p>':''}<div class="practice-meter" aria-label="れんしゅう ${index} / 3">${p.steps.map((x,i)=>`<span class="${i+1===index?'is-current':session.steps[i+1]==='done'?'is-done':session.steps[i+1]==='skipped'?'is-skipped':''}"><b>${i+1}</b> ${['えらぶ','ためす','そなえる'][i]}</span>`).join('')}</div><section class="practice-stage"><div class="practice-stage-head"><span class="practice-role">${role}</span><span class="practice-step-number">${index} / 3</span></div><h1 class="practice-title">${headline(s.title)}</h1><p class="practice-body">${tx(instructionBody)}</p>${script?`<blockquote class="practice-script">${tx(script)}</blockquote>`:index===2&&firstChoice?`<div class="practice-script"><small>えらんだ ほうほう</small><p>${tx(firstChoice.label)}</p></div>`:''}${options}<div class="practice-feedback" id="practice-feedback" aria-live="polite">${practiceFeedback(option)}</div>${s.instruction?`<p class="practice-instruction">${tx(s.instruction)}</p>`:''}<p class="practice-instruction">${index===2?'こえが でなければ、ゆびさしでも いいよ。':index===3?(p.adultRequired===false?'そうだんできる ひとと、つながりかたを たしかめよう。':'おとなが、できるじゅんびを たしかめよう。'):'えらんだ ほうほうを、いっしょに ためそう。'}</p><div class="practice-actions"><button class="button primary" data-action="practice-confirm" data-practice="${p.id}" data-step="${index}" data-origin="${origin}" ${hasOptions&&!option?'disabled':''}><span>${tx(s.confirmLabel)}</span></button><button class="practice-pass" data-action="practice-pass" data-practice="${p.id}" data-step="${index}" data-origin="${origin}">いまは パス</button></div>${index>1?`<a class="practice-back" href="${practiceHref(p,index-1,origin)}">ひとつ もどる</a>`:''}</section><p class="practice-reminder">できなかったときも、あなたは わるくないよ。<br>はなす あいては、いえの ひとだけでは ありません。</p><details class="practice-source"><summary>おとなへ · この練習のねらいと根拠</summary><p>${esc(plain(p.goal))}</p><p>${esc(p.parentTip)}</p><p>実際の危険を再現せず、安全な場所で行います。練習のために通報したり、知らない人に連絡したりしません。完了表示は自己申告で、技能や安全性の判定ではありません。</p>${practiceSourceLinks(p)}<p>${casesForPractice(p).length?`<a href="#/sources/practice/${p.id}">この練習に関連する${casesForPractice(p).length}事例を見る</a>`:'個別事件の掲載はありません。公的資料に基づく一般的な備えの練習です。'}</p></details></div>`;
}
function practiceDone(p,origin='') {
  const session=practiceState(p),topic=topicForPractice(p),incomplete=p.steps.some((s,i)=>session.steps[i+1]!=='done');
  return `<div class="practice-wrap"><div class="hub-intro"><p class="eyebrow">${tx(p.title)}</p><h1 class="hub-title">きょうは、<br>ここまで。</h1><p class="hub-lead">${incomplete?'また できそうなときに、ひとつずつ。':'いっしょに ためしてくれて、ありがとう。'}</p></div><ul class="practice-result-list">${p.steps.map((s,i)=>`<li class="practice-result-item"><div><span class="${session.steps[i+1]==='done'?'status-done':'status-skipped'}">${session.steps[i+1]==='done'?'やってみた':session.steps[i+1]==='skipped'?'またこんど':'これから'}</span><h2>${tx(s.title)}</h2></div><a href="${practiceHref(p,i+1,origin)}">もういちど</a></li>`).join('')}</ul><section class="practice-summary"><h2>おとなの やくそく</h2><p>${tx(p.adultPromise)}</p><h2>つぎに、ひとつ。</h2><p>${tx(p.followup)}</p></section><div class="practice-actions">${origin?`<a class="button primary" href="${storyUrl(state.data.topics.find(t=>t.id===origin)||topic,4)}">おとなのばんへ</a>`:'<a class="button primary" href="#/practice">ほかの れんしゅう</a>'}<button class="button secondary" data-action="print">れんしゅうシートを いんさつ</button></div><p class="practice-source-note">印刷には個人情報や回答は入りません。手元で使う練習シートです。</p><p class="practice-return"><a href="${storyUrl(topic)}">おはなしも よんでみる</a></p><details class="practice-source"><summary>おとなへ · 出典と関連する事例</summary>${practiceSourceLinks(p)}<a href="#/sources/practice/${p.id}">この練習に関連する記録を見る</a></details></div>${practicePrint(p)}`;
}
function practicePrint(p) {
  return `<article class="practice-print"><p>もしもの話 · 親子の練習シート</p><h1>${tx(p.title)}</h1><p>${tx(p.goal)}</p>${p.steps.map((s,i)=>`<section><h2>□ ${i+1}　${tx(s.title)}</h2><p>${tx(s.body)}</p>${s.script?`<p>${tx(s.script)}</p>`:''}${s.options?`<ul>${s.options.map(o=>`<li>${tx(o.label)}　${tx(o.response)}</li>`).join('')}</ul>`:''}${s.instruction?`<p>${tx(s.instruction)}</p>`:''}</section>`).join('')}<section><h2>大人の約束</h2><p>${tx(p.adultPromise)}</p><h2>次に、ひとつ</h2><p>${tx(p.followup)}</p></section><p>実際の危険を再現せず、安全な場所で。練習のために通報や第三者への連絡はしません。できなかった場合も子どもの責任ではありません。</p><h2>参考資料</h2>${state.data.practiceSources.filter(s=>(p.sourceIds||[]).includes(s.id)).map(s=>`<p>${esc(s.title)}<br>${esc(s.url)}</p>`).join('')}</article>`;
}
function donePage(topic) {
  const p=practiceForTopic(topic);
  return `<div class="done-wrap"><div class="done-mark" aria-hidden="true">！</div><h1 class="done-title">はなしてくれて、<br>ありがとう。</h1><p class="done-copy">また、いつでも。<br>いっしょに かんがえよう。</p>${promises(topic)}<details class="revisit"><summary>もういちど はなすなら</summary><ul>${topic.child.revisitQuestions.map(q=>`<li>${tx(q)}</li>`).join('')}</ul></details><div class="finish-actions"><a class="button primary" href="${practiceHref(p)}">いっしょに やってみる</a><a class="button secondary" href="#/topics">おはなしを えらぶ</a></div>${sharePrint(topic)}</div>${printArticle(topic)}`;
}
function casePracticeLinks(record) {
  return `<div class="case-actions">${record.practiceIds.map(id=>practiceById(id)).filter(Boolean).map(p=>`<a class="button secondary small" href="${practiceHref(p)}"><span>${tx(p.title)} →</span></a>`).join('')}</div>`;
}
function caseArticle(record,full=false,index=0) {
  const detail=`${record.contentNote?`<p class="sensitive-note">${esc(record.contentNote)}</p>`:''}<p>${esc(record.summary)}</p><p class="fact-status">${esc(record.status)}</p>${record.contextNote?`<p class="case-context">${esc(record.contextNote)}</p>`:''}${record.practiceWhy?`<p class="case-context"><strong>練習とのつながり</strong><br>${esc(record.practiceWhy)}</p>`:''}${sourceLinks(record)}`;
  return `<article class="case-item"><div class="case-item-head"><span class="case-number">${String(index+1).padStart(2,'0')}</span><div><p class="case-meta">${esc(caseDate(record))} · ${esc(record.country || '日本')} · ${esc(record.region)}</p><${full?'h1':'h2'} class="case-title">${esc(record.title)}</${full?'h1':'h2'}></div></div>${full?detail:`<details class="case-detail"><summary>確認できた事実と出典を読む</summary>${detail}<a href="#/case/${record.id}">この記録のページ</a></details>`}${record.adultResponsibility?`<p class="case-context">${esc(record.adultResponsibility)}</p>`:''}<p class="case-link-badge">${record.adultResponsibility?'大人が備える・対応を考える':'この事例から、親子で備える'}</p>${casePracticeLinks(record)}</article>`;
}
function filteredRecords() {
  const q=state.recordQuery.trim().toLocaleLowerCase();
  return state.data.cases.filter(r=>(state.recordCategory==='all'||r.categories.includes(state.recordCategory))&&(!state.recordPractice||r.practiceIds.includes(state.recordPractice))&&(!q||[r.title,r.summary,r.region,r.yearLabel,...(r.tags||[])].join(' ').toLocaleLowerCase().includes(q)));
}
function recordResults() {
  const records=filteredRecords(),visible=records.slice(0,state.recordLimit);
  return `<p class="browse-count" role="status">${records.length}件${state.recordQuery?` · 「${esc(state.recordQuery)}」の検索結果`:''}</p><div class="case-list">${visible.map((r,i)=>caseArticle(r,false,i)).join('')||'<p class="empty-state">条件に合う記録はありません。分類や検索語を変えてください。</p>'}</div>${records.length>visible.length?`<div class="record-pagination"><button class="button secondary" data-action="more-records">次の${Math.min(12,records.length-visible.length)}件を表示</button></div>`:''}`;
}
function recordsPage(practiceId='') {
  if (state.recordPractice !== practiceId) {
    state.recordQuery='';
    state.recordCategory='all';
    state.recordLimit=12;
  }
  state.recordPractice=practiceId;
  const p=practiceById(practiceId);
  return `<div class="page-container"><header class="archive-header"><p class="eyebrow">おとなの資料室</p><h1>出来事と、<br>その先の備え。</h1><p>出典で確認した${state.data.cases.length}事例を、具体的な練習につなげています。</p><p class="sensitive-note">死亡・性被害・虐待の記録を含みます。本文は必要なときに開いてください。カードの場面は、事件を再現したものではありません。</p><div class="archive-stats"><span><b>${state.data.cases.length}</b> 事例</span><span><b>${state.data.practices.length}</b> 練習</span><span><b>${state.data.categories.length}</b> 分野</span></div><a href="#/coverage">収集範囲と追加調査の一覧 →</a></header>${p?`<div class="note-box"><p>「${tx(p.title)}」に関連する記録</p><a href="#/sources">すべての記録に戻る</a></div>`:''}<div class="archive-tools"><div class="archive-search"><label for="record-search">言葉で探す</label><input type="search" id="record-search" placeholder="例　ゲーム、電車、学校" value="${esc(state.recordQuery)}" autocomplete="off"></div><div class="archive-filter"><label for="record-category">分野で探す</label><select id="record-category"><option value="all">すべての分野</option>${state.data.categories.map(c=>`<option value="${c.id}" ${state.recordCategory===c.id?'selected':''}>${esc(c.label)}</option>`).join('')}</select></div></div><div class="archive-results" id="archive-results">${recordResults()}</div><section class="info-section"><h2>記録の読み方</h2><p>逮捕・検挙の記録を、有罪判決の確定と扱いません。確認日は出典本文を読んだ日であり、その事件の最新の裁判状況を確認した日とは限りません。発生年や個別年齢が非公表の場合は、そのまま明記しています。</p><p>掲載件数は発生頻度や危険度の順位ではありません。公表資料で確認できた範囲の記録です。海外事例は国を明示し、日本の制度と区別します。</p><p><a href="#/coverage">集め方と未収集の分野を見る</a></p></section></div>`;
}
function coveragePage() {
  return `<div class="page-container"><header class="archive-header"><p class="eyebrow">おとなの資料室</p><h1>抜けを見つけて、<br>備えを増やす。</h1><p class="coverage-intro">${esc(state.data.scopeNote || '生活場面・関わる相手・被害の手段・年齢を軸に収集しています。すべての事件を収集済みと主張するものではありません。')}</p><div class="archive-stats"><span><b>${state.data.cases.length}</b> 確認した事例</span><span><b>${state.data.practices.length}</b> 行動の練習</span><span><b>${state.data.categories.length}</b> 収集分野</span></div></header><div class="coverage-table" tabindex="0" role="region" aria-label="分野ごとの事例と練習"><table><thead><tr><th>分野</th><th>事例</th><th>練習</th><th>集める視点</th></tr></thead><tbody>${state.data.categories.map(c=>`<tr><th>${esc(c.label)}</th><td>${state.data.cases.filter(r=>r.categories.includes(c.id)).length}件</td><td>${state.data.practices.filter(p=>p.category===c.id).length}本</td><td>${esc(c.description)}</td></tr>`).join('')}</tbody></table></div><p class="practice-source-note">同じ事件が複数の分野に関係するため、分野別件数には重複があります。総件数は事件IDで数えています。</p><section class="info-section"><h2>次に補う分野</h2><ul>${(state.data.coverageGaps||[]).map(x=>`<li>${esc(typeof x==='string'?x:x.title||x.description)}</li>`).join('')}</ul><p class="gap-note">個別事件を確認できない分野には、公的な安全資料による練習を置きます。想定事例、一般的な注意喚起、消費者相談は、刑事事件の件数に足しません。</p></section>${state.data.referenceCases?.length?`<section class="info-section"><h2>参考記録 · 総件数には含めないもの</h2>${state.data.referenceCases.map(r=>`<details class="case-detail"><summary>${esc(r.title)}</summary><p>${esc(r.summary)}</p><p>${esc(r.status)}</p><p>個別年齢が非公表のため、掲載事例の総件数には含めていません。</p>${sourceLinks(r)}</details>`).join('')}</section>`:''}<section class="info-section"><h2>更新と訂正</h2><p>確認済みの事実・情報源・練習を別々に管理しています。出典が訂正されたら、関連する事例と練習の両方を見直します。新しい事例を足す際は、既存事件との重複、年齢、発生時期、捜査や裁判の段階を確認します。</p><p>今回の更新 ${formatDate(state.data.updatedAt)}。このサイトの事例収集や更新は自動実行されません。</p></section><a class="button primary" href="#/sources">記録と出典を見る</a></div>`;
}
function originEssay() {
  return `<article class="origin-essay" aria-labelledby="origin-title">
    <header class="origin-heading"><p class="eyebrow">つくったきっかけ</p><h1 id="origin-title">「気をつけてね」の中身。</h1></header>
    <div class="origin-body">
      <p>このサイトをつくるきっかけは、<a href="https://www.youtube.com/watch?v=NvA2GhWnRBA" target="_blank" rel="noopener noreferrer">ReHacQの、出口保行さんと尾崎里紗さんの対談動画<span class="sr-only">（別のタブで開きます）</span></a>でした。家族で防犯について話し合い、子どももその会話に加わる。そういう関係があれば、身の回りで起きたことも話しやすくなる。そんな話を聞いて、うちではどうだろう、と考えました。</p>
      <p>子どもを送り出すとき、大人は「気をつけてね」と言います。無事に帰ってきてほしい。その気持ちは本物です。ただ、何に気をつけて、どうすればいいのかとなると、ずいぶん省略されています。考えてみれば、大人が仕事で「とにかく、いい感じに頼む」と言われても困る。子どもには毎朝、それに近い注文をしているのかもしれません。</p>
      <p>いつもと違う人が迎えに来たら、誰に確かめるのか。ゲームで知り合った人に、二人だけの秘密を持ちかけられたら、どうするのか。何か嫌な感じがするけれど、うまく説明できないときは。ひとつ場面を思い浮かべるだけで、「気をつける」の中身は、急に難しくなります。親だって、その場で立派な答えが出るとは限りません。</p>
      <p>だから、<strong>子どもがいる家族に、こういう話を始められる場所があったらいい</strong>と思いました。夕飯のあとに一枚、カードを開く。「もし、こんなことがあったら、どうする？」と聞いてみる。子どもの答えを聞いて、大人も考える。わからないことは、一緒に調べる。それくらいの時間を、暮らしの中につくれたら。</p>
      <p>話したあとは、少しだけ試してみます。助けを求める言葉を口にする。帰り道に頼れる場所を思い浮かべる。電話がつながらなかったら、どこで待つか決めておく。「もしもの話」には、そんな練習を入れました。声に出すのが難しい日は、画面を指さしてもいい。今日はやめておこう、でもかまいません。</p>
      <p>そして、<strong>大人の側にも練習がいる</strong>と思っています。子どもが何かを話してくれたとき、心配が先走って、事情聴取のようになってしまうこともありそうです。「話してくれて、ありがとう」と、まず受け止める。そのために、こちらも少し準備しておきたい。うまく断れなかった日も、すぐには話せなかったことも、聞ける人でありたいと思います。</p>
      <p>子どもには、行ってみたい場所や、やってみたいことが、これからも増えていきます。その世界が広がることを喜びながら、頼れる人や場所を一緒に増やしていく。家族だけで抱えず、先生や地域の人、相談先の力も借りながら。</p>
      <p>このサイトが、そんな会話のきっかけになればうれしいです。まずは一枚。「これ、どう思う？」と、隣にいる子どもに聞いてみるところから。</p>
    </div>
    <p class="origin-signature"><a href="https://djnaoyaman.github.io/" rel="author" aria-label="MINAのサイトへ">MINA</a></p>
  </article>`;
}
function aboutPage() {
  return `<div class="page-container article-narrow">${originEssay()}<div class="page-heading"><p class="eyebrow">このサイトの使い方</p><h2>話して、ためして。<br>ふたりで備える。</h2><p>「もしもの話」は、実際の記録と公的な安全資料をもとに、子どもと大人が一緒に行動を練習するサイトです。</p></div><section class="info-section"><h2>練習は、3つ。</h2><p>助け方を選び、安全な場所で言葉や指差しを試し、大人も連絡先や待ち場所などを確認します。画面の正解を当てる採点はありません。確認ボタンは、その場でやってみたことを自分で振り返るものです。</p><p>相手を脅す役や加害者役を演じたり、実際の危険な場所へ向かったりしません。通報の練習で実際に電話をかけることもありません。「いまはパス」をいつでも選べます。</p></section><section class="info-section"><h2>まず話すなら、5枚のカード。</h2><p>短い問いから始め、途中で対応する練習へ進めます。最後は子どもと大人の約束を一つずつ。読み方は、かなと語ごとのふりがなで整えています。</p></section><section class="info-section"><h2>集めた事例を、備えに結びつけます。</h2><p>現在${state.data.cases.length}事例、${state.data.practices.length}練習。生活場面だけでなく、知人・家族・指導者・同年代からの被害も対象にしています。実際の事件と、編集した練習場面は区別します。</p><p><a href="#/sources">出来事と出典</a>　<a href="#/coverage">収集範囲と追加調査</a></p></section><section class="info-section"><h2>安全を、子どもの責任にしません。</h2><p>被害の責任は加害者にあります。断れなかったり、画像を送ってしまったりしても、子どもを責めずに話を聞いてください。最初の大人が助けなかった場合も、別の大人や外部の相談先につながれるよう準備します。</p><p>話してくれたことに感謝し、詳しいことを何度も聞き出さず、必要な相談機関につなぎます。大人や施設による見守り、引き渡し手順、情報管理も備えに含めています。</p></section><section class="info-section"><h2>個人情報と体験を、入力しない。</h2><p>名前、住所、学校、被害体験、電話番号を入力する欄はありません。練習の選択や確認状況は、ページを開いている間のメモリだけで扱い、サーバー送信や端末への永続保存はしません。</p><p>録音、位置情報の取得、広告はありません。GitHubの公開版で保護者が明示的に許可した場合に限り、Google アナリティクスのCookieを使ってサイト全体の閲覧数を集計します。個別の事例・練習・回答・検索語・入力内容は送信しません。公開版のフッターからいつでも許可を変更できます。配信サービスの認証・アクセスログや、ブラウザー履歴は別です。</p></section><section class="info-section"><h2>編集について</h2><p>公開資料を参照して編集したコンテンツです。専門家の監修を受けた教材ではありません。練習の完了は、防犯技能や実際の安全を保証するものではありません。詳細な事件記録には死亡・性被害の記述があるため、大人が先に確認してください。</p></section><a class="button primary" href="#/practice">いっしょに やってみる</a></div>`;
}
function readPage(topic) {
  const c=topic.child,p=practiceForTopic(topic);
  return `<div class="page-container article-narrow read-article"><div class="browse-line"><a class="back-link" href="${storyUrl(topic)}">カードで よむ</a><label class="ruby-toggle"><input type="checkbox" data-action="ruby" ${state.ruby?'checked':''}>ふりがな</label></div><p class="eyebrow">おとなと よむ</p><h1>${tx(c.title)}</h1><section class="read-section"><h2>みてみよう</h2><p>${tx(c.intro)}</p><p class="scene-example">会話のための例で、事件の再現ではありません。</p><h2>${tx(c.questionTitle)}</h2><p>${tx(c.question)}</p><ul>${c.choices.map(x=>`<li>${tx(x.label)}</li>`).join('')}</ul></section><section class="read-section"><h2>いっしょに、やってみる</h2><p>${tx(p.goal)}</p><ol>${p.steps.map(s=>`<li><h3>${tx(s.title)}</h3><p>${tx(s.body)}</p>${s.script?`<p>${tx(s.script)}</p>`:''}</li>`).join('')}</ol><a class="button primary" href="${practiceHref(p,1,topic.id)}">3つの れんしゅうへ</a></section><section class="read-section"><h2>おとなのばん</h2><p>${tx(c.parentQuestion)}</p>${promises(topic)}${sharePrint(topic)}</section>${adultFacts(topic)}</div>${printArticle(topic)}`;
}
function printArticle(topic) {
  const p=practiceForTopic(topic),c=topic.child;
  return `<article class="print-region"><p>もしもの話 · 親子の会話カード</p><h1>${tx(c.title)}</h1><h2>おはなし</h2><p>${tx(c.intro)}</p><p>会話のための例で、実際の事件を再現したものではありません。</p><h2>${tx(c.questionTitle)}</h2><p>${tx(c.question)}</p><ul>${c.choices.map(x=>`<li>${tx(x.label)}</li>`).join('')}</ul><h2>いっしょに、やってみる</h2>${p.steps.map((s,i)=>`<section><h3>□ ${i+1}　${tx(s.title)}</h3><p>${tx(s.body)}</p>${s.script?`<p>${tx(s.script)}</p>`:''}</section>`).join('')}<h2>おとなのばん</h2><p>${tx(c.parentQuestion)}</p><h2>やくそく</h2><p>じぶん　${tx(c.childPromise)}</p><p>おとな　${tx(c.adultPromise)}</p><p>安全な場所で練習します。通報や知らない人への連絡は実行しません。できなかった場合も子どもの責任ではありません。</p><h2>練習の参考資料</h2>${state.data.practiceSources.filter(s=>p.sourceIds.includes(s.id)).map(s=>`<p class="print-source">${esc(s.title)}<br>${esc(s.url)}</p>`).join('')}<p>事件の詳しい記録はサイトのおとな向け資料室から確認できます。</p></article>`;
}
function currentRoute() {
  if (location.hash?.startsWith('#/')) return location.hash;
  const root=document.documentElement?.dataset?.siteRoot;
  if(root && window.history?.replaceState && location.pathname.startsWith(root)) {
    const path=location.pathname.slice(root.length).replace(/\/+$/, '');
    if(!path || path==='index.html') return '#/';
    const parts=path.split('/');
    return `#/${path}${['story','practice'].includes(parts[0]) && parts[1] ? '/1' : ''}`;
  }
  return document.documentElement?.dataset?.initialRoute || '#/';
}
function syncPageAddress(parts) {
  window.__minaMosimo?.before();
  const root=document.documentElement?.dataset?.siteRoot;
  if(!root || !window.history?.replaceState) return;
  let path='',keepHash=false;
  if(['story','read','done'].includes(parts[0]) && parts[1]) {
    path=`story/${encodeURIComponent(parts[1])}/`;
    keepHash=parts[0]!=='story' || Boolean(parts[2] && parts[2]!=='1');
  } else if(['practice','practice-done'].includes(parts[0]) && parts[1]) {
    path=`practice/${encodeURIComponent(parts[1])}/`;
    keepHash=parts[0]!=='practice' || Boolean(parts[2] && parts[2]!=='1') || Boolean(parts[3]);
  } else if(parts[0]==='case' && parts[1]) path=`case/${encodeURIComponent(parts[1])}/`;
  else if(parts[0]) {path=`${parts[0]}/`;keepHash=parts.length>1;}
  const canonical=location.origin+root+path;
  const address=root+path+(keepHash?'#/'+parts.join('/'):'');
  if(location.pathname+location.hash!==address) window.history.replaceState(null,'',address);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content',canonical);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content',document.title);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content',document.title);
}
function route() {
  const parts=currentRoute().slice(1).split('/').filter(Boolean);
  state.topic=null;
  if(!parts[0]) { main.innerHTML=home(); document.title='もしもの話 | いっしょに、やってみる。'; }
  else if(parts[0]==='topics') { main.innerHTML=topicsPage(); document.title='おはなしをえらぶ | もしもの話'; }
  else if(parts[0]==='practice'&&!parts[1]) { main.innerHTML=practiceHub(); document.title='いっしょにやってみる | もしもの話'; }
  else if(parts[0]==='practice'||parts[0]==='practice-done') {
    const p=practiceById(parts[1]); if(!p)return notFound();
    if(parts[0]==='practice') {const index=Number(parts[2]||1); if(!Number.isInteger(index)||index<1||index>3)return notFound(); main.innerHTML=practiceReader(p,index,parts[3]||'');}
    else main.innerHTML=practiceDone(p,parts[2]||'');
    document.title=`${plain(p.title)} · れんしゅう | もしもの話`;
  } else if(parts[0]==='help') { main.innerHTML=helpPage(); document.title='こまったら | もしもの話'; }
  else if(parts[0]==='about') { main.innerHTML=aboutPage(); document.title='おとなの方へ | もしもの話'; }
  else if(parts[0]==='sources') { main.innerHTML=recordsPage(parts[1]==='practice'?parts[2]:''); document.title='事例と備え | もしもの話'; }
  else if(parts[0]==='coverage') { main.innerHTML=coveragePage(); document.title='収集範囲と追加調査 | もしもの話'; }
  else if(parts[0]==='case') { const r=state.data.cases.find(c=>c.id===parts[1]); if(!r)return notFound(); main.innerHTML=`<div class="page-container article-narrow"><p class="eyebrow">おとなの資料室</p><a class="back-link" href="#/sources">一覧に戻る</a>${caseArticle(r,true,state.data.cases.indexOf(r))}<p>この練習で被害を必ず防げるとは限りません。大人や地域・施設の備えも含めて考えます。</p></div>`; document.title=`${r.title} | もしもの話`; }
  else if(['story','read','done'].includes(parts[0])) {
    const topic=state.data.topics.find(t=>t.id===parts[1]); if(!topic)return notFound(); state.topic=topic;
    if(parts[0]==='story') {const step=Number(parts[2]||1); if(!Number.isInteger(step)||step<1||step>5)return notFound(); main.innerHTML=reader(topic,step);}
    else main.innerHTML=parts[0]==='read'?readPage(topic):donePage(topic);
    document.title=`${plain(topic.child.title)} | もしもの話`;
  } else return notFound();
  syncPageAddress(parts);
  window.__minaMosimo?.rendered();
  window.scrollTo({top:0,behavior:'instant'}); main.focus({preventScroll:true});
}
function notFound() {
  window.__minaMosimo?.invalid();
  main.innerHTML='<div class="page-container"><h1>みつからなかったよ。</h1><p>もういちど、えらんでみよう。</p><a class="button primary" href="#/practice">れんしゅうを えらぶ</a></div>'; main.focus({preventScroll:true});
}
let toastTimer;
function toast(message) {
  const el=document.getElementById('toast'); el.textContent=message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>{el.classList.remove('visible');el.textContent='';},3500);
}
async function copyLink(topic) {
  const root=document.documentElement?.dataset?.siteRoot;
  const url=root?location.origin+root+`story/${encodeURIComponent(topic.id)}/`:location.origin+location.pathname+storyUrl(topic);
  try {if(navigator.clipboard&&window.isSecureContext) {await navigator.clipboard.writeText(url);toast('リンクを コピーしたよ。');return;}} catch (_) {}
  const fallback=document.getElementById('share-fallback'); if(fallback) {fallback.innerHTML=`<label for="share-url">この リンクを コピーしてね。</label><input class="share-fallback" id="share-url" value="${esc(url)}" readonly>`;document.getElementById('share-url').select();}
}
function refreshFilters(action,selected) {
  const previousY=window.scrollY;
  if(action==='practice-filter')state.practiceCategory=selected;else state.topicCategory=selected;
  route(); const el=document.querySelector(`[data-action="${action}"][data-category="${selected}"]`); window.scrollTo({top:previousY,behavior:'instant'});el?.focus({preventScroll:true});
}
document.addEventListener('click',event=>{
  if(event.target.closest('.skip-link')) {event.preventDefault();main.focus();main.scrollIntoView({behavior:'instant'});return;}
  const el=event.target.closest('[data-action]'); if(!el)return;
  if(!state.data) {event.preventDefault();toast('じゅんびしています。すこし まってね。');return;}
  const action=el.dataset.action;
  if(action==='choice') {
    const t=state.data.topics.find(t=>t.id===el.dataset.topic);if(!t)return;
    state.choices[t.id]=Number(el.dataset.choice);document.querySelectorAll('.choice').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));document.getElementById('choice-response').innerHTML=choiceResponse(t);
  } else if(action==='practice-choice') {
    const p=practiceById(el.dataset.practice),index=Number(el.dataset.step);if(!p)return;const n=Number(el.dataset.choice),s=p.steps[index-1];if(!s.options?.[n])return;
    const session=practiceState(p);session.choices[index]=n;delete session.steps[index];
    document.querySelectorAll('.practice-option').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===n));b.querySelector('.practice-option-mark').textContent=i===n?'●':'○';});
    document.getElementById('practice-feedback').innerHTML=practiceFeedback(s.options[n]);document.querySelector('[data-action="practice-confirm"]').disabled=false;
  } else if(action==='practice-confirm'||action==='practice-pass') {
    const p=practiceById(el.dataset.practice),index=Number(el.dataset.step),origin=el.dataset.origin||'';if(!p)return;
    const session=practiceState(p),s=p.steps[index-1];if(action==='practice-confirm'&&s.options?.length&&!s.options[session.choices[index]])return;
    session.steps[index]=action==='practice-confirm'?'done':'skipped';
    location.hash=index<3?practiceHref(p,index+1,origin):`#/practice-done/${p.id}${origin?`/${origin}`:''}`;
  } else if(action==='practice-filter'||action==='topic-filter') refreshFilters(action,el.dataset.category);
  else if(action==='more-records') {state.recordLimit+=12;document.getElementById('archive-results').innerHTML=recordResults();}
  else if(action==='print')window.print();
  else if(action==='share'){const t=state.data.topics.find(t=>t.id===el.dataset.topic);if(t)copyLink(t);}
});
document.addEventListener('change',event=>{
  if(!state.data)return;
  if(event.target.matches('[data-action="ruby"]')) {const y=window.scrollY;state.ruby=event.target.checked;route();const tools=document.querySelector('.read-tools');if(tools)tools.open=true;window.scrollTo({top:y,behavior:'instant'});document.querySelector('[data-action="ruby"]')?.focus({preventScroll:true});}
  else if(event.target.id==='record-category') {state.recordCategory=event.target.value;state.recordLimit=12;document.getElementById('archive-results').innerHTML=recordResults();}
});
document.addEventListener('input',event=>{if(state.data && event.target.id==='record-search'){state.recordQuery=event.target.value;state.recordLimit=12;document.getElementById('archive-results').innerHTML=recordResults();}});
window.addEventListener('hashchange',()=>{if(state.data)route();});
window.addEventListener('popstate',()=>{if(state.data)route();});
fetch((document.documentElement?.dataset?.siteRoot||'./')+'content.json').then(response=>{if(!response.ok)throw new Error('Content unavailable');return response.json();}).then(data=>{state.data=data;route();}).catch(()=>{
  main.innerHTML='<div class="page-container"><h1>よみこめませんでした。</h1><p>つうしんを たしかめて、もういちど ひらいてね。</p><button class="button primary" onclick="location.reload()">もういちど</button><p>日本国内で緊急の事件は110。警察への相談は#9110。24時間子供SOSは0120-0-78310。</p></div>';
});
