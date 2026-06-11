#!/usr/bin/env bash
set -euo pipefail

pnpm install
pnpm build
pnpm lint
pnpm test

cat <<'MSG'

Base verification complete.
Run the API smoke check separately:
  pnpm start:dev
  curl http://localhost:3000/health
MSG
