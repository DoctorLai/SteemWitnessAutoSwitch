import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import { buildSite, findTranslationProblems, readLanguages } from '../scripts/build-site.js';
import { createTempDirectory } from './helpers/temp.mjs';

const SITE_URL = 'https://doctorlai.github.io/SteemWitnessAutoSwitch/';
const ANALYTICS = 'https://doctorlai.github.io/ga.js';
const ADSENSE =
  'pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5311181282559050';

const languages = readLanguages();
const codes = [...languages.keys()];

function build(options) {
  const outDir = createTempDirectory();
  const result = buildSite({ outDir, ...options });
  return { ...result, read: (file) => readFileSync(path.join(outDir, file), 'utf8') };
}

const pageOf = (code) => (code === 'en' ? 'index.html' : `${code}/index.html`);
const urlOf = (code) => (code === 'en' ? SITE_URL : `${SITE_URL}${code}/`);

describe('the site', () => {
  let site;

  beforeAll(() => {
    site = build();
  });

  test('has at least 25 languages, including Simplified and Traditional Chinese', () => {
    expect(codes.length).toBeGreaterThanOrEqual(25);
    expect(codes).toEqual(expect.arrayContaining(['en', 'zh-CN', 'zh-TW']));
  });

  test.each(codes)('has the text and metadata of "%s" in the HTML', (code) => {
    const html = site.read(pageOf(code));
    const messages = languages.get(code);
    expect(html).toContain(`<html lang="${code}" dir="${messages['language.dir']}">`);
    expect(html).toContain(`<title>${messages['meta.title']}</title>`);
    expect(html).toContain(`<link rel="canonical" href="${urlOf(code)}" />`);
    expect(html).toMatch(/<meta name="description" content="[^"]{20,}" \/>/);
    expect(html).toMatch(/<meta name="keywords" content="[^"]{20,}" \/>/);
    expect(html).toContain(`<h2>${messages['start.title']}</h2>`);
    expect(html.match(/hreflang="[^"]+" href="https:/g)).toHaveLength(codes.length + 1);
    expect(html).not.toMatch(/\{\{|undefined/);
  });

  test('lists every page in the sitemap', () => {
    const urls = [...site.read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
    expect(urls).toEqual(codes.map(urlOf));
  });

  test.each(codes)('protects the Docker configuration in "%s"', (code) => {
    expect(site.read(pageOf(code))).toContain(
      'cp config.example.json config.json\nchmod 600 config.json\nnano config.json\nsudo chown 1000 config.json',
    );
  });

  test('links to existing files only', () => {
    for (const code of codes) {
      const directory = path.dirname(path.join(site.outDir, pageOf(code)));
      for (const [, link] of site.read(pageOf(code)).matchAll(/(?:href|src)="(\.[^"]*)"/g)) {
        const target = link.endsWith('/') ? `${link}index.html` : link;
        expect(() => readFileSync(path.join(directory, target))).not.toThrow();
      }
    }
  });

  test('shows the date and hash of the last commit', () => {
    expect(site.version).toMatch(/^\d{4}-\d{2}-\d{2} \(\w+\)$/);
    expect(site.read('index.html')).toContain(site.version);
  });

  test('loads Google Analytics and AdSense, and tells visitors how to opt out', () => {
    const html = site.read('index.html');
    expect(html).toContain(`<script async src="${ANALYTICS}"></script>`);
    expect(html).toContain(ADSENSE);
    expect(html).toContain('PRIVACY.md');
    expect(html).toContain('https://tools.google.com/dlpage/gaoptout');
    expect(html).toContain('https://adssettings.google.com/');
  });
});

describe('site.config.json', () => {
  test('can turn off ads and analytics together with their notices', () => {
    const client = 'ca-pub-5311181282559050';
    const html = build({
      siteConfig: { analytics: { enabled: false }, adsense: { enabled: false, client } },
    }).read('index.html');
    expect(html).not.toMatch(/ga\.js|adsbygoogle|gaoptout|adssettings/);
    expect(html).toContain('PRIVACY.md');
  });

  test.each([
    ['adsense', { enabled: true, client: 'pub-123' }],
    ['analytics', { enabled: true, src: '"></script>' }],
  ])('is rejected when "%s" is not valid', (name, settings) => {
    expect(() => build({ siteConfig: { [name]: settings } })).toThrow(`"${name}" settings`);
  });
});

test('translation problems are found', () => {
  const problems = findTranslationProblems(
    new Map([
      ['en', { a: 'Edit `config.json`', b: 'Text' }],
      ['xx', { a: 'Edit `file.json`', c: 'More' }],
    ]),
  );
  expect(problems).toEqual([
    'xx: "a" must contain the same `code` as the English text',
    'xx: "b" is missing',
    'xx: unknown key "c"',
  ]);
});
