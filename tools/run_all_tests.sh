#!/usr/bin/env bash
# v7.6: every check in one go. Needs Node 20+, Python 3, Java (rules emulator), Playwright (NODE_PATH=$(npm root -g)).
cd "$(dirname "$0")/.." || exit 1
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
fail=0; run() { echo "=== $1"; shift; if "$@"; then echo "ok"; else echo "FAILED"; fail=1; fi; }
run "service worker"        python3 tools/split.py --sw-only
run "backend unit tests"    bash -c 'cd backend && npm test > /tmp/jf_unit.log 2>&1; s=$?; grep -E "^# (pass|fail)" /tmp/jf_unit.log; exit $s'
run "DB rules (emulator)"   bash -c 'cd backend && env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy npm run test:rules > /tmp/jf_rules.log 2>&1; s=$?; grep -E "^# (pass|fail)" /tmp/jf_rules.log; exit $s'
run "site build"            node tools/build_site.js
run "e2e exam engine"       bash -c 'node tools/e2e_v7_exam.js > /tmp/jf_exam.log 2>&1; grep -q "neet result max 720" /tmp/jf_exam.log && ! grep -q PAGEERR /tmp/jf_exam.log && ! grep -E "^ERRORS" /tmp/jf_exam.log | grep -vq "^ERRORS [0-9]* \[\(\"CONSOLE Failed to load resource: net::ERR_FAILED\",\?\)*\]$"'
run "e2e exam lock"         node tools/e2e_exam_lock.js
run "e2e premium gate"      node tools/e2e_gate.js
run "e2e CSP + actions"     node tools/e2e_csp.js
run "e2e XSS"               node tools/e2e_xss.js
run "e2e store mode"        node tools/e2e_store.js
run "e2e paper names"       node tools/e2e_names.js
run "e2e access + XP"      node tools/e2e_access.js
run "e2e real offline"     node tools/e2e_offline.js
run "e2e plan features"    node tools/e2e_features.js
run "e2e plans site"       node tools/e2e_site.js
run "e2e simpler start"    node tools/e2e_start.js
run "e2e pricing v7.9"     node tools/e2e_pricing.js
run "e2e next steps v7.9"  node tools/e2e_next.js
run "e2e android app v8.0" node tools/e2e_native.js
run "e2e app Google sign-in v8.1" node tools/e2e_appsignin.js
run "e2e syllabus v8.1"     node tools/e2e_syllabus.js
run "e2e functions v8.1"    node tools/e2e_functions.js
run "e2e admin v8.1"       node tools/e2e_admin.js
run "e2e testers + test Play" node tools/e2e_testbuild.js
run "e2e sign-in pages" node tools/e2e_authpages.js
run "e2e owner home (app)" node tools/e2e_owner.js
run "e2e loading screens" node tools/e2e_loading.js
run "e2e back everywhere" node tools/e2e_back.js
run "e2e v8.2.3 (password eye, AI format, limits)" node tools/e2e_v823.js
run "e2e classes v8.3 (11 / 12 / Dropper)" node tools/e2e_classes.js
run "e2e full sweep"        bash -c 'cd tools && node e2e_full_test.js > /tmp/jf_full.log 2>&1; s=$?; tail -5 /tmp/jf_full.log; exit $s'
[[ $fail == 0 ]] && echo "ALL TESTS PASSED" || { echo "SOME TESTS FAILED"; exit 1; }
