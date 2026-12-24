# 홍보 영상 스토리보드

- 규격: 1080×1920, 30fps, 38초, 120BPM (한 박 15프레임, 한 마디 2초). 자막은 소리 없이 봐도 읽히게 전부 화면 안에. 글자는 숏폼 앱의 위쪽 메뉴를 피해 화면 위 7% 아래에 두는 것을 기준으로 한다. 영어판의 SWIPE와 ADS는 글자가 커서 윗부분이 2~3% 넘어가지만 읽는 데는 지장이 없다.
- 두 판이 있다. 영어판이 기본이고 한국어판은 같은 장면에 말과 앱 화면만 다르다. 글자는 전부 [`promo/words.json`](../promo/words.json) 한 곳에 있다.
- 한 줄: **One swipe up. / 올리면, 천국.** 위로 넘기는 손짓이 곧 천국으로 올라가는 움직임이다.
- 폰 화면에 나오는 앱은 전부 이 레포의 실제 앱을 실제로 터치해 녹화한 것. 3D 손은 녹화할 때의 손가락 좌표를 그대로 따라간다.
- 지어낸 숫자나 후기는 넣지 않는다.

![THIS IS AN APP, SLICE, A FEED YOU PLAY, POST IT IN ONE TAP, ADS YOU PLAY, MINI APP HEAVEN](media/film.webp)

| 시간 | 장면 | 그림 | 영어 | 한국어 | 알려주는 것 |
|---|---|---|---|---|---|
| 0–4 | s1 | 거대한 "MONDAY"(한국어판 "월요일") 탑을 쇠공이 박살 낸다. 카메라가 빠지면 폰 화면 속이었다 | THIS IS AN APP | 이거, 앱이에요 | 첫 1초에 멈추게 하기, 폰에서 되는 것 |
| 4–6 | s3 | 손가락이 위로 넘기면 폰이 돌면서 구름을 뚫고 솟는다 | SWIPE UP | 위로 넘기면 | 조작은 이것 하나 |
| 6–16 | s4a–e | 한 마디에 한 세계. 폰에는 실제 플레이, 둘레에는 튀어나온 물건들 | SLICE / STACK / SLIDE / SING / SWIRL | 썰고 / 쌓고 / 타고 / 부르고 / 휘젓고 | 종류가 많고 전부 직접 한다 |
| 16–19 | s5a | 회색 블록 글자 "WATCH"(한국어판 "보는 숏폼")를 공이 쓸어 버리고 주황 글자가 내려앉으며 세상 색이 바뀐다 | A FEED YOU WATCH → PLAY | 보는 숏폼 → 하는 숏폼 | 이 앱의 정체 |
| 19–22 | s5b | 실제 앱을 화면 가득. 한 박에 한 층씩 여섯 앱을 넘기며 논다 | SWIPE / PLAY / REPEAT | 넘기면 / 바로 / 플레이 | 틱톡처럼 넘기면 바로 시작 |
| 22–27 | s6 | HTML 파일 하나가 폰에 꽂혀 게임이 된다. 올리면 다른 사람들 폰에도 떠서 차례로 누른다 | MAKE YOUR OWN / POST IT IN ONE TAP | 직접 만들어 / 바로 올리고 | 크리에이터 |
| 27–30 | s7a | 아무리 눌러도 안 넘어가는 거대한 "Skip Ad" 단추를 공이 뚫고 나온다 | NOT ADS YOU SKIP | 건너뛰는 광고 말고 | 지금 광고의 문제 |
| 30–33 | s7b | 김밥 게임 한 판이 끝난 자리의 버튼을 누르면 폰에서 진짜 김밥집이 솟는다 | ADS YOU PLAY | 플레이하는 광고 | 광고 창구 |
| 33–38 | s8 | 구름 바다 위로 로고가 떠오르고 지금까지 나온 것들이 둘러싼다 | MINI APP HEAVEN / ONE SWIPE UP. | 미니 앱 천국 / 올리면, 천국. | 이름 |

## 다시 만들기

아래는 영어판이다. 한국어판은 모든 명령 앞에 `FILM=ko`를 붙인다. 중간 산출물은 `promo/work/en`, `promo/work/ko`에 따로 쌓인다.

```bash
npm install && python3 promo/blender/font.py promo/work/fonts/BagelFatOne.ttf
```
```bash
node promo/capture/record.mjs && node promo/capture/export-assets.mjs   # 앱 화면 녹화(그 언어로 켠 실제 앱)와 그림 재료
```
```bash
for n in monday shorts skip; do node promo/sim/smash.mjs $n; done       # 부서지는 블록 물리
```
```bash
python3 promo/edit/glyphs.py                                            # 통통한 3D 글자
```
```bash
promo/render.sh s1 s3 s4a s4b s4c s4d s4e s5a s5b s6 s7a s7b s8         # M4 Pro 에서 두 시간쯤
```
```bash
python3 promo/edit/score.py && python3 promo/edit/cut.py                # 소리 합성, 이어 붙이기
```
```bash
python3 promo/edit/media.py film                                        # README 에 쓰는 그림
```

장면 하나를 작게 미리 보려면 `promo/preview.sh s4a 0,10,20` → `promo/work/en/preview/s4a.png`.
필요한 것: Blender 5.3, Chrome, Node, Python(numpy·scipy·numba·opencv·pillow·fonttools), ffmpeg.
