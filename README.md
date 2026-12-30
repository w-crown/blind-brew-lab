# 입어봐 V6
현재 입어봐 V6 소스입니다. 2026-12-30 17:33 KST V5.9 이전 상태는 커밋 이력에 보존되어 있습니다.  
현재 패션 앱 진입 파일은 이 폴더의 `index.html`입니다. 과거 공개 저장소 이름(blind-brew-lab)은 커피 프로젝트 이름이 남아 있고 기존 `src/`, `tests/`, `generate.py`, `historical.py`, `lab.py`, `insight.py`는 이 패션 앱의 실행 경로가 아닙니다. 현재 루트 index.html에서 실행할 수 있습니다. 완전 배포판: [release ZIP](ip-eoboa-v6-release.zip) · 전체 소스·검수: [source and QA ZIP](ip-eoboa-v6-source-and-qa.zip).

## 재현
- Windows/Linux: 이 폴더를 압축 해제한 뒤 `python -m http.server 8080 --bind 127.0.0.1`, 브라우저 `http://127.0.0.1:8080/` 로 접속.
- 다른 서버, 키 또는 네트워크 요청이 필요하지 않습니다. 판매처 원문을 직접 누를 때만 외부 사이트로 이동합니다.
- `node qa/test_logic.js` 단위 검증. Python + Playwright와 Chrome for Testing 공식 headless shell을 설치한 뒤 `python qa/test_v6.py` 실행(로컬 browser executable 경로는 테스트 상단 참조).
- `python tools/build_guides.py`: 실제 확인 집계·상품별 근거로 7개 가이드/OG 이미지, sitemap, cache version 생성(오프라인). Pillow, Node, Noto Sans CJK 필요.
- 실제 공식 GenRank GET 경로: /questions/{slug}/results?language=ko&week=2026-12-27 (clothing-brands-everyday-wear-ko, fashion-casual-transactional-general). 원본 집계 `api-verification.json` 보존, 2개 질문 각 6개 정상 모델. 이 작업에서는 API 재호출하지 않았습니다.
- V6은 기존 23개 상품 기록을 보존하며 판매종료 1개와 색 옵션 불일치 1개를 추천에서 제외하여 현재 21개 참고 후보. 상품명/원문 확인일과 기준가 관측은 구별하고 현재 결제가격·재고·배송비는 원문 확인 필요.
- 실제 외부 AI 가상피팅 합성 1회 시험 결과 파일 보존(720×1456); 방문자 사진에 실생성 기능이 있는 것은 아님. 사용자 사진은 로컬에서 색 추출만. 사진 및 직접 입력 URL은 저장하지 않음. 선택한 색, 사이즈, SKU 등 구매 계획 저장은 사용자 선택 시에만.
- V6 결과는 기존 V5.9 영상과 다릅니다. 최신 사이트와 시연은 대회 작품 페이지에 연결합니다.

## 검수
`qa/report.json`, 320/360/390/1440 실제 브라우저 사진, `qa/test_v6.py` 및 `qa/test_logic.js`. 자동 QA이며 독립 실사용자 검증은 아닙니다.

## 검수 파일
[검수 보고서](V6_AUDIT.md) · [자동 QA 결과](qa-report.json)

![390px 모바일](qa-mobile-390.png)
![390px 실제 비교](qa-compare-390.png)
![390px 질문 변화 사례](qa-case-390.png)
![1440px 데스크톱](qa-desktop-1440.png)

정확 배포 ZIP SHA256: `e54521318e7b8b03e9eb114769e06152f2fefe44ddd879e0e91a2f87a0bf30b0`.
