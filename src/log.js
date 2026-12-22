'use strict';

function log(...messages) {
  console.log(`[${new Date().toISOString()}]`, ...messages);
}

module.exports = { log };
