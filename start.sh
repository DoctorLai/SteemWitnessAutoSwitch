#!/bin/bash
# Runs the monitor in the background with pm2: https://pm2.keymetrics.io
cd "$(dirname "$0")" || exit 1
pm2 delete monitor-witness 2>/dev/null
pm2 start monitor-witness.js --max-memory-restart 200M
