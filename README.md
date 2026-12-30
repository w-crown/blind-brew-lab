# 입어봐 V5.9 — 결제 전 AI 추천과 실제 구매 가능성 비교
**문제:** 쇼핑 장바구니 결제 전, AI가 추천한 브랜드가 내 예산에서 실제 한 벌이 되는지 알기 어렵습니다. 순위표 재시각화가 아니라 실제 상품 참고가를 연결해 조건을 비교하는 도구입니다.
**공개 웹사이트:** [입어봐](https://ip-eoboa.evenpigeon512.chatgpt.site/) · **바로 실행:** 이 브랜치 루트 정적 파일을 웹서버로 제공. 로컬에서 `python -m http.server 8080` → http://127.0.0.1:8080. 전체 실행 소스와 QA는 [ip-eoboa-v59-source-and-qa.zip](ip-eoboa-v59-source-and-qa.zip), 정확 정적 배포 파일은 [ip-eoboa-v59-release.zip](ip-eoboa-v59-release.zip). 기존 커피 main은 변경하지 않음. 키/계정/모델 호출 없이 화면 동작. 사진은 색·의류 정보 참고에만 사용하고 새 가상 피팅은 수행하지 않습니다. 현재 소스 브랜치 V5.9 공개 업데이트. 공식 점수와 재출품 상태는 별도입니다.
## 하나의 데이터 발견
2026-12-27 한국 측정 에디션·방법론 7.3 가성비 SPA 질문에서 **정상 AI 모델 6곳 모두 유니클로를 언급**. 하지만 확보된 여성·공용 일상 코디 상품의 참고가 합계는 59,800원부터이므로 5만원으로 완성하지 못합니다(9,800원 부족). 보유 하의를 적용하면 29,900원 상의만 구매할 수 있는 대안. 전체 시장·실제 결제 가격·품질·핏 평가가 아닙니다.
다른 예시: 전체 판매처 분류·출근·예산 80,000원·상의+하의·보유 없음·선호색 없음에서 질문만 바꾸면:
- 일상복: 여성 메리노크루넥스웨터 29,900원 + 무신사 스탠다드 와이드 히든 밴딩 슬랙스 49,900원(판매처 분류 미확인) = 79,800원.
- 가성비 SPA: 유니클로 옥스포드셔츠 39,900원 + 턱릴랙스와이드팬츠 29,900원 = 69,800원.
- 질문 기준만 유일하게 바꾸면 참고가 10,000원 차이, 서로 다른 제품이고 판매처 분류도 다릅니다. 동일 상품 할인액이나 개인별 선호·통계적 인과 주장 아님. 여성·공용 예시에서는 두 질문 결과가 같다는 사실도 숨기지 않습니다.
## 실제 데이터 근거
- 실제 GenRank.com 좁은 API 인증 요청 총 3회(이전 승인 검증), 2026-12-27 측정 에디션, 각 질문 N=6 정상 모델.
- /runs?language=ko&scope=national&weeks=4
- /questions/clothing-brands-everyday-wear-ko/results?language=ko&week=2026-12-27
- /questions/fashion-casual-transactional-general/results?language=ko&week=2026-12-27
- 질문 공식 출처 [일상복](https://www.genrank.com/ko-kr/q/clothing-brands-everyday-wear-ko), [가성비 SPA](https://www.genrank.com/ko-kr/q/fashion-casual-transactional-general). 각 화면에 출처, 측정 에디션, 분모 6, 질문 원문, 상품별 판매처 원문 표시.
- `api-verification.json`은 V5.8 검증 JSON과 byte-identical. 유니클로 5/6→6/6, SPAO 4/6→5/6, 무신사 5/6→4/6, 탑텐 5/6→5/6. 비교 대상 브랜드 4개, 정상 모델 6개를 혼동하지 않음.
- 상품은 실제 공인 판매처 출처 및 이전 관측 참고값 23건. 가격/배송비/실시간 재고·사이즈 별도 확인. 탑텐 확인 상품 0개, 무신사 하의 1개만 있어 전체 코디 미확인. 표본 제한이며 품질 열세 결론 금지.
## 사용 흐름과 반복 방문
첫 화면 기본 여성·공용·일상·가성비·7만원 바로 계산 → 5만원 선택으로 부족 금액 → 보유옷/한품목 교체 대안 → 같은 조건의 두 질문 결과 비교 → 선택한 상품 상세/복사/CSV가 동일 → 저장 구매 계획 재방문 복원. 저장 데이터는 공개 카탈로그 상품 ID, 참고 가격·조건만 브라우저 localStorage에 사용자가 직접 저장, 사진·개인 링크·API 키 전송/저장 없음. 저장 시점 측정 에디션과 가격을 재검사하며 저장 삭제 가능.
## 실제 별도 생성형 시험
TryOnCloud의 이전 승인 무료 합성 1회 실제 반환 원본 JPEG, 720×1456, SHA256 b8f010b7b5c9590e70b86805b8242f88da9ea843bb278132c63d4d46c0260e54. AI 생성 가상 성인 여성/일반 청록 코듀로이 재킷 원본이 함께 표시. 약 22초 이내 화면 관찰, 무료 8→7, 0원. 원래 손 자세가 바뀐 한계. 공개방문자의 새 사진 생성 기능은 제공하지 않으며 별도 사전 생성 룩북과 구분. V5.9에서 새로운 외부 API·모델 요청 없음.
## 캐시/갱신
전체 소스 ZIP 압축 해제 후 기본 `python tools/refresh_genrank.py`는 보관 집계 검증만 수행, 0요청. `python qa/test_refresh.py` 오프라인 fixture 검증. 새 실제 요청은 별도 승인 이후에만 환경 변수 GENRANK_API_KEY와 `python tools/refresh_genrank.py --live --approval AUTHORIZED_THREE_GETS --output <신규후보경로>` (기존 공개 파일 변경 없음, 최대 3 GET, 최신 완료 측정 주차와 6개 모델/방법론 검증, stale/오류/미확인 데이터 거부). 실제 새 요청/배포 미실행. 7일 지난 측정 에디션은 UI에 보관/다음 에디션 확인 필요. 사용자 서비스의 새 데이터 수집 및 모델 실행과는 무관.
## QA 및 증거
`qa/test_v59.py` 실제 browser 320/360/390/1440 UI, localStorage 저장/복원 삭제, 실제 clipboard/CSV, 선택 동기, 실제 fitting JPEG 확인, 외부 요청 없음, keyboard/빈 예산 검사. 테스트는 공식 Chrome for Testing 131.0.6778.85 로컬 경로 필요(스크립트 BIN). 전체 소스 ZIP의 `qa/` 및 [직접 검수 기록](qa-report.json) 실제 화면 증거. 공식 경쟁 점수는 실제 제출 후만 판정하며 보장하지 않습니다.
- [모바일 첫 화면](qa-mobile-390.png)
- [결제 전 두 질문 비교](qa-compare-390.png)
- [질문 변화 사례](qa-case-390.png)
- [실제 이미지 시험](qa-proof-390.png)
- [PC 화면](qa-desktop-1440.png)

[실제 검수 및 변경 보고](V59_REPORT.md) · [배포용 정확 정적 파일](ip-eoboa-v59-release.zip). SHA256: 5814cf5b69a6d5891beb3c8f18648f9e42439e823922f7530c1689bb938408d6.
