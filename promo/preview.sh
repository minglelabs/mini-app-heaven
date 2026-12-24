#!/bin/zsh
# 장면을 작게 렌더해 한 장으로 모아 본다: promo/preview.sh s4a 0,10,20 [해상도%] [샘플] [칸수] [칸 너비]
cd "$(dirname $0)/.."
export FILM=${FILM:-en}
s=$1; o=promo/work/$FILM/preview/$s; rm -rf $o; mkdir -p $o
run() { PASS=$1 blender -b --factory-startup --python promo/blender/$s.py -- $PWD/$o/$2 $3 $4 $5 2>&1 | grep -E "Error|Traceback|File \"|line [0-9]+|^[A-Za-z]+Error|LOG" | head -20 }
if [[ $s == s1 ]]; then
  run in in $2 ${3:-25} ${4:-12} & run out out $2 ${3:-25} ${4:-12} & wait
  python3 promo/edit/grade.py $o/out $o/png $o/in
else
  run "" exr $2 ${3:-25} ${4:-12}
  if [[ $s == s4e ]]; then python3 promo/edit/stars.py $o/exr $o/png; else python3 promo/edit/grade.py $o/exr $o/png; fi
fi
python3 promo/edit/grade.py --sheet $o/png $o.png ${5:-8} ${6:-270}
