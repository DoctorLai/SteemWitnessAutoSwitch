#!/usr/bin/env node
'use strict';

// Builds the documentation site in dist/. Each file in site/lang/ becomes a static page, so search
// engines and readers without JavaScript get the translated text.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { homepage, license, repository } = require('../package.json');

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const DEFAULT_LANGUAGE = 'en';

// Google services that site.config.json turns on or off, together with their notice in the footer.
const SERVICES = [
  {
    name: 'analytics',
    isValid: ({ src }) => /^https:\/\/[\w./-]+\.js$/.test(src),
    tag: ({ src }) => `<script async src="${src}"></script>`,
    notice: 'privacy.analytics',
    optOut: 'https://tools.google.com/dlpage/gaoptout',
  },
  {
    name: 'adsense',
    isValid: ({ client }) => /^ca-pub-\d{16}$/.test(client),
    tag: ({ client }) =>
      `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`,
    notice: 'privacy.ads',
    optOut: 'https://adssettings.google.com/',
  },
];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${path.relative(ROOT, file)}: ${error.message}`, { cause: error });
  }
}

/** Returns the messages of each language by language code, starting with English. */
function readLanguages(directory = path.join(SITE, 'lang')) {
  const codes = fs.readdirSync(directory).map((file) => path.basename(file, '.json'));
  codes.sort((a, b) => (b === DEFAULT_LANGUAGE) - (a === DEFAULT_LANGUAGE) || a.localeCompare(b));
  return new Map(codes.map((code) => [code, readJson(path.join(directory, `${code}.json`))]));
}

const codeSpans = (text) => (text.match(/`[^`]*`/g) ?? []).sort().join();

/** Every language must have the same keys as English, and must not translate `code`. */
function findTranslationProblems(languages) {
  const english = languages.get(DEFAULT_LANGUAGE);
  const problems = [];
  for (const [code, messages] of languages) {
    for (const key of new Set([...Object.keys(english), ...Object.keys(messages)])) {
      if (!(key in english)) {
        problems.push(`${code}: unknown key "${key}"`);
      } else if (typeof messages[key] !== 'string' || messages[key].trim() === '') {
        problems.push(`${code}: "${key}" is missing`);
      } else if (codeSpans(messages[key]) !== codeSpans(english[key])) {
        problems.push(`${code}: "${key}" must contain the same \`code\` as the English text`);
      }
    }
  }
  return problems;
}

function getEnabledServices(siteConfig) {
  return SERVICES.filter(({ name, isValid }) => {
    const settings = siteConfig[name];
    if (settings?.enabled && !isValid(settings)) {
      throw new Error(`site.config.json: the "${name}" settings are not valid`);
    }
    return settings?.enabled;
  }).map((service) => ({ ...service, tag: service.tag(siteConfig[service.name]) }));
}

/** Returns the date and hash of the last commit, such as "2026-12-22 (1b2904c)". */
function getVersion() {
  try {
    const options = { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
    const [date, hash] = execFileSync('git', ['log', '-1', '--format=%cs %h'], options).split(/\s/);
    return `${date} (${hash})`;
  } catch {
    // Not a Git checkout, for example a downloaded ZIP file.
    return `${new Date().toISOString().slice(0, 10)} (local)`;
  }
}

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);
}

function renderText(text) {
  return escapeHtml(text).replace(/`([^`]*)`/g, '<code>$1</code>');
}

const pathOf = (code) => (code === DEFAULT_LANGUAGE ? '' : `${code}/`);
const urlOf = (code) => new URL(pathOf(code), homepage).href;

function renderPage({ template, code, languages, services, version }) {
  const messages = languages.get(code);
  const codes = [...languages.keys()];
  const root = code === DEFAULT_LANGUAGE ? './' : '../';
  const values = {
    lang: code,
    url: urlOf(code),
    root,
    version,
    alternates: [...codes.map((other) => [other, other]), ['x-default', DEFAULT_LANGUAGE]]
      .map(([name, other]) => `<link rel="alternate" hreflang="${name}" href="${urlOf(other)}" />`)
      .join('\n    '),
    structuredData: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: 'Steem Witness Auto Switch',
      description: messages.intro,
      url: urlOf(code),
      inLanguage: code,
      codeRepository: repository.url.replace(/^git\+|\.git$/g, ''),
      programmingLanguage: 'JavaScript',
      license: `https://spdx.org/licenses/${license}.html`,
    }).replaceAll('<', '\\u003c'),
    languageLinks: codes
      .map((other) => {
        const current = other === code ? ' aria-current="page"' : '';
        const name = escapeHtml(languages.get(other)['language.name']);
        return `<a href="${root}${pathOf(other)}" lang="${other}" hreflang="${other}"${current}>${name}</a>`;
      })
      .join('\n          '),
    serviceTags: services.map(({ tag }) => tag).join('\n    '),
    serviceNotices: services
      .map(({ notice, optOut }) => {
        const optOutLink = `<a href="${optOut}">${escapeHtml(messages['privacy.optOut'])}</a>`;
        return `<p>${escapeHtml(messages[notice])} ${optOutLink}</p>`;
      })
      .join('\n      '),
  };
  return template.replace(/\{\{(@?)([\w.]+)\}\}/g, (placeholder, isValue, name) => {
    const source = isValue ? values : messages;
    if (!Object.hasOwn(source, name)) {
      throw new Error(`index.html: unknown placeholder ${placeholder}`);
    }
    return isValue ? values[name] : renderText(messages[name]);
  });
}

function buildSite({
  outDir = path.join(ROOT, 'dist'),
  siteConfig = readJson(path.join(SITE, 'site.config.json')),
} = {}) {
  const languages = readLanguages();
  const problems = findTranslationProblems(languages);
  if (problems.length > 0) {
    throw new Error(`site/lang has problems:\n  ${problems.join('\n  ')}`);
  }
  const services = getEnabledServices(siteConfig);
  const version = getVersion();
  const template = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(path.join(SITE, 'assets'), path.join(outDir, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(SITE, 'favicon.svg'), path.join(outDir, 'favicon.svg'));
  for (const code of languages.keys()) {
    const directory = path.join(outDir, pathOf(code));
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(
      path.join(directory, 'index.html'),
      renderPage({ template, code, languages, services, version }),
    );
  }
  const urls = [...languages.keys()].map((code) => `  <url><loc>${urlOf(code)}</loc></url>\n`);
  fs.writeFileSync(
    path.join(outDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`,
  );
  return { outDir, version, languageCount: languages.size };
}

if (require.main === module) {
  const { outDir, version, languageCount } = buildSite();
  console.log(
    `Built ${path.relative(ROOT, outDir)}/ in ${languageCount} languages. Version: ${version}`,
  );
}

module.exports = { buildSite, findTranslationProblems, readLanguages };
