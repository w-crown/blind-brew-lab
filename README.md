# 입어봐 V6.1 — 정확한 치수와 빅사이즈
입어봐 V6.1 소스 공개판. 기존 V6/V5.9는 커밋 이력에 보존되어 있습니다. 과거 저장소 이름과 커피 코드가 남아 있더라도 이 앱의 실행 경로는 이 폴더의 index.html, logic.js, app.js, style.css입니다.

## 실행·검증
이 폴더에서 `python -m http.server 8080 --bind 127.0.0.1` 실행 후 http://127.0.0.1:8080/ 접속. 설치·키·외부 API 이용 없이 계산합니다.
- `node qa/test_size_logic.js`: 8개 공식 표, 범위 경계·품절·부분 치수·3개 가격 변경.
- Python Playwright 및 공식 Chrome for Testing headless shell 설치 후 `CHROME_HEADLESS=/path/to/chrome-headless-shell python qa/test_v61.py`: 320/360/390/1440 실제 브라우저 검수와 7개 가이드. Windows PowerShell에서는 환경 변수를 해당 브라우저 경로로 지정.
- `python tools/build_guides.py`: 오프라인 7개 안내 페이지와 cache-busting build, Pillow/Noto Sans CJK/Node 필요.
- 원본 실제 GenRank 2026-12-27 측정 에디션 API 3회 검증 결과 보존. 공식 GET /runs?language=ko&scope=national&weeks=4 및 /questions/{slug}/results?language=ko&week=2026-12-27 (clothing-brands-everyday-wear-ko, fashion-casual-transactional-general). 이번 업데이트에 새 API 호출 없음.
- 상품별 공식 신체 치수표 8개와 5XL–6XL의 별도 옷 실측 참고. 신체 둘레는 실제 의류 단면과 별개. 알려진 표 범위에서만 추천 후보를 표시, 경계 중복 복수 후보, 일부 입력은 부분 일치, 품절 관측품 제외, 확인 없는 크기·맞음새·현재 재고 보장하지 않음.
- 5XL/6XL은 선택 가능한 조건이나 현재 코디 카탈로그 표기 검증 범위 밖이라 확인 상품이 없을 수 있습니다. 별도 공식 실측 상품은 GenRank 측정 브랜드 밖이며 코디 구매가 및 추천에 합치지 않습니다.
- 입력 신체 치수/cm와 사진은 외부 전송·기기 저장·CSV/복사에서 제외합니다. 명시 선택한 선호 사이즈·카탈로그 상품과 옵션만 저장. 구매 계획 복원에 신체 치수는 복원되지 않습니다.
- 이전 실제 외부 합성 1회 원본 720×1456 JPEG 보존. 공개 방문자 파일 실생성 또는 사진 신체 측정은 제공하지 않습니다.
- 검수 결과는 전체 [소스+QA ZIP](ip-eoboa-v61-source-and-qa.zip), [정확 실행 ZIP](ip-eoboa-v61-release.zip), [검수 보고서](V61_AUDIT.md) 및 [자동 검수 결과](qa-report.json)에 포함됩니다.

## 실제 화면 증거
![모바일 첫 화면](qa-mobile-390.png)
![3XL 공식 신체표/품절](qa-big-size-390.png)
![5XL–6XL 옷 단면 참고](qa-5xl-390.png)
![여성 신체 치수](qa-woman-measure-390.png)
![PC 화면](qa-desktop-1440.png)

정확 배포 ZIP SHA256: `420ef8fdd63bed136606a63c70ab753bffecb616c5f400482281031241f6737e`.
