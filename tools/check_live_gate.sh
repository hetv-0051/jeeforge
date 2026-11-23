#!/usr/bin/env bash
# After each deploy: confirm premium files are NOT downloadable without a Pro login, and public files still load.
# Usage: bash tools/check_live_gate.sh [https://vjeeforge.netlify.app]
SITE="${1:-https://vjeeforge.netlify.app}"
fail=0
code() { curl -s -o /dev/null -w '%{http_code}' "$SITE$1"; }
expect_blocked() { c=$(code "$1"); if [[ "$c" =~ ^(400|401|403|404|503)$ ]]; then echo "ok   $c  $1"; else echo "LEAK $c  $1"; fail=1; fi; }
expect_open()    { c=$(code "$1"); if [[ "$c" == 200 ]]; then echo "ok   $c  $1"; else echo "FAIL $c  $1 (should be public)"; fail=1; fi; }

echo "== must be blocked (no login) =="
expect_blocked /data/pyq/practice_ADV.json
expect_blocked /data/pyq/practice_JEE_PC.json
expect_blocked /data/pyq/practice_JEE.json
expect_blocked /data/pyq/JEE_ADV/2023_P1.json
expect_blocked /data/pyq/JEE_ADV/2007_P1_old.json
expect_blocked /data/pyq/img/adv/a2023_1_1.webp
expect_blocked "/data/pyq/img/advold/$(ls data/pyq/img/advold 2>/dev/null | head -1)"
expect_blocked "/data/pyq/fig/$(ls data/pyq/fig 2>/dev/null | head -1)"
echo "== tricky spellings (must also be blocked) =="
expect_blocked /data/pyq/JEE%5FADV/2023_P1.json
expect_blocked /data/pyq/jee_adv/2023_P1.json
expect_blocked /DATA/pyq/JEE_ADV/2023_P1.json
expect_blocked /data/PYQ/JEE_ADV/2023_P1.json
expect_blocked /Data/pyq/practice_ADV.json
expect_blocked "/data//pyq/JEE_ADV/2023_P1.json"
expect_blocked "/data/pyq/img/main/..%2Fadv/a2023_1_1.webp"
expect_blocked "/data/pyq/img/main/%2E%2E/adv/a2023_1_1.webp"
expect_blocked "/data/pyq/practice_ADV.json?x=1"
echo "== must NOT be on the site at all =="
for p in /backend/app.js /backend/package.json /tools/split.py /android/release/ /HANDOFF_v7.5.2.md /SECURITY_AND_DEPLOY.md /netlify/edge-functions/gate/core.mjs /firebase.json /database.rules.json; do expect_blocked "$p"; done
echo "== must be public =="
expect_open /
expect_open /data/pyq/index.json
expect_open /data/pyq/practice_MAIN.json
expect_open /data/pyq/practice_NEET.json
expect_open /.well-known/assetlinks.json
[[ $fail == 0 ]] && echo "ALL OK" || { echo "PROBLEMS FOUND — do not launch until fixed"; exit 1; }
