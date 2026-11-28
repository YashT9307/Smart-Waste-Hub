#!/usr/bin/env bash
cd "$(dirname "$0")"
(cd backend && npm start) &
(cd frontend && npm run dev) &
wait