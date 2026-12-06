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
  title: 'Prop Firm Passing Service: Flat $220, Any Firm, Any Size',
  description:
    'Prop firm passing service: your evaluation traded to target for a flat $220 at any account size. Free 7-day demo test, retries covered, firm rules checked first.',
  lastReviewed: '2026-12-05',
  // Date the document itself last changed, which is not the date the figures were
  // read: a structural edit should refresh the sitemap entry without claiming the
  // prices were re-checked. Used only for sitemap lastmod.
  updated: '2026-12-06',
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
        description: 'Managed prop firm evaluation passing service.'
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
          { href: linkBase + '#demo', label: 'Demo test' },
          { href: linkBase + '#cost', label: 'Prices' },
          { href: linkBase + '#firms', label: 'Firm terms' },
          { href: linkBase + '#rules', label: 'Rules' },
          { href: linkBase + '#verify', label: 'Checks' },
          { href: linkBase + '#proof', label: 'Evidence' },
          { href: linkBase + '#faq', label: 'FAQ' }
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

function programMatrix(firm) {
  const rows = firm.programs.map((p) => ({
    cells: [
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
      'Phase 1 target',
      'Phase 2 target',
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
    for (const size of p.sizes || firm.sizes) {
      rows.push({
        cells: [
          p.name + MIDDOT + usd(size),
          p.target1 == null ? DASH : usd(pctDollars(size, p.target1)),
          p.daily == null ? 'None' : usd(pctDollars(size, p.daily)),
          usd(pctDollars(size, p.max))
        ]
      });
    }
  }
  return table({
    columns: [
      firm.short + ' program and account size',
      'Target in dollars',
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
  const S = 17;
  const baseY = 175;
  const yOf = (pct) => Math.round(baseY - pct * S);

  const lines = [];
  if (p.target1 != null) {
    lines.push({
      y: yOf(p.target1),
      colour: '#16624a',
      label: 'Profit target ' + p.target1 + '%',
      value: usd(pctDollars(size, p.target1)),
      dash: ''
    });
  }
  lines.push({ y: baseY, colour: '#24352e', label: 'Starting balance', value: usd(size), dash: '' });
  if (p.daily != null) {
    lines.push({
      y: yOf(-p.daily),
      colour: '#a8621a',
      label: 'Daily loss line ' + p.daily + '%',
      value: usd(pctDollars(size, p.daily)),
      dash: ' stroke-dasharray="8 5"'
    });
  }
  lines.push({
    y: yOf(-p.max),
    colour: '#9c2b2b',
    label: 'Maximum loss ' + p.max + '%',
    value: usd(pctDollars(size, p.max)),
    dash: ''
  });

  const bandBottom = p.daily != null ? yOf(-p.daily) : yOf(-p.max);

  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 1 ${DASH} ${esc(p.name)} at ${usd(size)}</p>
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
  const daily = p.daily == null ? p.max : p.daily;

  const pass = [0, 0.4, -0.2, 0.5, 1.1, 0.6, 1.9, 2.4, 1.8, 3.1, 3.8, 4.6, 5.2, target];
  const breach = [0, -0.5, -1.7, -1.1, -2.8, -(daily + 0.4)];

  const S = 15;
  const baseY = 215;
  const xOf = (i) => 70 + i * 40;
  const yOf = (v) => Math.round(baseY - v * S);
  const toPoints = (series) => series.map((v, i) => xOf(i) + ',' + yOf(v)).join(' ');

  return `<figure class="figure">
      <div class="figure-head">
        <p class="figure-kicker">Figure 2 ${DASH} one target, two habits</p>
        <p>Illustration, not a track record. The upper path risks small and accepts losing days; the lower one oversizes the first three decisions and never reaches the fourth.</p>
      </div>
      <svg class="fig-svg" viewBox="0 0 700 300" role="img" aria-label="Two illustrative ${esc(firm.short)} equity paths: one reaching the profit target, one breaching the daily loss line">
        <line x1="60" y1="${yOf(0)}" x2="640" y2="${yOf(0)}" stroke="#c9c2b6" stroke-width="1.5"/>
        <line x1="60" y1="${yOf(target)}" x2="640" y2="${yOf(
    target
  )}" stroke="#16624a" stroke-width="1.5" stroke-dasharray="6 5"/>
        <line x1="60" y1="${yOf(-daily)}" x2="640" y2="${yOf(
    -daily
  )}" stroke="#a8621a" stroke-width="1.5" stroke-dasharray="6 5"/>
        <text x="70" y="${yOf(target) - 8}" class="fig-label">target ${target}%</text>
        <text x="70" y="${yOf(0) - 8}" class="fig-label">start</text>
        <text x="70" y="${yOf(-daily) + 18}" class="fig-label">daily line ${daily}%</text>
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
    <h1>We pass your ${esc(firm.short)} challenge</h1>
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
    ${c.more || ''}
    <p class="figure-note">Read from ${esc(firm.name)}'s own program and rule pages on 6 December 2026. Targets and loss limits are percentages of the account balance.</p>
  </div>
</section>

<section class="section alt" id="dollars">
  <div class="wrap">
    <h2>2. What ${esc(firm.short)}'s percentages cost in dollars</h2>
    ${ladderSvg(firm)}
    ${c.dollars}
    ${dollarTable(firm)}
    <p class="figure-note">The daily and maximum figures are independent: the daily line resets, the maximum does not.</p>
  </div>
</section>

<section class="section" id="lost">
  <div class="wrap">
    <h2>3. Where ${esc(firm.name)} challenges are actually lost</h2>
    ${c.lost}
    ${lostCards(firm)}
  </div>
</section>

<section class="section alt" id="rules">
  <div class="wrap">
    <h2>4. The four ${esc(firm.short)} rules that get misread</h2>
    ${c.rules}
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
    <p class="figure-note">Winners needed assumes a fixed ${
      firm.assumedRR || 1.5
    }R target per position and does not compound. Consecutive losses are a worst-case ordering, not a probability.</p>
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
      { href: '/#cost', label: 'Price' },
      { href: '/#steps', label: 'How it works' },
      { href: '/#proof', label: 'Evidence' },
      { href: '/#faq', label: 'FAQ' },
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

  const tokens = {
    '{{PRICES_CHECKED}}': esc(snapshot.passingServices.checked),
    '{{RULES_CHECKED}}': esc(snapshot.firms.forex.checked),
    '{{PRICE_TABLE}}': table(snapshot.passingServices),
    '{{FOREX_RULES}}': table(snapshot.firms.forex),
    '{{FUTURES_RULES}}': table(snapshot.firms.futures),
    '{{SNAPSHOT_LABEL}}': esc(snapshot.label),
    '{{FAQ_COUNT}}': String(faq.items.length),
    '{{FAQ}}': faqBlock(faq),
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
