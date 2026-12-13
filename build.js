#!/usr/bin/env node
/**
 * Builds propfirmpassing.space — a single-page site about prop firm passing services.
 *
 * Sources:
 *   content/index.html            the page body, with {{TOKENS}} for generated blocks
 *   data/snapshot-<date>.json     the dated price and rule figures used in the tables
 *   data/faq.json                 questions and answers, rendered visibly AND as FAQPage schema
 *   assets/style.css              stylesheet, copied into the build
 *
 * Output: docs/ (GitHub Pages convention). Nothing in docs/ is hand-written.
 *
 * Performance rules this build follows: no JavaScript, no web fonts, no image
 * requests (every illustration is inline SVG), one stylesheet.
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const CONTENT = path.join(ROOT, 'content', 'index.html');
const OUT = path.join(ROOT, 'docs');

const TELEGRAM = {
  handle: '@voraspas',
  url: 'https://t.me/voraspas'
};

// Brand mark for the header: a floor line with an equity step above it.
const MARK = `<svg class="mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false"><rect x="1" y="1" width="30" height="30" rx="8" fill="#16624a"/><path d="M7 22 L12 17 L16 19 L25 10" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><line x1="7" y1="25" x2="25" y2="25" stroke="#8fd3bb" stroke-width="2" stroke-linecap="round"/></svg>`;

const TG_ICON = `<svg class="tg-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M21.94 4.3 18.6 20.1c-.25 1.1-.9 1.38-1.82.86l-5.03-3.7-2.43 2.34c-.27.27-.5.5-1.02.5l.36-5.13 9.34-8.44c.4-.36-.09-.56-.63-.2L6.02 13.2.99 11.63c-1.1-.34-1.12-1.1.23-1.63L20.1 2.77c.91-.34 1.71.2 1.4 1.53Z"/></svg>`;

const SITE = {
  name: 'Prop Firm Passing',
  domain: 'propfirmpassing.space',
  url: 'https://propfirmpassing.space',
  title: 'Prop Firm Rules: 20 Firms, Targets and Drawdown Compared',
  description:
    "Prop firm rules for 20 firms, read from each firm's own rulebook: targets, daily and max loss in dollars, drawdown type and payout split. $220 pass or 25% funded account management.",
  lastReviewed: '2026-12-05',
  // Date the document itself last changed, which is not the date the figures were
  // read: a structural edit should refresh the sitemap entry without claiming the
  // prices were re-checked. Used only for sitemap lastmod.
  updated: '2026-12-07',
  // The one outbound link to the sibling site. It lives here rather than in
  // content/index.html because every layout() page carries the same footer, so the
  // homepage and 404.html cannot drift apart.
  related: {
    url: 'https://elitepropx.com/',
    name: 'Elite Prop X',
    desc: 'prop firm reviews, challenge guides and payout timelines'
  },
  // Search Console ownership. Both methods are emitted so verification cannot fail
  // on a stale file: the HTML file must stay at the site root after verification,
  // and the build wipes docs/ on every run, so it is written here rather than by hand.
  googleSiteVerification: 'google21a9e6a0ea2d4d8a',
  // IndexNow key: the file /<key>.txt must be live at the site root before a URL
  // submission is accepted. Like the Search Console file it is emitted by the
  // build, because the build wipes docs/ on every run.
  indexNowKey: '98bb0c7e8030219957cf3f2cc50c9d5b',
  telegram: TELEGRAM,
  disclosure:
    'This site is operated by the provider of the flat $220 service described here, so that provider\'s row in the price table is our own price rather than an independent figure. Prices for every other provider come from their own pricing pages, read on the dates shown.'
};

// /vps/ sells a different product (residential IP servers) under its own header and
// its own stylesheet. It is built here rather than kept as a hand-written file so the
// build, the sitemap and the Telegram CTA stay in one place. Declared after SITE,
// because VPS.url is derived from SITE.url.
const VPS = {
  url: SITE.url + '/vps/',
  brand: 'Residential IP VPS',
  title: 'Residential IP VPS — Static Residential IPv4 Hosting from $52 for Six Months',
  description:
    'Residential IP VPS with a dedicated static residential IPv4, NVMe storage and full administrative access. Four plans from $52 for six months, provisioned in about fifteen minutes.',
  lastReviewed: '2026-11-02',
  // Starter is billed for a six-month term; the three plans above it keep the
  // two-month term. The term travels with the plan so the offer schema cannot
  // disagree with the card.
  plans: [
    { name: 'Starter', price: '52', term: 'P6M' },
    { name: 'Pro', price: '79', term: 'P2M' },
    { name: 'Business', price: '129', term: 'P2M' },
    { name: 'Enterprise', price: '199', term: 'P2M' }
  ]
};

// Editorial pages. They answer the questions the sales page has to assume, and they
// exist so the domain is not made only of offer pages: a site of 21 commercial URLs
// and nothing else gives Google no reason to index any of them. Each body lives in
// content/guides/<slug>.html and is written without reference to the price table
// except where it is the subject, so the three do not read as one template. Listed
// here rather than discovered, so the hub, the sitemap and the build cannot disagree.
const GUIDES = [
  {
    slug: 'how-passing-services-work',
    kicker: 'Guide 1 of 3',
    title: 'How a Prop Firm Passing Service Works: The Credentials, the Demo, the Handover',
    desc:
      'What a passing service actually does with your account, which credentials you should and should not send, what the firm sees during the evaluation, and what the word passed does not cover.',
    hero: '01-desk.jpg',
    updated: '2026-12-13'
  },
  {
    slug: 'third-party-trading-rules',
    kicker: 'Guide 2 of 3',
    title: 'Third-Party Trading Rules at Prop Firms: What to Check Before You Pay',
    desc:
      'The four phrases to search for in a rulebook, the three ways firms word the rule, what a breach costs at payout review, and how to get an answer in writing before you pay anyone.',
    hero: '01-contract.jpg',
    updated: '2026-12-13'
  },
  {
    slug: 'retry-cost-vs-fee',
    kicker: 'Guide 3 of 3',
    title: 'Prop Firm Retry Cost vs a Flat Passing Fee: The Arithmetic',
    desc:
      'Evaluation fee divided by your pass rate is the real cost of retrying a challenge. A worked table at a $550 fee, the five things the formula leaves out, and which route fits which situation.',
    hero: '01-calculator.jpg',
    updated: '2026-12-13'
  }
];

const GUIDES_URL = SITE.url + '/guides/';

// Old addresses, all retired when the tracker collapsed into one page. The host is
// Netlify, so these are real 301s from a _redirects file rather than the meta-refresh
// stubs GitHub Pages forced. Anything not listed here falls through to 404.html.
//
// The /blog/ entry is a splat: that section existed on an earlier build of the site and
// is gone, and Bing still lists one of its posts. Matching the whole prefix means an old
// post address that no list here remembers still lands on the page that replaced it
// instead of a 404.
const REDIRECTS = [
  'prices.html',
  'rules.html',
  'methodology.html',
  'blog/*',
  // Pages that existed in the earlier build and were dropped without a redirect.
  // Bing still lists them, so each one 404ed on a crawled, indexed address until
  // this list covered it. The splat form matters: Bing knows /about/ and /about.html
  // as separate URLs, and a rule for only the .html one leaves the trailing-slash
  // form a 404 on a crawled address.
  'about*',
  'privacy*',
  'disclaimer*',
  'videos*',
  'propfirmpeak*'
];

// ---------------------------------------------------------------- data loading

function latestSnapshot() {
  const files = fs
    .readdirSync(DATA_DIR)
    .filter((f) => /^snapshot-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
  if (!files.length) throw new Error('No snapshots found in ' + DATA_DIR);
  const file = files[files.length - 1];
  return { snapshot: JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')), file };
}

const loadFaq = () => JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'faq.json'), 'utf8'));

// ------------------------------------------------------------------ rendering

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function table(tableData) {
  const head = tableData.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('');
  const rows = tableData.rows
    .map((r) => {
      const cells = r.cells
        .map((c, i) =>
          i === 0
            ? `<th scope="row">${esc(c)}${
                r.source
                  ? ` <a class="src" href="${esc(r.source)}" rel="nofollow noopener" target="_blank">source</a>`
                  : ''
              }</th>`
            : `<td${/^\$[\d,]+$/.test(c) ? ' class="price"' : ''}>${esc(c)}</td>`
        )
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('\n          ');
  return `<div class="table-scroll"><table>
        <thead><tr>${head}</tr></thead>
        <tbody>
          ${rows}
        </tbody>
      </table></div>`;
}

function faqBlock(faq) {
  return faq.items
    .map(
      (item) =>
        `<details class="faq"><summary>${esc(item.q)}</summary><div class="faq-a"><p>${esc(
          item.a
        )}</p></div></details>`
    )
    .join('\n    ');
}

function schema(snapshot, faq) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': SITE.url + '/#organization',
        name: SITE.name,
        url: SITE.url + '/',
        sameAs: [TELEGRAM.url],
        description: 'Prop firm evaluation passing service and funded account management.'
      },
      {
        '@type': 'WebSite',
        '@id': SITE.url + '/#website',
        url: SITE.url + '/',
        name: SITE.name,
        description: SITE.description,
        inLanguage: 'en',
        dateModified: SITE.lastReviewed,
        publisher: { '@id': SITE.url + '/#organization' }
      },
      {
        '@type': 'Service',
        '@id': SITE.url + '/#service',
        name: 'Prop firm passing service',
        serviceType: 'Prop firm evaluation passing',
        description:
          "Completion of a prop firm evaluation to its profit target under the firm's own rules, for a flat fee at any account size, subject to the firm's terms permitting third-party account management. A free seven-day demo test is available before purchase.",
        url: SITE.url + '/',
        areaServed: 'Worldwide',
        provider: { '@id': SITE.url + '/#organization' },
        offers: {
          '@type': 'Offer',
          price: '220',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: TELEGRAM.url
        }
      },
      {
        '@type': 'Service',
        '@id': SITE.url + '/#account-management',
        name: 'Funded prop firm account management',
        serviceType: 'Funded prop firm account management',
        description:
          "Ongoing management of a funded prop firm account at any firm, for 25% of each payout and nothing charged up front, subject to the firm's own funded terms permitting third-party account management.",
        url: SITE.url + '/#manage',
        areaServed: 'Worldwide',
        provider: { '@id': SITE.url + '/#organization' },
        offers: {
          '@type': 'Offer',
          description: '25% of each payout, charged only when a payout is made',
          availability: 'https://schema.org/InStock',
          url: TELEGRAM.url
        }
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.items.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a }
        }))
      }
    ]
  };
}

function layout({
  title,
  desc,
  body,
  canonical,
  robots = 'index, follow',
  schemaData,
  // Sub-pages sit one level down from the homepage, so their header and footer links
  // have to resolve from /firm/ rather than /firm/#order. linkBase prefixes every
  // in-page anchor; navItems replaces the homepage section list.
  linkBase = '',
  navItems
}) {
  const tgBtn = (label, cls = 'btn btn-tg') =>
    `<a class="${cls}" href="${TELEGRAM.url}" target="_blank" rel="noopener">${TG_ICON}<span>${esc(
      label
    )}</span></a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="${esc(robots)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0f4a37">
<meta name="google-site-verification" content="${esc(SITE.googleSiteVerification)}">
<link rel="stylesheet" href="/assets/style.css">
${schemaData ? `<script type="application/ld+json">\n${JSON.stringify(schemaData, null, 2)}\n</script>\n` : ''}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head">
  <div class="wrap head-inner">
    <a class="brand" href="/">
      ${MARK}
      <span class="brand-text"><span class="brand-name">${esc(SITE.name)}</span><span class="brand-sub">${esc(
        SITE.domain
      )}</span></span>
    </a>
    <nav class="site-nav" aria-label="Sections">
      ${(
        navItems || [
          { href: linkBase + '#order', label: 'Order — $220', cls: 'nav-order' },
          { href: linkBase + '#manage', label: 'Manage — 25%' },
          { href: linkBase + '#demo', label: 'Demo test' },
          { href: linkBase + '#cost', label: 'Prices' },
          { href: linkBase + '#firms', label: 'Firm terms' },
          { href: linkBase + '#rules', label: 'Rules' },
          { href: linkBase + '#verify', label: 'Checks' },
          { href: linkBase + '#proof', label: 'Evidence' },
          { href: linkBase + '#faq', label: 'FAQ' },
          { href: '/guides/', label: 'Guides' }
        ]
      )
        .map((i) => `<a${i.cls ? ` class="${i.cls}"` : ''} href="${esc(i.href)}">${esc(i.label)}</a>`)
        .join('\n      ')}
      ${tgBtn('Order', 'btn btn-tg btn-sm')}
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-foot">
  <div class="wrap foot-grid">
    <div>
      <p class="foot-brand">${MARK}<span>${esc(SITE.name)}</span></p>
      <p class="disclosure"><strong>Disclosure.</strong> ${esc(SITE.disclosure)}</p>
    </div>
    <div>
      <p class="foot-h">Start</p>
      ${tgBtn('Message ' + TELEGRAM.handle)}
      <p class="foot-alt">Telegram is the only contact channel for this site. There is no email address, form or phone number here.</p>
      <p class="foot-alt"><strong>Also from the same operator:</strong> <a href="${esc(
        SITE.related.url
      )}">${esc(SITE.related.name)}</a> — ${esc(SITE.related.desc)}.</p>
    </div>
  </div>
  <div class="wrap">
    <p class="meta">Figures in the tables were read from each provider's own pricing page or each firm's own documentation on the dates shown, and they change without notice — confirm against the source before acting on them. Nothing here is financial advice, and nothing here is a promise about a funded payout, which is governed by rules the evaluation does not test.</p>
    <p class="meta">Page last reviewed ${esc(SITE.lastReviewed)} · <a href="${esc(
      linkBase
    )}#demo">How the seven-day demo and the pass work</a></p>
  </div>
</footer>
<a class="tg-float" href="${TELEGRAM.url}" target="_blank" rel="noopener" aria-label="Message us on Telegram ${esc(
    TELEGRAM.handle
  )}">${TG_ICON}<span class="tg-float-text"><strong>Pass your evaluation</strong><small>${esc(
    TELEGRAM.handle
  )}</small></span></a>
</body>
</html>
`;
}

// The /vps/ document is assembled separately from layout(): that function emits the
// passing-service header, nav and footer, none of which belong on a hosting sales page.
// Everything shared with the rest of the site is the token set and the Telegram URL.
function vpsPage() {
  const body = fs
    .readFileSync(path.join(ROOT, 'content', 'vps.html'), 'utf8')
    .split('{{TELEGRAM_URL}}')
    .join(TELEGRAM.url);

  if (body.includes('{{')) throw new Error('Unreplaced token left in content/vps.html');

  const schemaData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': VPS.url + '#organization',
        name: VPS.brand,
        url: VPS.url,
        sameAs: [TELEGRAM.url]
      },
      {
        '@type': 'Product',
        name: VPS.brand,
        description: VPS.description,
        brand: { '@type': 'Brand', name: VPS.brand },
        offers: VPS.plans.map((plan) => ({
          '@type': 'Offer',
          name: plan.name,
          price: plan.price,
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: VPS.url + '#plans',
          // The term is part of the offer rather than something only the visible
          // copy states, and it differs by plan, so it comes from plan.term.
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: plan.price,
            priceCurrency: 'USD',
            billingDuration: plan.term
          }
        }))
      }
    ]
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(VPS.title)}</title>
<meta name="description" content="${esc(VPS.description)}">
<link rel="canonical" href="${esc(VPS.url)}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(VPS.title)}">
<meta property="og:description" content="${esc(VPS.description)}">
<meta property="og:url" content="${esc(VPS.url)}">
<meta property="og:site_name" content="${esc(VPS.brand)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#07231b">
<link rel="stylesheet" href="/assets/vps.css">
<script type="application/ld+json">
${JSON.stringify(schemaData, null, 2)}
</script>
</head>
<body>
${body}
</body>
</html>
`;
}

function page404() {
  return layout({
    title: 'Page not found | ' + SITE.name,
    desc: 'That page does not exist on this site.',
    canonical: SITE.url + '/404.html',
    robots: 'noindex, follow',
    body: `
<section class="intro">
  <div class="wrap">
    <h1>That page does not exist</h1>
    <p class="lede">This site is a single page about prop firm passing services. The link may be out of date, or the address may have a typo in it.</p>
    <div class="cta-row"><a class="btn" href="/">Go to the page</a></div>
  </div>
</section>
`
  });
}

// ------------------------------------------------------------------ firm pages

// One page per firm, generated from data/firms.json. Everything firm-specific lives in
// the data file; every figure in the artifacts is computed from those numbers, so a
// table cannot drift away from the paragraph that describes it.
const FIRMS_FILE = path.join(DATA_DIR, 'firms.json');
const loadFirms = () => JSON.parse(fs.readFileSync(FIRMS_FILE, 'utf8'));

const usd = (n) => '$' + Math.round(Number(n)).toLocaleString('en-US');
const pctDollars = (size, pct) => (pct == null ? null : (size * pct) / 100);
const DASH = '\u2014';
const MIDDOT = ' \u00b7 ';

const headline = (firm) => firm.programs.find((p) => p.name === firm.headlineProgram) || firm.programs[0];


// Some firms publish their limits in dollars, and those dollars do not scale linearly
// with the account size, so one percentage cannot describe them. A program may carry
// `usd` arrays aligned with its sizes; the six percentage-based figures then use the
// percentages at the headline size, while every table reads the real dollars.
function dollarsFor(firm, p) {
  if (!p.usd) return null;
  const sizes = p.sizes || firm.sizes;
  const arr = (key) => {
    const v = p.usd[key];
    if (v == null) return null;
    return Array.isArray(v) ? v : sizes.map(() => v);
  };
  return {
    sizes,
    target1: arr('target1'),
    target2: arr('target2'),
    daily: arr('daily'),
    max: arr('max')
  };
}

function dollarAt(firm, p, key, size) {
  const d = dollarsFor(firm, p);
  if (!d) return pctDollars(size, p[key]);
  const list = d[key];
  if (!list) return null;
  const i = d.sizes.indexOf(size);
  const v = i === -1 ? null : list[i];
  return v == null ? null : v;
}

function normalizeFirm(firm) {
  if (!firm.dollarMode) return firm;
  for (const p of firm.programs) {
    if (!p.usd) continue;
    for (const key of ['target1', 'target2', 'daily', 'max']) {
      const v = dollarAt(firm, p, key, firm.headlineSize);
      p[key] = v == null ? null : Math.round((v / firm.headlineSize) * 10000) / 100;
    }
  }
  return firm;
}

const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

const usdRange = (list) => {
  if (!list) return DASH;
  const vals = list.filter((v) => v != null);
  if (!vals.length) return DASH;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  return lo === hi ? usd(lo) : usd(lo) + '\u2013' + usd(hi);
};

function programMatrix(firm) {
  const cell = (p, key) => {
    const d = dollarsFor(firm, p);
    if (!d) return null;
    const list = d[key];
    if (!list) return key === 'daily' ? 'None' : DASH;
    return usdRange(list);
  };
  const rows = firm.programs.map((p) => ({
    cells: firm.dollarMode
      ? [p.name, p.market, cell(p, 'target1'), cell(p, 'target2'), cell(p, 'daily'), cell(p, 'max') + ' ' + p.maxType, p.split]
      : [
          p.name,
          p.market,
          p.target1 == null ? 'No evaluation' : p.target1 + '%',
          p.target2 == null ? DASH : p.target2 + '%',
          p.daily == null ? 'None' : p.daily + '%',
          p.max + '% ' + p.maxType,
          p.split
        ]
  }));
  return table({
    columns: [
      firm.short + ' program',
      'Market',
      firm.dollarMode ? 'Profit target' : 'Phase 1 target',
      firm.dollarMode ? 'Phase 2' : 'Phase 2 target',
      'Daily loss',
      'Maximum loss',
      'Profit split'
    ],
    rows
  });
}

function dollarTable(firm) {
  const rows = [];
  for (const p of firm.programs) {
    const sizes = p.sizes || firm.sizes;
    const d = dollarsFor(firm, p);
    const cell = (size, key) => {
      if (d) {
        const list = d[key];
        const v = list ? list[d.sizes.indexOf(size)] : null;
        return v == null ? (key === 'daily' ? 'None' : DASH) : usd(v);
      }
      return p[key] == null ? (key === 'daily' ? 'None' : DASH) : usd(pctDollars(size, p[key]));
    };
    for (const size of sizes) {
      rows.push({
        cells: [p.name + MIDDOT + usd(size), cell(size, 'target1'), cell(size, 'daily'), cell(size, 'max')]
      });
    }
  }
  return table({
    columns: [
      firm.short + ' program and account size',
      firm.dollarMode ? 'Profit target in dollars' : 'Target in dollars',
      'Daily loss in dollars',
      'Maximum loss in dollars'
    ],
    rows
  });
}

// The ladder is the page's signature artifact: the four lines the rulebook actually
// turns on, drawn to one scale so the distance between them is visible rather than
// described. Scale is 17px per percentage point.
function ladderSvg(firm) {
  const p = headline(firm);
  const size = firm.headlineSize;
  const baseY = 175;
  // Scale to the program's largest percentage so a 12% floor still fits the canvas;
  // 17px per point is the ceiling, not a fixed rate.
  const span = Math.max(p.max, p.target1 || 0, p.daily || 0, 1);
  const S = Math.min(17, (baseY - 40) / span);
  const yOf = (pct) => Math.round(baseY - pct * S);

  const lines = [];
  if (p.target1 != null) {
    lines.push({
      y: yOf(p.target1),
      colour: '#16624a',
      label: firm.dollarMode ? 'Profit target' : 'Profit target ' + p.target1 + '%',
      value: usd(dollarAt(firm, p, 'target1', size)),
      dash: ''
    });
  }
  lines.push({ y: baseY, colour: '#24352e', label: 'Starting balance', value: usd(size), dash: '' });
  // When the daily and maximum limits are the same number, one line is drawn once:
  // two identical labels on top of each other would be unreadable.
  const combined = p.daily != null && p.daily === p.max;
  if (p.daily != null && !combined) {
    lines.push({
      y: yOf(-p.daily),
      colour: '#a8621a',
      label: firm.dollarMode ? 'Daily loss line' : 'Daily loss line ' + p.daily + '%',
      value: usd(dollarAt(firm, p, 'daily', size)),
      dash: ' stroke-dasharray="8 5"'
    });
  }
  lines.push({
    y: yOf(-p.max),
    colour: '#9c2b2b',
    label: firm.dollarMode ? 'Maximum loss' : combined ? 'Daily and maximum loss ' + p.max + '%' : 'Maximum loss ' + p.max + '%',
    value: usd(dollarAt(firm, p, 'max', size)),
    dash: ''
  });

  const bandBottom = p.daily != null ? yOf(-p.daily) : yOf(-p.max);

  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 2 ${DASH} ${esc(p.name)} at ${usd(size)}</p>
        <p>Every line the rulebook turns on, drawn to one scale. The shaded band is what a single session is allowed to take. Touching the bottom line ends the account, whatever the balance was the day before.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 320" role="img" aria-label="Drawdown ladder for ${esc(
        p.name
      )} at ${usd(size)}: target, starting balance, daily loss line and maximum loss">
        <rect x="215" y="${baseY}" width="415" height="${Math.max(
    0,
    bandBottom - baseY
  )}" fill="#f0e9de"/>
        ${lines
          .map(
            (l) =>
              `<line x1="215" x2="630" y1="${l.y}" y2="${l.y}" stroke="${l.colour}" stroke-width="2.2"${l.dash}/>` +
              `<text x="205" y="${l.y + 4}" text-anchor="end" class="fig-label">${esc(l.label)}</text>` +
              `<text x="638" y="${l.y + 4}" class="fig-value">${esc(l.value)}</text>`
          )
          .join('\n        ')}
        <line x1="215" y1="26" x2="215" y2="292" stroke="#c9c2b6" stroke-width="1.5"/>
      </svg>
      <figcaption class="figure-note">Percentages converted at the account size shown, rounded to the dollar. ${p.daily != null ? `One session can consume ${Math.round((p.daily / p.max) * 100)}% of the account's entire loss budget on this program: ${p.daily}% against a ${p.max}% maximum.` : `This program has no daily line. The only limit is the ${p.max}% maximum, and one bad session can take all of it.`}</figcaption>
    </figure>`;
}

// Two paths through the same limits. Illustrative by construction, and labelled as
// such: the point is the shape of the decision, not a forecast of any account.
function equitySvg(firm) {
  const p = headline(firm);
  const target = p.target1 == null ? 6 : p.target1;
  const hasDaily = p.daily != null;
  const daily = hasDaily ? p.daily : p.max;

  const pass = [0, 0.4, -0.2, 0.5, 1.1, 0.6, 1.9, 2.4, 1.8, 3.1, 3.8, 4.6, 5.2, target];
  const breach = [0, -0.5, -1.7, -1.1, -2.8, -(daily + 0.4)];

  // Scale to whichever is larger, the target above the start or the limit below it, so
  // neither end of the illustration can fall outside the canvas.
  const H = 340;
  const baseY = 235;
  const S = Math.min(15, (baseY - 50) / Math.max(target, 1), (H - 45 - baseY) / Math.max(daily, 1));
  const xOf = (i) => 70 + i * 40;
  const yOf = (v) => Math.round(baseY - v * S);
  const toPoints = (series) => series.map((v, i) => xOf(i) + ',' + yOf(v)).join(' ');

  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 5 ${DASH} one target, two habits</p>
        <p>Illustration, not a track record. The upper path risks small and accepts losing days; the lower one oversizes the first three decisions and never reaches the fourth.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 ${H}" role="img" aria-label="Two illustrative ${esc(
        firm.short
      )} equity paths: one reaching the profit target, one breaching the ${
        hasDaily ? 'daily loss line' : 'maximum loss'
      }">
        <line x1="60" y1="${yOf(0)}" x2="640" y2="${yOf(0)}" stroke="#c9c2b6" stroke-width="1.5"/>
        <line x1="60" y1="${yOf(target)}" x2="640" y2="${yOf(
    target
  )}" stroke="#16624a" stroke-width="1.5" stroke-dasharray="6 5"/>
        ${
          hasDaily
            ? `<line x1="60" y1="${yOf(-daily)}" x2="640" y2="${yOf(
                -daily
              )}" stroke="#a8621a" stroke-width="1.5" stroke-dasharray="6 5"/>`
            : ''
        }
        <text x="70" y="${yOf(target) - 8}" class="fig-label">target ${target}%</text>
        <text x="70" y="${yOf(0) - 8}" class="fig-label">start</text>
        <text x="70" y="${yOf(-daily) + 18}" class="fig-label">${
          hasDaily ? 'daily line ' + daily + '%' : 'maximum loss ' + daily + '%'
        }</text>
        <polyline points="${toPoints(
          pass
        )}" fill="none" stroke="#16624a" stroke-width="2.6" stroke-linejoin="round"/>
        <polyline points="${toPoints(
          breach
        )}" fill="none" stroke="#9c2b2b" stroke-width="2.6" stroke-linejoin="round"/>
        <text x="${xOf(pass.length - 1) + 8}" y="${yOf(target) - 10}" class="fig-label">+${target}%, day 14</text>
        <text x="${xOf(breach.length - 1) - 6}" y="${yOf(-(daily + 0.4)) + 20}" text-anchor="end" class="fig-label">breach, day 5</text>
      </svg>
      <figcaption class="figure-note">Sessions run left to right. The same market, the same entries, one difference in position size.</figcaption>
    </figure>`;
}

// Four further artifacts, each computed from the same program records the tables use.
// They are illustrations of arithmetic, not forecasts, and every caption says so.
const shortUsd = (n) =>
  n >= 1000 ? '$' + (Math.round(n / 100) / 10).toLocaleString('en-US') + 'k' : usd(n);

// Programs ask for a target and allow a loss budget. Drawn to one scale, the two bars
// show whether a program's target is shorter or longer than the room it gives to lose.
function programBarsSvg(firm) {
  if (firm.dollarMode) return programBarsDollar(firm);
  const all = firm.programs.filter((p) => p.target1 != null);
  const progs = all.slice(0, 6);
  const maxScale = Math.max(1, ...progs.map((p) => Math.max(p.target1, p.max))) + 1;
  const W = 700;
  const left = 205;
  const right = 615;
  const rowH = 54;
  const top = 46;
  const H = top + progs.length * rowH + 8;
  const scale = (right - left) / maxScale;
  const rows = progs
    .map((p, i) => {
      const y = top + i * rowH;
      const tw = p.target1 * scale;
      const mw = p.max * scale;
      return (
        `<text x="${left - 12}" y="${y + 14}" text-anchor="end" class="fig-label">${esc(p.name)}</text>` +
        `<rect x="${left}" y="${y}" width="${tw}" height="13" rx="2" fill="#16624a"/>` +
        `<text x="${left + tw + 7}" y="${y + 11}" class="fig-value">${p.target1}% target</text>` +
        `<rect x="${left}" y="${y + 18}" width="${mw}" height="13" rx="2" fill="#9c2b2b" opacity="0.85"/>` +
        `<text x="${left + mw + 7}" y="${y + 29}" class="fig-value">${p.max}% max loss</text>`
      );
    })
    .join('\n        ');
  const note =
    all.length > 6 ? ' The six largest lines are drawn; the table above lists every program.' : '';
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 1 ${DASH} what each ${esc(firm.short)} program asks against what it allows</p>
        <p>Phase-one target and maximum loss drawn to one scale. The longer the green bar relative to the red one beneath it, the less room the program leaves for the losing weeks every evaluation contains.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart comparing profit targets with maximum loss for ${esc(
    firm.short
  )} programs">
        <line x1="${left}" y1="${top - 8}" x2="${left}" y2="${H - 12}" stroke="#c9c2b6" stroke-width="1.4"/>
        ${rows}
      </svg>
      <figcaption class="figure-note">Percentages of the starting balance. A program whose target bar is longer than its loss bar is asking for more than it will ever let the account give back, so the pass has to be built without ever being down by the difference.${note}</figcaption>
    </figure>`;
}

// The same limits, read down the sizes the firm actually sells. Percentages do not change
// with size, so the lines are straight, but the dollars involved do not look straight to
// anyone deciding which account they can afford to lose.
function sizeScaleSvg(firm) {
  if (firm.dollarMode) return sizeScaleDollar(firm);
  const p = headline(firm);
  const sizes = (p.sizes || firm.sizes).slice(0, 8);
  const series = [
    { label: 'Profit target', colour: '#16624a', pct: p.target1 },
    { label: 'Daily loss', colour: '#a8621a', pct: p.daily },
    { label: 'Maximum loss', colour: '#9c2b2b', pct: p.max }
  ].filter((s) => s.pct != null);
  const yMax = Math.max(
    ...sizes.map((z) => Math.max(...series.map((s) => (z * s.pct) / 100)))
  );
  const X0 = 88;
  const X1 = 640;
  const Y0 = 268;
  const Y1 = 62;
  const xOf = (i) =>
    sizes.length === 1 ? Math.round((X0 + X1) / 2) : Math.round(X0 + (i * (X1 - X0)) / (sizes.length - 1));
  const yOf = (v) => Math.round(Y0 - (v / yMax) * (Y0 - Y1));
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = yOf(yMax * f);
      return (
        `<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" stroke="#e4ddd1" stroke-width="1"/>` +
        `<text x="${X0 - 10}" y="${y + 4}" text-anchor="end" class="fig-label">${shortUsd(
          yMax * f
        )}</text>`
      );
    })
    .join('\n        ');
  const labelled = new Set();
  const paths = series
    .map((s) => {
      const pts = sizes.map((z, i) => xOf(i) + ',' + yOf((z * s.pct) / 100)).join(' ');
      const dots = sizes
        .map(
          (z, i) =>
            `<circle cx="${xOf(i)}" cy="${yOf(
              (z * s.pct) / 100
            )}" r="3.2" fill="${s.colour}"/>`
        )
        .join('');
      const last = sizes.length - 1;
      const lastValue = Math.round((sizes[last] * s.pct) / 100);
      // When two lines end at the same dollar figure, one label is enough.
      const label = labelled.has(lastValue)
        ? ''
        : `<text x="${xOf(last) + 10}" y="${yOf(
            lastValue
          ) + 4}" class="fig-label">${usd(lastValue)}</text>`;
      labelled.add(lastValue);
      return (
        `<polyline points="${pts}" fill="none" stroke="${s.colour}" stroke-width="2.4" stroke-linejoin="round"/>` +
        dots +
        label
      );
    })
    .join('\n        ');
  const legend = series
    .map(
      (s, i) =>
        `<circle cx="${92 + i * 190}" cy="34" r="5" fill="${s.colour}"/>` +
        `<text x="${102 + i * 190}" y="38" class="fig-label">${esc(s.label)} ${s.pct}%</text>`
    )
    .join('\n        ');
  const sizeLabels = sizes
    .map(
      (z, i) =>
        `<text x="${xOf(i)}" y="${Y0 + 22}" text-anchor="middle" class="fig-label">${shortUsd(
          z
        )}</text>`
    )
    .join('\n        ');
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 3 ${DASH} the same percentages across ${esc(
    firm.short
  )}'s account sizes</p>
        <p>The rulebook does not change with the size of the account; the money does. Read the gap between the green and red lines at the size you are considering, not at the smallest one the firm advertises.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 300" role="img" aria-label="Line chart of ${esc(
        p.name
      )} target, daily loss and maximum loss in dollars across published account sizes">
        ${legend}
        ${grid}
        ${paths}
        ${sizeLabels}
      </svg>
      <figcaption class="figure-note">Dollars at each published size for ${esc(
        p.name
      )}, converted from the percentages above. The largest account on the page also carries the largest single-day number, which is why the fee is flat and the loss is not.</figcaption>
    </figure>`;
}

// Static and trailing floors over the same run of profits. The point is the moment the
// trailing floor catches up and stops: a trader who does not notice it behaves as though
// the room is still growing when it has already frozen.
function floorSvg(firm) {
  const p = headline(firm);
  const m = p.max;
  const equity = [0, 1.2, 0.4, 2.1, 3.0, 2.4, 4.2, 5.0, 4.1, 5.8, 6.6, 7.4];
  let peak = 0;
  const trail = equity.map((v) => {
    peak = Math.max(peak, v);
    return Math.min(peak - m, 0);
  });
  // The canvas has to hold the floor as well as the equity, so the scale runs from
  // just below -max up to the highest path value rather than from zero.
  const vMax = Math.max(8, m + 2, ...equity);
  const vMin = -m - 1;
  const X0 = 78;
  const X1 = 640;
  const Y0 = 250;
  const Y1 = 62;
  const xOf = (i) => Math.round(X0 + (i * (X1 - X0)) / (equity.length - 1));
  const yOf = (v) => Math.round(Y0 - ((v - vMin) / (vMax - vMin)) * (Y0 - Y1));
  const eqPts = equity.map((v, i) => xOf(i) + ',' + yOf(v)).join(' ');
  const trPts = trail.map((v, i) => xOf(i) + ',' + yOf(v)).join(' ');
  const trailing = /trailing/i.test(p.maxType);
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 4 ${DASH} the floor under ${article(p.name)} ${esc(p.name)} account</p>
        <p>The green path is an illustrative run of profits. The red line is a static floor at ${m}% below the start. The amber line is what the same floor does when it trails the peak instead.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 300" role="img" aria-label="Static and trailing ${m} percent drawdown floors under an illustrative ${esc(
        firm.short
      )} equity curve">
        <line x1="${X0}" x2="${X1}" y1="${yOf(0)}" y2="${yOf(
    0
  )}" stroke="#c9c2b6" stroke-width="1.4"/>
        <text x="${X0 + 8}" y="${yOf(0) - 7}" class="fig-label">start</text>
        <line x1="${X0}" x2="${X1}" y1="${yOf(-m)}" y2="${yOf(
    -m
  )}" stroke="#9c2b2b" stroke-width="2.2"/>
        <text x="${X0 + 8}" y="${yOf(-m) + 16}" class="fig-label">static ${DASH}${m}%</text>
        <polyline points="${trPts}" fill="none" stroke="#a8621a" stroke-width="2.2" stroke-dasharray="7 4"/>
        <polyline points="${eqPts}" fill="none" stroke="#16624a" stroke-width="2.6" stroke-linejoin="round"/>
        <text x="${X1}" y="${yOf(trail[trail.length - 1]) - 10}" text-anchor="end" class="fig-label">trailing floor</text>
      </svg>
      <figcaption class="figure-note">${esc(firm.name)} documents ${esc(
    p.name
  )} as ${esc(p.maxType)}. ${trailing ? 'Once the trailing floor reaches the starting balance it stops moving, so the second half of the evaluation is played against a fixed line even though the first half was not.' : 'A static floor never follows profit upward, so the room shown at the start is the room that exists at the end.'} The paths are illustrative; the floor arithmetic is not.</figcaption>
    </figure>`;
}

// How many consecutive losers each risk level can absorb. The same numbers as the risk
// table, drawn so the difference between the daily line and the account's end is visible.
function streakSvg(firm) {
  const p = headline(firm);
  const risks = [0.25, 0.5, 1, 1.5];
  const daily = p.daily;
  const toDaily = risks.map((r) => (daily == null ? null : Math.ceil(daily / r)));
  const toMax = risks.map((r) => Math.ceil(p.max / r));
  const values = toMax.concat(toDaily.filter((v) => v != null));
  const yMax = Math.max(1, ...values);
  const W = 700;
  const H = 320;
  const X0 = 88;
  const X1 = 636;
  const Y0 = 266;
  const Y1 = 62;
  const group = (X1 - X0) / risks.length;
  const barW = 26;
  const yOf = (v) => Math.round(Y0 - (v / yMax) * (Y0 - Y1));
  const grid = [0, 0.5, 1]
    .map((f) => {
      const y = yOf(yMax * f);
      return (
        `<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" stroke="#e4ddd1" stroke-width="1"/>` +
        `<text x="${X0 - 10}" y="${y + 4}" text-anchor="end" class="fig-label">${Math.round(
          yMax * f
        )}</text>`
      );
    })
    .join('\n        ');
  const bars = risks
    .map((r, i) => {
      const cx = X0 + group * i + group / 2;
      const md = toDaily[i];
      const mm = toMax[i];
      const maxBar =
        `<rect x="${cx + 4}" y="${yOf(mm)}" width="${barW}" height="${Y0 - yOf(
          mm
        )}" rx="2" fill="#9c2b2b" opacity="0.85"/>` +
        `<text x="${cx + 4 + barW / 2}" y="${yOf(mm) - 6}" text-anchor="middle" class="fig-value">${mm}</text>`;
      const dayBar =
        md == null
          ? ''
          : `<rect x="${cx - barW - 4}" y="${yOf(md)}" width="${barW}" height="${Y0 - yOf(
              md
            )}" rx="2" fill="#a8621a"/>` +
            `<text x="${cx - 4 - barW / 2}" y="${yOf(md) - 6}" text-anchor="middle" class="fig-value">${md}</text>`;
      return (
        maxBar +
        dayBar +
        `<text x="${cx}" y="${Y0 + 22}" text-anchor="middle" class="fig-label">${r}% risk</text>`
      );
    })
    .join('\n        ');
  const legend =
    (daily == null ? '' : `<rect x="92" y="18" width="12" height="12" rx="2" fill="#a8621a"/><text x="110" y="29" class="fig-label">losses to the daily line</text>`) +
    `<rect x="${daily == null ? 92 : 300}" y="18" width="12" height="12" rx="2" fill="#9c2b2b"/><text x="${
      daily == null ? 110 : 318
    }" y="29" class="fig-label">losses to the maximum loss</text>`;
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 6 ${DASH} consecutive losers at four position sizes</p>
        <p>Each bar is the number of losses in a row, at the stated risk per position, that reaches the relevant line. It is a worst-case ordering, not a forecast: losses do not arrive one after another neatly.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart of consecutive losing trades needed to reach the daily and maximum loss limits at four risk levels on ${esc(
        firm.short
      )}">
        ${legend}
        ${grid}
        ${bars}
      </svg>
      <figcaption class="figure-note">Read from the same ${esc(
        p.name
      )} limits as the table above: ${p.max}% maximum${daily == null ? '' : ` and ${daily}% daily`}. At 1% risk a run of ${Math.ceil(
    p.max / 1
  )} losses ends the account; at 0.25% the same run is four times as long. Position size, not the market, decides which number is reachable.</figcaption>
    </figure>`;
}

function processFlow(firm) {
  const steps = firm.copy.processSteps
    .map(
      (s, i) =>
        `<div class="flow-item"><span class="flow-num">${String(i + 1).padStart(
          2,
          '0'
        )}</span><p>${esc(s)}</p></div>`
    )
    .join('\n        ');
  return `<div class="flow">\n        ${steps}\n      </div>`;
}

function riskTable(firm) {
  const p = headline(firm);
  const target = p.target1 == null ? 6 : p.target1;
  const daily = p.daily == null ? p.max : p.daily;
  const rr = firm.assumedRR || 1.5;
  const rows = [0.25, 0.5, 0.75, 1, 1.5].map((risk) => {
    const win = risk * rr;
    return {
      cells: [
        risk.toFixed(2) + '%',
        win.toFixed(2) + '%',
        String(Math.ceil(target / win)),
        p.daily == null ? 'No daily line' : String(Math.ceil(daily / risk)),
        String(Math.ceil(p.max / risk))
      ]
    };
  });
  return table({
    columns: [
      'Risk per position',
      'Gain per winner at ' + rr + 'R',
      'Winners needed for ' + target + '%',
      'Consecutive losses to breach the daily line',
      'Consecutive losses to end the account'
    ],
    rows
  });
}

function fitsCards(firm) {
  const cards = firm.copy.fits
    .map(
      (f) =>
        `<div class="card"><h3>${esc(f.program)}</h3><p><strong>For:</strong> ${esc(
          f.profile
        )}</p><p>${esc(f.why)}</p></div>`
    )
    .join('\n        ');
  return `<div class="card-grid">\n        ${cards}\n      </div>`;
}

function lostCards(firm) {
  const cards = firm.copy.lostCards
    .map((c) => `<div class="card"><h3>${esc(c.h)}</h3><p>${esc(c.p)}</p></div>`)
    .join('\n        ');
  return `<div class="card-grid">\n        ${cards}\n      </div>`;
}

// The homepage's primary artifact now: every firm's headline plan on one scale, so the
// page answers "what are this firm's rules" before it asks for an order. Dollars are
// used where the firm publishes dollars, because a percentage of a balance is not the
// number a trader has to survive.
function rulesMatrix(firms) {
  const cell = (firm, p, key) => {
    const v = dollarAt(firm, p, key, firm.headlineSize);
    if (v == null) return key === 'daily' ? 'None' : DASH;
    if (firm.dollarMode) return usd(v);
    return p[key] + '%';
  };
  const rows = firms.map((firm) => {
    const p = headline(firm);
    return {
      cells: [
        (firm.display || firm.name) + '|' + firm.slug,
        firm.market,
        p.name + MIDDOT + usd(firm.headlineSize),
        cell(firm, p, 'target1'),
        cell(firm, p, 'daily'),
        cell(firm, p, 'max') + ' ' + p.maxType,
        p.split
      ]
    };
  });
  // The first cell carries "name|slug" so the table can link the firm to its own page
  // without a second column of identical anchors.
  const t = table({
    columns: [
      'Firm',
      'Market',
      'Headline program',
      'Profit target',
      'Daily loss',
      'Maximum loss',
      'Profit split'
    ],
    rows
  });
  return t.replace(/<th scope="row">([^|<]+)\|([^<]+)<\/th>/g, (m, name, slug) =>
    `<th scope="row"><a href="/${slug}/">${name}</a></th>`
  );
}

function firmsIndex(firms, current) {
  const links = firms
    .filter((f) => f.slug !== current)
    .map(
      (f) =>
        `<a class="firm-link" href="/${esc(f.slug)}/"><strong>We pass ${esc(
          f.display || f.name
        )} challenges</strong><span>${esc(f.market)}${MIDDOT}up to ${usd(
          Math.max(...f.sizes)
        )}</span></a>`
    )
    .join('\n        ');
  if (!links) return '';
  return `<div class="firm-grid">\n        ${links}\n      </div>`;
}

function firmsHubPage(firms) {
  const cards = firms
    .map(
      (f) =>
        `<a class="firm-card" href="/${esc(f.slug)}/">` +
        `<span class="firm-card-kicker">${esc(f.market)}${MIDDOT}up to ${usd(Math.max(...f.sizes))}</span>` +
        `<strong>We pass ${esc(f.display || f.name)} challenges</strong>` +
        `<span class="firm-card-copy">${esc((f.lede || '').split('. ')[0])}.</span>` +
        `<span class="firm-card-cta">${esc(f.name)} page ${DASH} flat $220</span>` +
        `</a>`
    )
    .join('\n        ');

  const body = `
<section class="intro">
  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> / Firms</p>
    <p class="eyebrow">Prop firm passing, one page per firm</p>
    <h1>The prop firms we pass challenges for</h1>
    <p class="lede">Every firm below has its own page, with that firm's rule tables, its limits converted to dollars at every account size, and the arithmetic of reaching the target without breaching the daily line. Each one is written for the firm it covers, because a futures trailing drawdown and a CFD daily limit are not the same problem.</p>
    <div class="cta-row"><a class="btn btn-tg" href="${TELEGRAM.url}" target="_blank" rel="noopener">${TG_ICON}<span>Order a pass ${DASH} $220</span></a><a class="btn btn-ghost" href="/">The service and the price</a></div>
    <p class="micro">Flat $220 at any account size${MIDDOT}retries covered${MIDDOT}rules re-read on the day you order</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2>Firm pages</h2>
    <div class="firm-cards">
        ${cards}
    </div>
    <p class="figure-note">${firms.length} firm page${firms.length === 1 ? '' : 's'} so far. If the firm you trade is not here yet, message us anyway: the rules are read from the firm's own document before anything is agreed, and a page follows once the arithmetic is written up.</p>
  </div>
</section>

<section class="cta-band">
  <div class="wrap">
    <h2>Order a pass ${DASH} flat $220, any firm, any size</h2>
    <p class="lede">Tell us the firm, the exact plan and the account size. We confirm the current rules before you buy anything.</p>
    <div class="cta-row"><a class="btn btn-tg" href="${TELEGRAM.url}" target="_blank" rel="noopener">${TG_ICON}<span>Message ${esc(TELEGRAM.handle)}</span></a></div>
  </div>
</section>
`;

  return layout({
    title: 'Prop Firms We Pass: ' + firms.map((f) => f.display || f.name).join(', ') + ' | Prop Firm Passing',
    desc:
      'One page per prop firm we pass evaluations for: ' +
      firms.map((f) => f.display || f.name).join(', ') +
      ". Each carries that firm's own rules, dollar limits and the arithmetic of a pass. Flat $220 at any account size.",
    canonical: SITE.url + '/firms/',
    body,
    linkBase: '/',
    schemaData: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': SITE.url + '/firms/',
          name: 'Prop firms we pass',
          url: SITE.url + '/firms/',
          isPartOf: { '@id': SITE.url + '/#website' },
          about: firms.map((f) => ({
            '@type': 'Service',
            name: 'Passing a ' + f.name + ' evaluation',
            url: SITE.url + '/' + f.slug + '/'
          }))
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
            { '@type': 'ListItem', position: 2, name: 'Firms', item: SITE.url + '/firms/' }
          ]
        }
      ]
    },
    navItems: [
      { href: '/', label: 'Order ' + DASH + ' $220', cls: 'nav-order' },
      { href: '/#steps', label: 'How it works' },
      { href: '/#cost', label: 'Price' },
      { href: '/#proof', label: 'Evidence' },
      { href: '/#faq', label: 'FAQ' }
    ]
  });
}

function firmSchema(firm) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': SITE.url + '/#organization',
        name: SITE.name,
        url: SITE.url + '/',
        sameAs: [TELEGRAM.url]
      },
      {
        '@type': 'Service',
        '@id': SITE.url + '/' + firm.slug + '/#service',
        name: firm.name + ' evaluation passing service',
        // The firm is written both as one word and two, and searchers use both, so the
        // alternate spellings belong in the entity rather than only in the prose.
        alternateName: firm.aliases,
        serviceType: 'Prop firm evaluation passing',
        description:
          'Completion of a ' +
          firm.name +
          ' evaluation to its profit target under the firm\'s own rules, for a flat fee at any account size.',
        url: SITE.url + '/' + firm.slug + '/',
        areaServed: 'Worldwide',
        provider: { '@id': SITE.url + '/#organization' },
        offers: {
          '@type': 'Offer',
          price: '220',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: TELEGRAM.url
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
          { '@type': 'ListItem', position: 2, name: 'Firms', item: SITE.url + '/#firms' },
          { '@type': 'ListItem', position: 3, name: firm.name, item: SITE.url + '/' + firm.slug + '/' }
        ]
      },
      {
        '@type': 'FAQPage',
        mainEntity: firm.faq.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a }
        }))
      }
    ]
  };
}

// The dollar-mode versions of figures 1 and 3: bars and lines of the real dollar limits
// rather than percentages of a balance, because on these plans the percentages change
// with the size the trader buys.
function programBarsDollar(firm) {
  const size = firm.headlineSize;
  const progs = firm.programs.filter((p) => dollarsFor(firm, p)).slice(0, 6);
  const data = progs.map((p) => ({
    name: p.name,
    target: dollarAt(firm, p, 'target1', size),
    max: dollarAt(firm, p, 'max', size)
  }));
  const maxScale = Math.max(1, ...data.map((d) => Math.max(d.target || 0, d.max || 0))) * 1.04;
  const W = 700;
  const left = 215;
  const right = 585;
  const rowH = 54;
  const top = 46;
  const H = top + data.length * rowH + 8;
  const scale = (right - left) / maxScale;
  const rows = data
    .map((d, i) => {
      const y = top + i * rowH;
      const tw = (d.target || 0) * scale;
      const mw = (d.max || 0) * scale;
      return (
        `<text x="${left - 12}" y="${y + 14}" text-anchor="end" class="fig-label">${esc(d.name)}</text>` +
        (d.target == null ? '' : `<rect x="${left}" y="${y}" width="${tw}" height="13" rx="2" fill="#16624a"/><text x="${left + tw + 7}" y="${y + 11}" class="fig-value">${usd(d.target)} target</text>`) +
        `<rect x="${left}" y="${y + 18}" width="${mw}" height="13" rx="2" fill="#9c2b2b" opacity="0.85"/><text x="${left + mw + 7}" y="${y + 29}" class="fig-value">${usd(d.max)} max loss</text>`
      );
    })
    .join('\n        ');
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 1 ${DASH} what each ${esc(firm.short)} plan asks against what it allows</p>
        <p>Profit goal and maximum loss in dollars at the ${usd(size)} size. The longer the green bar relative to the red one beneath it, the less room the plan leaves for the losing weeks every evaluation contains.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart comparing profit goals with maximum loss for ${esc(firm.short)} plans at ${usd(size)}">
        <line x1="${left}" y1="${top - 8}" x2="${left}" y2="${H - 12}" stroke="#c9c2b6" stroke-width="1.4"/>
        ${rows}
      </svg>
      <figcaption class="figure-note">Dollars at the ${usd(size)} account. The same plan at a smaller size does not keep these proportions: the firm sets each size\'s limits itself, which is why the table above lists every size rather than a single percentage.</figcaption>
    </figure>`;
}

function sizeScaleDollar(firm) {
  const p = headline(firm);
  const d = dollarsFor(firm, p);
  const sizes = (p.sizes || firm.sizes).slice(0, 8);
  const series = [
    { label: 'Profit target', colour: '#16624a', list: d.target1 },
    { label: 'Daily loss', colour: '#a8621a', list: d.daily },
    { label: 'Maximum loss', colour: '#9c2b2b', list: d.max }
  ].filter((s2) => s2.list && s2.list.some((v) => v != null));
  const at = (s2, i) => {
    const j = d.sizes.indexOf(sizes[i]);
    return s2.list[j] == null ? null : s2.list[j];
  };
  const yMax = Math.max(1, ...sizes.map((z, i) => Math.max(...series.map((s2) => at(s2, i) || 0))));
  const X0 = 88;
  const X1 = 640;
  const Y0 = 268;
  const Y1 = 62;
  const xOf = (i) => (sizes.length === 1 ? Math.round((X0 + X1) / 2) : Math.round(X0 + (i * (X1 - X0)) / (sizes.length - 1)));
  const yOf = (v) => Math.round(Y0 - (v / yMax) * (Y0 - Y1));
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = yOf(yMax * f);
      return (
        `<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" stroke="#e4ddd1" stroke-width="1"/>` +
        `<text x="${X0 - 10}" y="${y + 4}" text-anchor="end" class="fig-label">${shortUsd(yMax * f)}</text>`
      );
    })
    .join('\n        ');
  const labelled = new Set();
  const paths = series
    .map((s2) => {
      const vals = sizes.map((z, i) => at(s2, i));
      const pts = vals.map((v, i) => (v == null ? null : xOf(i) + ',' + yOf(v))).filter(Boolean).join(' ');
      const dots = vals
        .map((v, i) => (v == null ? '' : `<circle cx="${xOf(i)}" cy="${yOf(v)}" r="3.2" fill="${s2.colour}"/>`))
        .join('');
      const lastIdx = vals.reduce((best, v, i) => (v == null ? best : i), -1);
      const lastValue = lastIdx === -1 ? null : vals[lastIdx];
      const label = lastValue == null || labelled.has(lastValue) ? '' : `<text x="${xOf(lastIdx) + 10}" y="${yOf(lastValue) + 4}" class="fig-label">${usd(lastValue)}</text>`;
      if (lastValue != null) labelled.add(lastValue);
      return `<polyline points="${pts}" fill="none" stroke="${s2.colour}" stroke-width="2.4" stroke-linejoin="round"/>` + dots + label;
    })
    .join('\n        ');
  const legend = series
    .map(
      (s2, i) =>
        `<circle cx="${92 + i * 190}" cy="34" r="5" fill="${s2.colour}"/><text x="${102 + i * 190}" y="38" class="fig-label">${esc(s2.label)}</text>`
    )
    .join('\n        ');
  const sizeLabels = sizes
    .map((z, i) => `<text x="${xOf(i)}" y="${Y0 + 22}" text-anchor="middle" class="fig-label">${shortUsd(z)}</text>`)
    .join('\n        ');
  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 3 ${DASH} ${esc(p.name)} limits at every published size</p>
        <p>The firm sets the dollars for each size; they are not one percentage multiplied out. Read the gap between the green and red lines at the size you would buy.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 300" role="img" aria-label="Line chart of ${esc(p.name)} profit goal, daily loss and maximum loss in dollars across published account sizes">
        ${legend}
        ${grid}
        ${paths}
        ${sizeLabels}
      </svg>
      <figcaption class="figure-note">Dollars exactly as the firm publishes them for ${esc(p.name)}. Room does not always grow in proportion to the account: on several futures ladders the largest size carries a smaller percentage of room than the smallest.</figcaption>
    </figure>`;
}

function firmPage(firm, firms) {
  const p = headline(firm);
  const size = firm.headlineSize;
  const c = firm.copy;
  const tg = `<a class="btn btn-tg" href="${TELEGRAM.url}" target="_blank" rel="noopener">${TG_ICON}<span>Order the ${esc(
    firm.name
  )} pass ${DASH} $220</span></a>`;

  const body = `
<section class="intro">
  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> / <a href="/#firms">Firms</a> / ${esc(firm.name)}</p>
    <p class="eyebrow">${esc(firm.display || firm.short)} prop firm evaluations${MIDDOT}${esc(firm.market)}${MIDDOT}${firm.sizes.map((s) => usd(s)).join(', ')}</p>
    <h1>${esc(firm.h1 || 'We pass your ' + firm.short + ' challenge')}</h1>
    <p class="lede">${esc(firm.lede)}</p>
    <div class="cta-row">${tg}<a class="btn btn-ghost" href="/#demo">How the free demo works</a></div>
    ${c.intro}
    <p class="micro">Flat $220 at any account size${MIDDOT}retries covered${MIDDOT}rules re-read on the day you order${MIDDOT}your account, your name, your payout.</p>
  </div>
</section>

<section class="section" id="programs">
  <div class="wrap">
    <h2>1. What ${esc(firm.name)} actually sells</h2>
    ${c.programs}
    ${programMatrix(firm)}
    ${programBarsSvg(firm)}
    ${c.more || ''}
    <p class="figure-note">Read from ${esc(firm.name)}'s own program and rule pages on 6 December 2026. ${firm.dollarMode ? 'Profit goals and loss limits are dollars, set by the firm for each account size.' : 'Targets and loss limits are percentages of the account balance.'}</p>
  </div>
</section>

<section class="section alt" id="dollars">
  <div class="wrap">
    <h2>2. ${firm.dollarMode ? `What ${esc(firm.short)}'s dollar limits mean at each size` : `What ${esc(firm.short)}'s percentages cost in dollars`}</h2>
    ${ladderSvg(firm)}
    ${c.dollars}
    ${dollarTable(firm)}
    ${sizeScaleSvg(firm)}
    <p class="figure-note">${firm.dollarMode ? 'Daily and maximum limits are independent: the daily line resets, the maximum does not. Every figure here is drawn at the ' + usd(firm.headlineSize) + ' size.' : 'The daily and maximum figures are independent: the daily line resets, the maximum does not.'}</p>
  </div>
</section>

<section class="section" id="lost">
  <div class="wrap">
    <h2>3. ${esc(firm.lostHeading || 'Where ' + firm.name + ' challenges are actually lost')}</h2>
    ${c.lost}
    ${lostCards(firm)}
  </div>
</section>

<section class="section alt" id="rules">
  <div class="wrap">
    <h2>4. The four ${esc(firm.short)} rules that get misread</h2>
    ${c.rules}
    ${floorSvg(firm)}
  </div>
</section>

<section class="section" id="paths">
  <div class="wrap">
    <h2>5. Two ${esc(firm.short)} paths through the same rulebook</h2>
    ${equitySvg(firm)}
    ${c.equity}
  </div>
</section>

<section class="section alt" id="process">
  <div class="wrap">
    <h2>6. Passing a ${esc(firm.short)} account, step by step</h2>
    ${c.process}
    ${processFlow(firm)}
  </div>
</section>

<section class="section" id="worked">
  <div class="wrap">
    <h2>7. What a ${esc(firm.short)} target costs, in CFDs and in futures</h2>
    ${c.worked}
    ${c.futures || ''}
  </div>
</section>

<section class="section alt" id="sizing">
  <div class="wrap">
    <h2>8. The sizing arithmetic on a ${esc(firm.short)} account</h2>
    ${c.sizing}
    ${riskTable(firm)}
    ${streakSvg(firm)}
    <p class="figure-note">Winners needed assumes a fixed ${
      firm.assumedRR || 1.5
    }R target per position and does not compound. Consecutive losses are a worst-case ordering, not a probability.${firm.dollarMode ? ` Percentages in this section are of the ${usd(firm.headlineSize)} starting balance; the dollars are in section 2.` : ''}</p>
  </div>
</section>

<section class="section" id="payout">
  <div class="wrap">
    <h2>9. ${esc(firm.short)} payouts, splits, and the change once funded</h2>
    ${c.payout}
  </div>
</section>

<section class="section alt" id="handover">
  <div class="wrap">
    <h2>10. What you get back from a ${esc(firm.short)} pass</h2>
    ${c.handover}
  </div>
</section>

<section class="section" id="fit">
  <div class="wrap">
    <h2>11. Which ${esc(firm.name)} program to buy</h2>
    ${c.fit}
    ${fitsCards(firm)}
  </div>
</section>

<section class="section alt" id="limits">
  <div class="wrap">
    <h2>12. What this page will not do</h2>
    ${c.limits}
  </div>
</section>

<section class="section" id="firm">
  <div class="wrap">
    <h2>13. The firm, the platform, the instruments</h2>
    ${c.history}
    ${c.instruments}
    <p class="figure-note">Official source: <a href="${esc(
      firm.site
    )}" rel="nofollow noopener" target="_blank">${esc(firm.site)}</a>. We link to it because the rulebook there governs, not this page.</p>
  </div>
</section>

<section class="section alt" id="why">
  <div class="wrap">
    <h2>14. Why we wrote this page</h2>
    ${c.why}
    <div class="cta-row">${tg}<a class="btn btn-ghost" href="/">The service, the price and the demo</a></div>
  </div>
</section>

<section class="section" id="faq">
  <div class="wrap">
    <h2>15. Questions we get about ${esc(firm.name)}</h2>
    ${faqBlock({ items: firm.faq })}
  </div>
</section>

${
    firmsIndex(firms, firm.slug)
      ? `<section class="section" id="others">
  <div class="wrap">
    <h2>Other firms we pass</h2>
    ${firmsIndex(firms, firm.slug)}
    <p class="figure-note">Each page carries that firm's own rules and arithmetic, and the price is the same on all of them. The <a href="/firms/">firm index</a> lists every page published so far.</p>
  </div>
</section>`
      : ''
  }

<section class="cta-band">
  <div class="wrap">
    <h2>Order the ${esc(firm.name)} pass ${DASH} flat $220, any account size</h2>
    <p class="lede">Message the Telegram handle with the program and size you are considering. We confirm the current rules before you buy anything.</p>
    <div class="cta-row">${tg}</div>
  </div>
</section>
`;

  return layout({
    title: firm.title,
    desc: firm.description,
    canonical: SITE.url + '/' + firm.slug + '/',
    body,
    linkBase: '/',
    schemaData: firmSchema(firm),
    navItems: [
      { href: '/firms/', label: 'All firms' },
      { href: '/guides/', label: 'Guides' },
      { href: '/#cost', label: 'Price' },
      { href: '/#steps', label: 'How it works' },
      { href: '/#proof', label: 'Evidence' },
      { href: '/#faq', label: 'FAQ' },
      { href: '/', label: 'Order ' + DASH + ' $220', cls: 'nav-order' }
    ]
  });
}

// The guides hub. One page, three cards, and the same layout as /firms/ so a guide
// does not look like a different site from the one it sits under.
function guidesHubPage() {
  const cards = GUIDES.map(
    (g, i) =>
      `<a class="firm-card" href="/guides/${esc(g.slug)}/">` +
      `<span class="firm-card-kicker">${esc(g.kicker)}</span>` +
      `<strong>${esc(g.title.split(':')[0])}</strong>` +
      `<span class="firm-card-copy">${esc(g.desc.split('. ')[0].replace(/\.$/, ''))}.</span>` +
      `<span class="firm-card-cta">Read guide ${i + 1}</span>` +
      `</a>`
  ).join('\n        ');

  const body = `
<section class="intro">
  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> / Guides</p>
    <p class="eyebrow">Three guides, no offer</p>
    <h1>Prop firm passing: the parts the price does not explain</h1>
    <p class="lede">These three pages answer the questions a buyer asks before an order and a trader asks before a second attempt: what a passing service does with an account, what a firm's rulebook says about someone else trading it, and what retrying actually costs in money and weeks. They are written to be useful if you never buy anything here.</p>
    <div class="cta-row"><a class="btn btn-ghost" href="/firms/">The 20 firm rule sets</a><a class="btn btn-ghost" href="/#cost">What a pass costs</a></div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2>The guides</h2>
    <div class="firm-cards">
        ${cards}
    </div>
    <p class="figure-note">All three are dated ${esc(GUIDES[0].updated)} and are revised when a rulebook they quote changes. Where a firm's own wording is used, it is quoted from that firm's document and the firm page carries the read date.</p>
  </div>
</section>

<section class="cta-band">
  <div class="wrap">
    <h2>The terms check comes before the fee</h2>
    <p class="lede">Send your firm and exact plan name. The clause on who may trade the account comes back quoted, before any payment is discussed.</p>
    <div class="cta-row"><a class="btn btn-tg" href="${TELEGRAM.url}" target="_blank" rel="noopener">${TG_ICON}<span>Message ${esc(TELEGRAM.handle)}</span></a></div>
  </div>
</section>
`;

  return layout({
    title: 'Prop Firm Passing Guides: How It Works, the Rules, the Arithmetic',
    desc:
      'Three guides to prop firm passing services: what you hand over and what the firm sees, what a rulebook says about third-party trading, and what retrying a challenge really costs.',
    canonical: GUIDES_URL,
    body,
    linkBase: '/',
    schemaData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': GUIDES_URL,
      url: GUIDES_URL,
      name: 'Prop firm passing guides',
      isPartOf: { '@type': 'WebSite', '@id': SITE.url + '/#website', url: SITE.url + '/', name: SITE.name },
      hasPart: GUIDES.map((g) => ({
        '@type': 'Article',
        headline: g.title,
        url: SITE.url + '/guides/' + g.slug + '/',
        dateModified: g.updated
      }))
    },
    navItems: [
      { href: '/guides/', label: 'Guides' },
      { href: '/firms/', label: 'Firms' },
      { href: '/#cost', label: 'Price' },
      { href: '/', label: 'Order ' + DASH + ' $220', cls: 'nav-order' }
    ]
  });
}

function guidePage(guide) {
  const source = path.join(ROOT, 'content', 'guides', guide.slug + '.html');
  const body = fs
    .readFileSync(source, 'utf8')
    .split('{{TELEGRAM_URL}}')
    .join(TELEGRAM.url)
    .split('{{TG_ICON}}')
    .join(TG_ICON);

  if (body.includes('{{')) throw new Error('Unreplaced token left in content/guides/' + guide.slug + '.html');

  const canonical = SITE.url + '/guides/' + guide.slug + '/';
  const orgRef = { '@type': 'Organization', '@id': SITE.url + '/#organization', name: SITE.name, url: SITE.url + '/' };

  return layout({
    title: guide.title,
    desc: guide.desc,
    canonical,
    body,
    linkBase: '/',
    schemaData: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          '@id': canonical + '#article',
          headline: guide.title,
          description: guide.desc,
          url: canonical,
          mainEntityOfPage: canonical,
          image: SITE.url + '/assets/guides/' + guide.slug + '/' + guide.hero,
          datePublished: guide.updated,
          dateModified: guide.updated,
          inLanguage: 'en',
          author: orgRef,
          publisher: orgRef,
          isPartOf: { '@type': 'WebSite', '@id': SITE.url + '/#website', url: SITE.url + '/', name: SITE.name }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
            { '@type': 'ListItem', position: 2, name: 'Guides', item: GUIDES_URL },
            { '@type': 'ListItem', position: 3, name: guide.title.split(':')[0], item: canonical }
          ]
        }
      ]
    },
    navItems: [
      { href: '/guides/', label: 'Guides' },
      { href: '/firms/', label: 'Firms' },
      { href: '/#cost', label: 'Price' },
      { href: '/', label: 'Order ' + DASH + ' $220', cls: 'nav-order' }
    ]
  });
}

// ---------------------------------------------------------------------- write

function write(file, content) {
  const dest = path.join(OUT, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content);
  return file;
}

const countWords = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean).length;

function build() {
  const { snapshot, file } = latestSnapshot();
  const faq = loadFaq();
  const { firms } = loadFirms();
  firms.forEach(normalizeFirm);

  const tokens = {
    '{{PRICES_CHECKED}}': esc(snapshot.passingServices.checked),
    '{{RULES_CHECKED}}': esc(snapshot.firms.forex.checked),
    '{{PRICE_TABLE}}': table(snapshot.passingServices),
    '{{FOREX_RULES}}': table(snapshot.firms.forex),
    '{{FUTURES_RULES}}': table(snapshot.firms.futures),
    '{{SNAPSHOT_LABEL}}': esc(snapshot.label),
    '{{FAQ_COUNT}}': String(faq.items.length),
    '{{FAQ}}': faqBlock(faq),
    '{{RULES_MATRIX}}': rulesMatrix(firms),
    '{{FIRM_GRID}}': firmsIndex(firms, null),
    '{{FIRM_COUNT}}': String(firms.length),
    '{{TELEGRAM_URL}}': TELEGRAM.url,
    '{{TG_ICON}}': TG_ICON
  };

  let body = fs.readFileSync(CONTENT, 'utf8');
  for (const [token, value] of Object.entries(tokens)) {
    if (!body.includes(token)) console.warn('Warning: token ' + token + ' not found in content/index.html');
    body = body.split(token).join(value);
  }

  const html = layout({
    title: SITE.title,
    desc: SITE.description,
    canonical: SITE.url + '/',
    body,
    schemaData: schema(snapshot, faq)
  });

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  const written = [];
  written.push(write('index.html', html));
  written.push(write('404.html', page404()));

  // One page per firm, from data/firms.json. The sitemap entry is written in the same
  // loop, so a firm cannot be published without also being submitted.
  written.push(write('firms/index.html', firmsHubPage(firms)));

  for (const firm of firms) {
    written.push(write(firm.slug + '/index.html', firmPage(firm, firms)));
  }

  // Editorial pages, in the same block as the pages they are linked from.
  written.push(write('guides/index.html', guidesHubPage()));
  for (const guide of GUIDES) {
    written.push(write('guides/' + guide.slug + '/index.html', guidePage(guide)));
  }

  // Netlify reads _redirects from the publish directory, and the build wipes that
  // directory, so the file is generated here rather than committed. A 301 is the
  // only redirect type that tells Google the old URL is permanently gone.
  written.push(
    write(
      '_redirects',
      '# Retired addresses, redirected to the single page with a real 301.\n' +
        REDIRECTS.map((from) => `/${from}  /  301`).join('\n') +
        '\n'
    )
  );

  fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'assets', 'style.css'), path.join(OUT, 'assets', 'style.css'));
  written.push('assets/style.css');

  // Guide photographs, one folder per guide. Copied rather than committed to docs/
  // for the same reason the pages are generated: docs/ is build output.
  const guideImages = path.join(ROOT, 'assets', 'guides');
  if (fs.existsSync(guideImages)) {
    fs.cpSync(guideImages, path.join(OUT, 'assets', 'guides'), { recursive: true });
    written.push('assets/guides/');
  }

  written.push(write('vps/index.html', vpsPage()));
  fs.copyFileSync(path.join(ROOT, 'assets', 'vps.css'), path.join(OUT, 'assets', 'vps.css'));
  written.push('assets/vps.css');

  written.push(
    write(
      SITE.googleSiteVerification + '.html',
      'google-site-verification: ' + SITE.googleSiteVerification + '.html\n'
    )
  );

  // IndexNow key file. The body is the key itself, nothing else.
  written.push(write(SITE.indexNowKey + '.txt', SITE.indexNowKey + '\n'));

  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
  // GitHub Pages still answers maxylinkss.github.io/propfirmpassing/ with a 200 copy
  // of every page on this site. That copy is a duplicate of the canonical homepage,
  // so the CNAME marker is emitted to make Pages 301 that host here instead. Netlify
  // ignores this file and DNS points at Netlify, so nothing is served from GitHub
  // either way; delete the marker only if Pages is turned off for the repo.
  written.push(write('CNAME', SITE.domain + '\n'));
  written.push('robots.txt');

  // Every indexable URL the build produces, from one list, so a new page cannot be
  // published without also being submitted.
  const sitemapEntries = [
    `  <url><loc>${SITE.url}/</loc><lastmod>${SITE.updated}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    `  <url><loc>${SITE.url}/firms/</loc><lastmod>${SITE.updated}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`,
    ...firms.map(
      (f) =>
        `  <url><loc>${SITE.url}/${f.slug}/</loc><lastmod>${
          f.updated || SITE.updated
        }</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url>`
    ),
    `  <url><loc>${GUIDES_URL}</loc><lastmod>${GUIDES[0].updated}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`,
    ...GUIDES.map(
      (g) =>
        `  <url><loc>${SITE.url}/guides/${g.slug}/</loc><lastmod>${g.updated}</lastmod><changefreq>yearly</changefreq><priority>0.7</priority></url>`
    )
  ].join(String.fromCharCode(10));

  fs.writeFileSync(
    path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</urlset>
`
  );
  written.push('sitemap.xml');

  const kb = (fs.statSync(path.join(OUT, 'index.html')).size / 1024).toFixed(1);
  const cssKb = (fs.statSync(path.join(OUT, 'assets', 'style.css')).size / 1024).toFixed(1);
  console.log(`Built ${written.length} files into docs/`);
  console.log(`Source snapshot: ${file} (prices read ${snapshot.passingServices.checked}, rules read ${snapshot.firms.forex.checked})`);
  console.log(`Page: ${countWords(html)} words, ${kb} KB html, ${cssKb} KB css, 0 image requests, 0 JS`);
  console.log(`FAQ entries: ${faq.items.length}`);
  console.log(
    `Guides: /guides/ + ${GUIDES.length} pages - ` +
      GUIDES.map((g) => `/${'guides'}/${g.slug}/ (${countWords(fs.readFileSync(path.join(OUT, 'guides', g.slug, 'index.html'), 'utf8'))} words)`).join(', ')
  );
  console.log(
    `VPS page: /vps/ — ${(fs.statSync(path.join(OUT, 'vps', 'index.html')).size / 1024).toFixed(1)} KB html, ` +
      `${VPS.plans.length} plans from $${VPS.plans[0].price}`
  );
  for (const firm of firms) {
    const page = fs.readFileSync(path.join(OUT, firm.slug, 'index.html'), 'utf8');
    console.log(
      `Firm page: /${firm.slug}/ — ${countWords(page)} words, ${(
        fs.statSync(path.join(OUT, firm.slug, 'index.html')).size / 1024
      ).toFixed(1)} KB`
    );
  }
  return { written, html };
}

build();
