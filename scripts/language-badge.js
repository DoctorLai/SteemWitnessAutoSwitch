#!/usr/bin/env node
'use strict';

// Turns the GitHub languages API response on stdin (bytes of code per language) into the data of a
// Shields.io endpoint badge: https://shields.io/badges/endpoint-badge

const { readFileSync } = require('node:fs');

function createBadge(languages, language = 'JavaScript') {
  const total = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
  const share = total === 0 ? 0 : (languages[language] ?? 0) / total;
  return {
    schemaVersion: 1,
    label: language,
    message: `${(share * 100).toFixed(1)}%`,
    color: 'f1e05a',
    namedLogo: language.toLowerCase(),
  };
}

if (require.main === module) {
  console.log(JSON.stringify(createBadge(JSON.parse(readFileSync(0, 'utf8')))));
}

module.exports = { createBadge };
