#!/usr/bin/env bash
set -euo pipefail
mkdir -p dist/server dist/.openai dist/drizzle
cp .openai/hosting.json dist/.openai/
cp drizzle/*.sql dist/drizzle/
node scripts/build.mjs
