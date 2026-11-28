#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/backend" && npm install && npm run db:init
cd ../frontend && npm install
echo "SETUP DONE. Run ./start.sh"