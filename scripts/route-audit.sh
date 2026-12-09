#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-https://globeconomy.world}"
FAIL=0

pass() { printf "  [PASS] %s\n" "$1"; }
fail() { printf "  [FAIL] %s\n" "$1"; FAIL=$((FAIL + 1)); }

check_status() {
  local path="$1"
  local expected="$2"
  local code
  code="$(curl -sS -o /dev/null -w "%{http_code}" "${BASE}${path}")"
  if [ "$code" = "$expected" ]; then
    pass "GET ${path} -> ${code}"
  else
    fail "GET ${path} -> got ${code}, expected ${expected}"
  fi
}

check_redirect() {
  local path="$1"
  local expected_code="$2"
  local final_code
  local first_code
  first_code="$(curl -sS -o /dev/null -w "%{http_code}" "${BASE}${path}")"
  final_code="$(curl -sSL -o /dev/null -w "%{http_code}" "${BASE}${path}")"
  if [ "$first_code" = "$expected_code" ] && [ "$final_code" = "200" ]; then
    pass "REDIRECT ${path} -> ${first_code} -> final ${final_code}"
  else
    fail "REDIRECT ${path} -> first=${first_code} (exp ${expected_code}), final=${final_code} (exp 200)"
  fi
}

echo "=== GlobeConomy Route & SEO Audit (${BASE}) ==="

echo "-- 1. SEO & PWA Static Assets --"
check_status "/sitemap.xml" "200"
check_status "/robots.txt" "200"
check_status "/og-default.png" "200"
check_status "/apple-touch-icon.png" "200"
check_status "/site.webmanifest" "200"
check_status "/manifest.json" "200"
check_status "/data/deep-index.json" "200"

SITEMAP_URLS="$(curl -sS "${BASE}/sitemap.xml" | grep -c "<loc>" || true)"
if [ "${SITEMAP_URLS:-0}" -ge 1500 ]; then
  pass "sitemap.xml contains ${SITEMAP_URLS} URLs"
else
  fail "sitemap.xml contains only ${SITEMAP_URLS:-0} URLs (expected >= 1500)"
fi

if curl -sS "${BASE}/robots.txt" | grep -q "Sitemap: https://globeconomy.world/sitemap.xml"; then
  pass "robots.txt declares Sitemap directive"
else
  fail "robots.txt missing Sitemap directive"
fi

echo "-- 2. Multi-language Routing & Redirects (P0-2) --"
for loc in en zh ja ko es fr de ar; do
  check_status "/${loc}" "200"
done
for unsupported in ru pt hi id tr vi th; do
  check_redirect "/${unsupported}" "307"
done
check_redirect "/legal" "307"
check_redirect "/disclaimer" "307"

echo "-- 3. Legal Pages & Localized 404 (P0-3 / P0-4) --"
for page in privacy terms about contact; do
  check_status "/en/${page}" "200"
  check_status "/zh/${page}" "200"
done
check_status "/zh/nonexistent-page-check" "404"
check_status "/en/nonexistent-page-check" "404"

echo "-- 4. SSR Content, Metadata, hreflang & No CSR Bailout (P0-1 / P0-5) --"
HOME_ZH="$(curl -sS "${BASE}/zh")"
if echo "$HOME_ZH" | grep -q "BAILOUT_TO_CLIENT_SIDE_RENDERING"; then
  fail "/zh contains BAILOUT_TO_CLIENT_SIDE_RENDERING"
else
  pass "/zh has zero BAILOUT_TO_CLIENT_SIDE_RENDERING"
fi
if echo "$HOME_ZH" | grep -q 'rel="canonical"'; then
  pass "/zh has canonical link"
else
  fail "/zh missing canonical link"
fi
HREFLANG_COUNT="$(echo "$HOME_ZH" | grep -o 'hrefLang=\|hreflang=' | wc -l | tr -d ' ')"
if [ "${HREFLANG_COUNT:-0}" -ge 9 ]; then
  pass "/zh has ${HREFLANG_COUNT} hreflang links"
else
  fail "/zh has only ${HREFLANG_COUNT:-0} hreflang links (expected >= 9)"
fi
if echo "$HOME_ZH" | grep -q 'og-default.png'; then
  pass "/zh references og-default.png"
else
  fail "/zh missing og-default.png in OG metadata"
fi
if echo "$HOME_ZH" | grep -q '"@type":"WebSite"'; then
  pass "/zh contains WebSite JSON-LD"
else
  fail "/zh missing WebSite JSON-LD"
fi

JPN_ZH="$(curl -sS "${BASE}/zh/c/JPN")"
if echo "$JPN_ZH" | grep -q "BAILOUT_TO_CLIENT_SIDE_RENDERING"; then
  fail "/zh/c/JPN contains BAILOUT_TO_CLIENT_SIDE_RENDERING"
else
  pass "/zh/c/JPN has zero BAILOUT_TO_CLIENT_SIDE_RENDERING"
fi
if echo "$JPN_ZH" | grep -q "日本"; then
  pass "/zh/c/JPN SSR HTML renders localized name '日本'"
else
  fail "/zh/c/JPN SSR HTML missing localized name '日本'"
fi
if echo "$JPN_ZH" | grep -q '"@type":"Dataset"'; then
  pass "/zh/c/JPN contains Dataset JSON-LD"
else
  fail "/zh/c/JPN missing Dataset JSON-LD"
fi

echo "-- 5. Summary --"
if [ "$FAIL" -gt 0 ]; then
  echo "AUDIT FAILED: ${FAIL} check(s) failed."
  exit 1
fi
echo "ALL AUDIT CHECKS PASSED!"
