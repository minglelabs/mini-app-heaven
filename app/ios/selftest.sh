#!/bin/sh
# 연결된 아이폰에서 앱이 스스로 층을 돌게 하고 결과를 가져온다: sh app/ios/selftest.sh <기기> <받을 폴더> [--solo 또는 층 수]
set -e
cd "$(dirname "$0")"
B=com.minglelabs.miniappheaven
xcrun devicectl device install app --device "$1" build/dd/Build/Products/Debug-iphoneos/MiniAppHeaven.app >/dev/null
xcrun devicectl device process launch --terminate-existing --device "$1" $B --selftest $3 >/dev/null
case "$3" in [0-9]*) sleep $(($3 * 5 + 12));; *) sleep 190;; esac
rm -rf "$2" # 옛 결과를 새 결과로 잘못 읽지 않게
xcrun devicectl device copy from --device "$1" --domain-type appDataContainer --domain-identifier $B --source Documents/selftest --destination "$2" >/dev/null
cat "$2/log.txt"
