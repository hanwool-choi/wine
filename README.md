# 우리 셀러

둘이 함께 마신 와인을 기록하는 모바일 웹앱입니다. 와인을 검색하거나 라벨을 찍으면 사진을 붙이고, Vivino·Wine-Searcher·평론가 점수와 리뷰, 맛의 구조, 향을 웹에서 모아 함께 보여 줍니다. 별점은 잔을 위아래로 끌어 채우는 방식으로 매깁니다.

## 기능

- **검색해서 추가**: 이름으로 검색하면 Open Food Facts(라벨 사진)와 위키백과에서 후보를 보여 줍니다. 없으면 입력한 이름 그대로 추가합니다.
- **라벨 사진으로 추가**: 카메라 버튼으로 라벨을 찍으면 Claude가 와인 이름, 생산자, 빈티지를 읽어 검색합니다. 찍은 사진은 그 와인의 사진으로 저장됩니다.
- **외부 평가 자동 수집**: 와인을 처음 열면 Claude가 웹 검색으로 플랫폼별 평점과 평가 수, 평론가 점수, 리뷰 요약, 바디·탄닌·당도·산도, 향 노트, 음식 페어링, 출처 링크를 정리해 저장합니다. 다시 열 때는 저장본을 씁니다.
- **두 사람의 평가**: 각자 잔을 채워 0.5 단위로 별점을 매기고 한 줄 메모, 마신 날을 남깁니다. 이름은 설정에서 바꿉니다.
- **셀러 목록**: 종류 필터, 셀러 내 검색, 최근 순/평점 순 정렬.
- **클라우드 저장**: 모든 기록은 Cloudflare D1 데이터베이스에 저장돼 브라우저 캐시를 지우거나 폰을 바꿔도 사라지지 않고, 두 폰이 같은 셀러를 봅니다. 연결이 끊긴 동안의 수정은 폰에 보관했다가 다시 연결되면 올립니다. 한쪽에서 지운 와인은 다른 폰의 옛 데이터로 되살아나지 않습니다.
- **백업**: 설정에서 JSON으로 내보내기/가져오기. D1 자체도 Time Travel로 과거 시점 복원이 됩니다.
- 홈 화면에 추가하면 앱처럼 열립니다(PWA manifest).

## 로컬 실행

```bash
npm install
cp .dev.vars.example .dev.vars   # ANTHROPIC_API_KEY 입력 (선택)
npm run db:migrate:local         # 로컬 D1에 테이블 생성
npm run dev                      # http://localhost:3000 (로컬 D1 사용)
```

실제 Cloudflare 런타임으로 미리 보기: `npm run preview`

테스트와 검사:

```bash
npm test
npm run lint
```

## Cloudflare 배포

처음 한 번:

```bash
npx wrangler login
npx wrangler d1 create our-cellar        # 출력된 database_id를 wrangler.jsonc에 붙여 넣기
npm run db:migrate                       # 원격 D1에 테이블 생성
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put CELLAR_PASSCODE  # 선택
npm run deploy
```

이후 배포는 `npm run deploy`만 하면 됩니다. 배포 주소(`https://our-cellar.<계정>.workers.dev`)를 두 사람 폰에서 열고 "홈 화면에 추가"를 누르세요. 암호를 설정했다면 앱의 설정에서 같은 암호를 입력합니다.

GitHub에 푸시할 때마다 자동 배포하려면 Cloudflare 대시보드의 Workers & Pages에서 이 저장소를 연결하고 빌드 명령을 `npx opennextjs-cloudflare build`, 배포 명령을 `npx opennextjs-cloudflare deploy`로 지정하면 됩니다.

무료 플랜(Workers 하루 10만 요청, D1 5GB)으로 두 사람이 쓰기에 충분합니다.

## 데이터 출처와 한계

- Vivino, Wine-Searcher, CellarTracker는 공개 API가 없어 직접 연동하지 않습니다. 대신 Claude가 웹 검색 결과에서 찾은 점수만 출처 링크와 함께 정리하고, 찾지 못한 값은 비워 둡니다. 사이트에 따라 점수 기준이 다르고 시점에 따라 바뀔 수 있습니다.
- 리뷰는 원문 복사가 아니라 짧은 한국어 요약입니다.
- 외부 평가 수집 1회에 Claude API 비용이 대략 0.15~0.35달러(약 200~500원) 듭니다(웹 검색 최대 6회, 읽는 페이지 양에 따라 달라짐). 라벨 인식은 1회 몇십 원 수준입니다. 와인마다 처음 한 번만 자동으로 실행되고, 이후에는 "다시 불러오기"를 누를 때만 실행됩니다.
- 거절 응답에 대비해 서버 측 fallback(`server-side-fallback-2026-07-01`, `fallbacks: "default"`)을 켜 두었습니다.

## 구조

```
src/app/api/search     공개 데이터(Open Food Facts, 위키백과) 검색
src/app/api/insights   Claude + 웹 검색으로 외부 평가 정리 (구조화 출력)
src/app/api/identify   라벨 사진 인식
src/app/api/wines      셀러 저장소 (Cloudflare D1)
migrations/            D1 테이블 정의
src/components         화면 (목록, 상세, 추가/편집/설정 시트, 잔 별점)
src/lib                타입, 저장 동기화, 순수 함수
```
