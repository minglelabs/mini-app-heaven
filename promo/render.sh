#!/bin/zsh
# 본 렌더(1080×1920). 장면마다 EXR 로 뽑고 색을 입혀 promo/work/final/<장면>/ 에 PNG 로 둔다.
#   promo/render.sh s1 s3 ...   (이미 그린 장은 건너뛴다. 장면을 고쳤으면 promo/work/exr/<장면> 을 지우고 돌린다)
cd "$(dirname $0)/.."
run() { PASS=$1 blender -b --factory-startup --python promo/blender/$2.py -- $PWD/promo/work/exr/$3 $4 100 2>&1 | grep -E "Error|Traceback|File \"" | head }
for s in $@; do
  t=$SECONDS
  if [[ $s == s1 ]]; then
    run in s1 s1/in all; run out s1 s1/out 44-119
    python3 promo/edit/grade.py promo/work/exr/s1/in promo/work/final/s1   # 폰이 보이기 전까지는 안쪽 방이 전부다
    python3 promo/edit/grade.py promo/work/exr/s1/out promo/work/final/s1 promo/work/exr/s1/in
  else
    run "" $s $s all
    if [[ $s == s4e ]]; then python3 promo/edit/stars.py promo/work/exr/$s promo/work/final/$s; else python3 promo/edit/grade.py promo/work/exr/$s promo/work/final/$s; fi
  fi
  echo "$s $((SECONDS - t))초 $(ls promo/work/final/$s | wc -l)장"
done
