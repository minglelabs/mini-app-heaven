#!/bin/bash
# 커밋한 지금 상태를 공개 서버(윈도우 컴퓨터의 Docker)에 올린다: scripts/deploy.sh. 안 뜨면 앞 버전으로 되돌린다. 같은 기계의 다른 서비스는 건드리지 않는다.
set -euo pipefail; cd "$(dirname "$0")/.."; H=${HEAVEN_HOST:-hashchat-win}; C=$(git rev-parse --short HEAD)
[ -z "$(git status --porcelain -- web scripts Dockerfile)" ] || { echo '커밋하지 않은 변경이 있습니다'; exit 1; }
git archive HEAD Dockerfile scripts web | ssh "$H" "set -e; umask 022; rm -rf ~/heaven/src; mkdir -p ~/heaven/src; tar -C ~/heaven/src -xf -; cd ~/heaven
 docker build -q -t heaven:$C src >/dev/null; docker image inspect heaven:live >/dev/null 2>&1 && docker tag heaven:live heaven:prev || true; docker tag heaven:$C heaven:live
 run(){ docker rm -f heaven >/dev/null 2>&1 || true; docker run -d --name heaven --restart unless-stopped --memory 256m --cpus 1 --read-only --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:8120:8080 heaven:live >/dev/null; for i in 1 2 3 4 5 6 7 8 9 10; do sleep 1; curl -fs http://127.0.0.1:8120/apps/index.json >/dev/null && return 0; done; return 1; }
 if run; then echo \"heaven $C 올라감\"; else docker logs --tail 20 heaven; echo '안 떠서 앞 버전으로 되돌림'; docker tag heaven:prev heaven:live; run; exit 1; fi"
