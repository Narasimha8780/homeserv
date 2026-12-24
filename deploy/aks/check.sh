#!/usr/bin/env bash
set -euo pipefail
url=http://127.0.0.1:18080
curl --retry 20 --retry-all-errors --retry-delay 3 --max-time 5 -fsS "$url/api/health" | jq -e '.ok == true'
curl -fsS --max-time 15 "$url/api/categories" | jq -e 'type == "array" and length > 0'
curl -fsS --max-time 15 "$url/" | grep 'id="root"' > /dev/null
