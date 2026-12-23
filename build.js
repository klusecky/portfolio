#!/usr/bin/env node
'use strict';

/*
 * Generates the two static language versions from src/template.html:
 *   English -> /index.html   (primary, gets the root URL)
 *   Polish  -> /pl/index.html
 *
 * Translations live in the template as data-pl / data-en attributes. Baking them
 * into static HTML is what makes both languages indexable - a JS-only language
 * switch leaves the second language invisible to search engines.
 *
 * Run: node build.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE = 'https://www.chruslicki.com';

const URLS = { en: `${SITE}/`, pl: `${SITE}/pl/` };
const PORTRAIT = `${SITE}/images/portrait2.jpg`;
const OG_IMAGE = { en: `${SITE}/images/og-en.jpg`, pl: `${SITE}/images/og-pl.jpg` }; // 1200x630
const FILMS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'films.json'), 'utf8'));
const CHANNELS = {
  'Podróże Busem Przez Świat': 'https://www.youtube.com/@BusemPrzezSwiat'
};
const CONTACT_EMAIL = { en: 'hello@chruslicki.com', pl: 'kontakt@chruslicki.com' };

// Only Krzysztof's own profiles. Client channels belong in CHANNELS, never here.
const SAME_AS = [
  'https://www.youtube.com/@chruslicki',
  'https://www.instagram.com/krzysiekchruslicki'
];

const ADDRESS = {
  '@type': 'PostalAddress',
  addressLocality: 'Barnstaple',
  addressRegion: 'Devon',
  addressCountry: 'GB'
};

const LANGS = {
  en: {
    outPath: ['index.html'],
    htmlLang: 'en-GB',
    ogLocale: 'en_GB',
    ogLocaleAlt: 'pl_PL',
    title: 'Freelance YouTube Video Editor, UK | Krzysztof Chruślicki',
    description:
      'Freelance video editor for YouTube and Instagram. Long-form travel, lifestyle and tutorial films with colour and sound in DaVinci Resolve. UK-based, remote.',
    ogTitle: 'Krzysztof Chruślicki - Freelance YouTube Video Editor, UK',
    ogDescription:
      'Long-form video editing for YouTube and Instagram - story-first cuts, colour grading and sound in DaVinci Resolve. UK-based, working remotely.',
    imageAlt: 'Krzysztof Chruślicki, video editor',
    siteName: 'Krzysztof Chruślicki - Video Editor',
    filmsName: 'Films edited by Krzysztof Chruślicki',
    toggleHref: '/pl/',
    toggleLang: 'pl',
    toggleLabel: 'PL',
    toggleAria: 'Zobacz polską wersję strony',
    jobTitle: 'Freelance Video Editor',
    personDescription:
      'Video editor specialising in long-form YouTube and Instagram content - editing, sound and colour grading in DaVinci Resolve. Based in Barnstaple, UK, working remotely with creators worldwide.',
    serviceName: 'Krzysztof Chruślicki - Video Editing',
    offers: [
      { name: 'Long-form video editing', description: 'YouTube videos, 15-40 min - editing, colour grading, sound and titles.' },
      { name: 'Short-form video editing', description: 'Reels and Shorts, 15-90 sec - single edits, monthly packages or repurposing from long-form.' }
    ],
    form: {
      sending: 'Sending...',
      success: "Thank you! I'll get back to you as soon as possible.",
      error: 'Something went wrong - please email me directly at hello@chruslicki.com.'
    }
  },
  pl: {
    outPath: ['pl', 'index.html'],
    htmlLang: 'pl',
    ogLocale: 'pl_PL',
    ogLocaleAlt: 'en_GB',
    title: 'Montażysta filmów na YouTube | Krzysztof Chruślicki',
    description:
      'Montaż filmów na YouTube i Instagram: podróże, lifestyle i tutoriale, z color gradingiem i dźwiękiem w DaVinci Resolve. Pracuję zdalnie z twórcami z Polski.',
    ogTitle: 'Krzysztof Chruślicki - Montażysta wideo',
    ogDescription:
      'Montaż wideo dla YouTube i Instagrama - długie formy, color grading i dźwięk w DaVinci Resolve. Pracuję zdalnie.',
    imageAlt: 'Krzysztof Chruślicki, montażysta wideo',
    siteName: 'Krzysztof Chruślicki - Montażysta wideo',
    filmsName: 'Filmy zmontowane przez Krzysztofa Chruślickiego',
    toggleHref: '/',
    toggleLang: 'en',
    toggleLabel: 'EN',
    toggleAria: 'View the English version of this site',
    jobTitle: 'Montażysta wideo',
    personDescription:
      'Montażysta wideo specjalizujący się w długich formach na YouTube i Instagram - cięcie, dźwięk i color grading w DaVinci Resolve. Pracuję zdalnie.',
    serviceName: 'Krzysztof Chruślicki - Montaż wideo',
    offers: [
      { name: 'Montaż długich form', description: 'Filmy na YouTube, 15-40 min - montaż, color grading, dźwięk i tytuły.' },
      { name: 'Montaż krótkich form', description: 'Reels i Shorts, 15-90 sek - pojedyncze edity, pakiety miesięczne lub repurposing z długiej formy.' }
    ],
    form: {
      sending: 'Wysyłanie...',
      success: 'Dziękuję! Odezwę się najszybciej jak mogę.',
      error: 'Coś poszło nie tak - napisz proszę bezpośrednio na kontakt@chruslicki.com.'
    }
  }
};

/* ---------- helpers ---------- */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const unescapeHtml = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

function countAttr(html, attr) {
  const m = html.match(new RegExp(`\\s${attr}="`, 'g'));
  return m ? m.length : 0;
}

// Replaces the text content of every element carrying `data-<lang>`.
function bakeText(html, lang) {
  const attr = `data-${lang}`;
  const re = new RegExp(`(<([a-z0-9]+)\\b[^>]*?\\s${attr}="([^"]*)"[^>]*>)([^<]*)(<\\/\\2>)`, 'g');
  let count = 0;
  const out = html.replace(re, (_m, open, _tag, value, _old, close) => {
    count++;
    return open + value + close;
  });
  return { html: out, count };
}

// Same, but the translation contains markup (e.g. <br>, <span>), so it is unescaped.
function bakeHtml(html, lang) {
  const attr = `data-${lang}-html`;
  const re = new RegExp(`(<([a-z0-9]+)\\b[^>]*?\\s${attr}="([^"]*)"[^>]*>)([\\s\\S]*?)(<\\/\\2>)`, 'g');
  let count = 0;
  const out = html.replace(re, (_m, open, _tag, value, _old, close) => {
    count++;
    return open + unescapeHtml(value) + close;
  });
  return { html: out, count };
}

// Copies data-<lang>-<suffix> onto the real attribute (placeholder / alt / aria-label).
function bakeAttr(html, lang, suffix, target) {
  const attr = `data-${lang}-${suffix}`;
  const re = new RegExp(`<[a-z0-9]+\\b[^>]*?\\s${attr}="([^"]*)"[^>]*>`, 'g');
  let count = 0;
  const out = html.replace(re, (tag, value) => {
    count++;
    const existing = new RegExp(`\\s${target}="[^"]*"`);
    if (existing.test(tag)) return tag.replace(existing, ` ${target}="${value}"`);
    return tag.replace(/\s*>$/, ` ${target}="${value}">`);
  });
  return { html: out, count };
}

function assertCount(label, got, expected) {
  if (got !== expected) {
    throw new Error(`Translation mismatch for ${label}: replaced ${got}, expected ${expected}`);
  }
}

/* ---------- films (src/films.json) ---------- */

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
const MIN_VIEWS = 20000; // smaller numbers would only distract from the work
const SIZES = {
  lead: '(max-width: 980px) 92vw, 700px',
  row: '(max-width: 720px) 84vw, (max-width: 980px) 45vw, 280px',
  more: '(max-width: 720px) 84vw, 380px'
};

function filmCard(f, lang) {
  const t = f[lang];
  const img = `images/films/${f.id}`;
  const wide = f.id === 'SdUdk4R4wNQ' ? 640 : 960; // YouTube has no larger thumbnail for this one
  const large = f.place === 'lead' ? `, ${img}-1280.webp 1280w` : '';
  const views = f.views >= MIN_VIEWS ? `<span class="chip chip-views">${EYE}${Math.floor(f.views / 1000)}K</span>` : '';
  const text = `<h3 class="work-title">${esc(t.title)}</h3><span class="work-desc">${esc(t.desc)}</span><span class="work-chan">${esc(f.channel)}</span>`;
  return `<a data-reveal class="work-card${f.place === 'lead' ? ' is-lead' : ''}" href="https://www.youtube.com/watch?v=${f.id}" target="_blank" rel="noopener" data-yt="${f.id}" data-dur="${f.dur}">
          <span class="work-thumb"><img src="${img}-480.webp" srcset="${img}-480.webp 480w, ${img}-960.webp ${wide}w${large}" sizes="${SIZES[f.place]}" width="480" height="270" alt="" loading="lazy" decoding="async">${views}<span class="chip chip-dur">${f.dur}</span></span>
          ${f.place === 'lead' ? `<div>${text}</div>` : text}
        </a>`;
}

function renderFilms(html, lang) {
  return html.replace(/<!-- films:(\w+) -->/g, (_m, place) => {
    const list = FILMS.filter((f) => f.place === place);
    if (!list.length) throw new Error(`No films for "${place}"`);
    return list.map((f) => filmCard(f, lang)).join('\n        ');
  });
}

/* ---------- head + structured data ---------- */

// The channel published the film; Krzysztof is credited as its editor.
function filmData(f, lang) {
  const channel = { '@type': 'Organization', name: f.channel };
  if (CHANNELS[f.channel]) channel.url = CHANNELS[f.channel];
  const [min, sec] = f.dur.split(':').map(Number);
  const data = {
    '@type': 'VideoObject',
    name: f[lang].title,
    description: f[lang].desc,
    thumbnailUrl: `${SITE}/images/films/${f.id}-960.webp`,
    uploadDate: f.date,
    duration: `PT${min}M${sec}S`,
    url: `https://www.youtube.com/watch?v=${f.id}`,
    embedUrl: `https://www.youtube.com/embed/${f.id}`,
    inLanguage: 'pl',
    publisher: channel,
    editor: { '@id': `${SITE}/#person` }
  };
  if (f.original !== f[lang].title) data.alternateName = f.original;
  return data;
}

function buildStructuredData(lang) {
  const cfg = LANGS[lang];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${SITE}/#person`,
        name: 'Krzysztof Chruślicki',
        url: URLS.en,
        image: PORTRAIT,
        jobTitle: cfg.jobTitle,
        description: cfg.personDescription,
        email: `mailto:${CONTACT_EMAIL[lang]}`,
        address: ADDRESS,
        knowsLanguage: ['en', 'pl'],
        knowsAbout: ['Video editing', 'Long-form YouTube videos', 'Travel films', 'Colour grading', 'Sound design', 'DaVinci Resolve', 'Fusion', 'Fairlight', 'Blender'],
        sameAs: SAME_AS
      },
      {
        '@type': 'ProfessionalService',
        '@id': `${SITE}/#service`,
        name: cfg.serviceName,
        url: URLS.en,
        image: PORTRAIT,
        description: cfg.personDescription,
        founder: { '@id': `${SITE}/#person` },
        serviceType: lang === 'en' ? 'Video editing' : 'Montaż wideo',
        address: ADDRESS,
        email: `mailto:${CONTACT_EMAIL[lang]}`,
        availableLanguage: ['English', 'Polish'],
        areaServed: [
          { '@type': 'Country', name: 'United Kingdom' },
          { '@type': 'Country', name: 'Poland' },
          { '@type': 'Place', name: 'Worldwide' }
        ],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: cfg.serviceName,
          itemListElement: [
            ...cfg.offers.map((o) => ({
              '@type': 'Offer',
              itemOffered: { '@type': 'Service', name: o.name, description: o.description }
            }))
          ]
        },
        sameAs: SAME_AS
      },
      {
        '@type': 'WebSite',
        '@id': `${URLS[lang]}#website`,
        url: URLS[lang],
        name: cfg.siteName,
        inLanguage: cfg.htmlLang,
        publisher: { '@id': `${SITE}/#person` }
      },
      {
        '@type': 'WebPage',
        '@id': `${URLS[lang]}#webpage`,
        url: URLS[lang],
        name: cfg.title,
        description: cfg.description,
        inLanguage: cfg.htmlLang,
        isPartOf: { '@id': `${URLS[lang]}#website` },
        about: { '@id': `${SITE}/#person` },
        mainEntity: { '@id': `${URLS[lang]}#films` }
      },
      {
        '@type': 'ItemList',
        '@id': `${URLS[lang]}#films`,
        name: cfg.filmsName,
        numberOfItems: FILMS.length,
        itemListElement: FILMS.map((f, i) => ({ '@type': 'ListItem', position: i + 1, item: filmData(f, lang) }))
      }
    ]
  };
}

function buildHead(lang, target) {
  const cfg = LANGS[lang];
  const ld = JSON.stringify(buildStructuredData(lang), null, 2);

  return `<title>${esc(cfg.title)}</title>
<meta name="description" content="${esc(cfg.description)}">
${target.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="canonical" href="${URLS[lang]}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">

<link rel="alternate" hreflang="en" href="${URLS.en}">
<link rel="alternate" hreflang="pl" href="${URLS.pl}">
<link rel="alternate" hreflang="x-default" href="${URLS.en}">

<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:url" content="${URLS[lang]}">
<meta property="og:title" content="${esc(cfg.ogTitle)}">
<meta property="og:description" content="${esc(cfg.ogDescription)}">
<meta property="og:image" content="${OG_IMAGE[lang]}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(cfg.imageAlt)}">
<meta property="og:locale" content="${cfg.ogLocale}">
<meta property="og:locale:alternate" content="${cfg.ogLocaleAlt}">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(cfg.ogTitle)}">
<meta name="twitter:description" content="${esc(cfg.ogDescription)}">
<meta name="twitter:image" content="${OG_IMAGE[lang]}">
<meta name="twitter:image:alt" content="${esc(cfg.imageAlt)}">

<script type="application/ld+json">
${ld}
</script>`;
}

/* ---------- build ---------- */

function build(lang, target) {
  const cfg = LANGS[lang];
  const template = fs.readFileSync(path.join(ROOT, target.template), 'utf8');
  let html = template;

  // Expected counts come from the template so a missing translation fails the build.
  const expected = {
    text: countAttr(template, `data-${lang}`),
    html: countAttr(template, `data-${lang}-html`),
    placeholder: countAttr(template, `data-${lang}-placeholder`),
    alt: countAttr(template, `data-${lang}-alt`),
    aria: countAttr(template, `data-${lang}-aria`)
  };

  // Blocks wrapped in <!-- en-only --> / <!-- pl-only --> ship only with that language.
  html = html.replace(/<!-- (en|pl)-only -->\r?\n?([\s\S]*?)<!-- \/\1-only -->\r?\n?/g, (_m, blockLang, content) =>
    blockLang === lang ? content : ''
  );

  let r;
  r = bakeHtml(html, lang);
  html = r.html;
  assertCount('*-html', r.count, expected.html);

  r = bakeAttr(html, lang, 'placeholder', 'placeholder');
  html = r.html;
  assertCount('*-placeholder', r.count, expected.placeholder);

  r = bakeAttr(html, lang, 'alt', 'alt');
  html = r.html;
  assertCount('*-alt', r.count, expected.alt);

  r = bakeAttr(html, lang, 'aria', 'aria-label');
  html = r.html;
  assertCount('*-aria', r.count, expected.aria);

  r = bakeText(html, lang);
  html = r.html;
  assertCount('text', r.count, expected.text);

  // Drop the translation attributes - both languages now live at their own URL.
  html = html.replace(/\s+data-(pl|en)(-[a-z]+)?="[^"]*"/g, '');

  html = renderFilms(html, lang);

  // Document language
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${cfg.htmlLang}">`);

  // Head: everything from <title> through the JSON-LD block is regenerated.
  const headStart = html.indexOf('<title>');
  const ldStart = html.indexOf('application/ld+json');
  const headEnd = html.indexOf('</script>', ldStart) + '</script>'.length;
  if (headStart === -1 || ldStart === -1) throw new Error('Could not locate the head block to replace');
  html = html.slice(0, headStart) + buildHead(lang, target) + html.slice(headEnd);

  // The language switch becomes a real link between the two URLs.
  html = html.replace(
    /<button class="lang-toggle" id="lang-toggle"[^>]*>[^<]*<\/button>/,
    `<a class="lang-toggle" id="lang-toggle" href="${target.base}${cfg.toggleHref}" hreflang="${cfg.toggleLang}" aria-label="${esc(cfg.toggleAria)}">${cfg.toggleLabel}</a>`
  );

  // Strip the runtime i18n switcher and bake the form messages for this language.
  const i18nStart = html.indexOf('/* ---------- i18n ---------- */');
  const i18nEndMarker = 'applyLang(currentLang);';
  const i18nEnd = html.indexOf(i18nEndMarker) + i18nEndMarker.length;
  if (i18nStart === -1 || i18nEnd < i18nStart) throw new Error('Could not locate the i18n block to replace');
  const bakedStrings = `/* ---------- i18n (baked at build time) ---------- */
  const i18nStrings = ${JSON.stringify(cfg.form)};`;
  html = html.slice(0, i18nStart) + bakedStrings + html.slice(i18nEnd);
  html = html.replace('i18nStrings[currentLang]', 'i18nStrings');

  // Absolute asset paths so /pl/ resolves them correctly too.
  html = html.replace(/(src|href)="(images\/|favicon\.svg)/g, '$1="/$2');
  html = html.replace(/srcset="[^"]*"/g, (m) => m.replace(/(["\s])images\//g, '$1/images/'));

  if (/data-(pl|en)[-"=]/.test(html)) throw new Error('Leftover translation attributes in output');
  if (/currentLang/.test(html)) throw new Error('Leftover currentLang reference in output');
  if (/<!-- \/?(en|pl)-only -->/.test(html)) throw new Error('Unbalanced language-only block in template');

  const outParts = [...target.outDir, ...cfg.outPath];
  const outFile = path.join(ROOT, ...outParts);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');

  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`  ${outParts.join('/').padEnd(16)} ${cfg.htmlLang.padEnd(5)}  ${kb} KB  (${expected.text + expected.html} strings)`);
}

function buildSitemap() {
  const entry = (lang) => `  <url>
    <loc>${URLS[lang]}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${URLS.en}"/>
    <xhtml:link rel="alternate" hreflang="pl" href="${URLS.pl}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${URLS.en}"/>
    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>
  </url>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entry('en')}
${entry('pl')}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
  console.log('  sitemap.xml');
}

// A plain-text summary for AI assistants that look for one. Google ignores it.
function buildLlms() {
  const c = LANGS.en;
  const film = (f) => `- [${f.en.title}](https://www.youtube.com/watch?v=${f.id}): ${f.en.desc} ${f.dur} min, published by ${f.channel}, in Polish.`;
  const txt = `# Krzysztof Chruślicki - freelance video editor

> ${c.personDescription}

- Services: ${c.offers.map((o) => `${o.name.toLowerCase()} (${o.description.replace(/\.$/, '')})`).join('; ')}.
- Pricing: quoted per project, agreed together with the deadline before work starts. Three rounds of revisions included.
- Languages: English and Polish.
- Contact: ${CONTACT_EMAIL.en}, or the form at ${URLS.en}#contact

## Pages

- [English](${URLS.en})
- [Polski](${URLS.pl})

## Films he edited for client channels

${FILMS.map(film).join('\n')}

## Client testimonial

"A great artist, punctual, creative, with his own ideas and an open mind to new skills. The best editor we have worked with in the last 15 years." - Podróże Busem Przez Świat, a YouTube travel channel and client.
`;
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), txt, 'utf8');
  console.log('  llms.txt');
}

const TARGETS = [
  { template: 'src/template.html', base: '', outDir: [], noindex: false }
];

console.log('Building chruslicki.com');
for (const target of TARGETS) {
  if (!fs.existsSync(path.join(ROOT, target.template))) continue;
  build('en', target);
  build('pl', target);
}
buildSitemap();
buildLlms();
console.log('Done.');
