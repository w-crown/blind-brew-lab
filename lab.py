"""Indexable V3 landing. The user starts a test, not a leaderboard."""
from html import escape as E
from urllib.parse import quote
def landing(data):
    q=next((x for x in data["questions"] if x["slug"]=="food-coffee-best-bean-coffee"),data["questions"][0])
    entries={e["id"]:e for e in data["entities"]}
    counts={}
    for m in q["models"]:
        for i in set(m["entities"]):counts[i]=counts.get(i,0)+1
    top=sorted(counts,key=lambda i:(-counts[i],entries[i]["name"],i))
    n=len(q["models"])
    toptext=(f'{E(entries[top[0]]["name"])} · {counts[top[0]]}/{n}개 모델에서 언급' if top else "현재 정상 후보 없음")
    # Static example is labeled as a model mention, not a recommendation or taste.
    src=f'https://www.genrank.com/ko-kr/q/{quote(q["slug"],safe="")}'
    links="".join(f'<li><a href="questions/{quote(x["slug"],safe="")}/index.html">{E(x["text"])}</a></li>' for x in data["questions"])
    trend_note=""
    observed=data.get("public_rank_history")
    if observed and observed.get("current") and any(x.get("slug")=="인도네시아-만델링" for x in observed.get("observations",[])):
        trend_note='<p class="replay-note">실제 순위 변화까지: 만델링 12/20 7위 → 12/27 2위(공개 질문 에디션). 다음 비교의 관측 근거로 사용합니다.</p>'
    stamp="가상 테스트 데이터" if data["mode"]!="live" else f'실제 GenRank 측정 {E(data["week"])} · 방법론 {E(str(data["methodology"]))}'
    return f'''<main class="lab-shell">
      <section id="home" class="lab-home">
       <div class="lab-copy"><p class="kicker">BLIND CUP CLUB / 실험 노트</p><h1>다음 커피 모임,<br>AI 추천부터<br><em>시험해 보세요.</em></h1><p class="home-lead">주문 전 두 후보를 고르고 이름을 가려 한 잔씩 비교하세요. 이번 모임의 선택이 AI 언급 기준과 다르면, 다음 모임에 검증할 상대가 바뀝니다.</p><div class="home-actions"><button id="start-real" class="cta">모임 시작 <span>↗</span></button><button id="start-demo" class="ghost">한 번에 예시 보기</button></div><p class="replay-note">예시: 실제 GenRank 후보 + 설명용 2표 · 실제 시음 결과 아님</p>{trend_note}<div class="minor-actions"><button id="start-personal" class="quiet">혼자 비교하기</button><button id="start-practice" class="quiet">직접 예시 투표</button></div><p class="smallprint">2–6인 모임 · 2잔 비교 · 계정 없이 진행</p></div>
       <div class="packet" aria-label="블라인드 실험 카드 예시"><div class="packet-top"><span>BLIND TEST</span><span>01 — 02</span></div><div class="cup-grid"><div class="cup"><span>A</span><i></i><b>01</b></div><div class="cup"><span>B</span><i></i><b>02</b></div></div><div class="seal-stripe"><span>예측 봉인</span><strong>RESULT SEALED</strong><span>🔒</span></div><div class="packet-bottom"><b>마시기 전에는 가설을 고정하고,<br>평가 후에 결과를 개봉합니다.</b></div></div>
       <div class="live-strip"><span class="status-dot"></span><b>{stamp}</b> <a href="{src}" target="_blank" rel="noopener">출처: GenRank.com ↗</a><span id="freshness">마지막 성공 공개 데이터</span></div>
       <section class="home-return" id="return-panel"><p class="kicker">NEXT TEST / 나의 입맛 실험</p><h2>아직 첫 잔을 기록하지 않았습니다.</h2><p>실제 평가를 저장하면 다음번에 가장 최근의 내 선택을 새로운 후보와 비교할 수 있습니다. 기기에서만 저장하며 언제든 삭제할 수 있습니다.</p></section>
       <details class="source-fold"><summary>실험 원리와 실제 AI 데이터 근거</summary><p>언급 수가 많은 후보를 'AI 기준 가설'로 설정합니다. 추천 품질·맛·안전을 예측하는 점수가 아닙니다. 비교할 두 후보의 정확한 실물과 동일 형식을 직접 확인한 뒤 같은 조건에서 마십니다.</p><p>이 질문의 실제 예: {E(q["text"])} · {toptext}. <a href="{src}" target="_blank" rel="noopener">GenRank 질문 원문</a></p><ul>{links}</ul><p>AI 언급 자료는 정상 응답 모델별 엔티티 등장 여부이며 원문 전체를 저장하지 않습니다.</p></details>
      </section>
      <section id="workbench" hidden aria-live="polite"></section>
      <noscript><p>실험 카드, 익명 투표, 로컬 기록은 JavaScript가 필요합니다. 위 근거 링크는 그대로 사용할 수 있습니다.</p></noscript>
      </main>'''
