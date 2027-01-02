#!/bin/sh
# 연결된 아이폰에서 앱이 스스로 층을 돌게 하고 결과를 가져온다: sh app/ios/selftest.sh <기기> <받을 폴더> [--solo]
set -e
cd "$(dirname "$0")"
B=com.minglelabs.miniappheaven
xcrun devicectl device install app --device "$1" build/dd/Build/Products/Debug-iphoneos/MiniAppHeaven.app >/dev/null
xcrun devicectl device process launch --terminate-existing --device "$1" $B --selftest $3 >/dev/null
sleep 172
xcrun devicectl device copy from --device "$1" --domain-type appDataContainer --domain-identifier $B --source Documents/selftest --destination "$2" >/dev/null
cat "$2/log.txt"
