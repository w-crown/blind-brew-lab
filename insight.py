"""Static evidence: only normalized question/model/entity membership, never inferred taste."""
import html, json, datetime
from urllib.parse import quote
ESC=lambda x:html.escape(str(x),quote=True)
WEB="https://www.genrank.com/ko-kr"
def evidence(data,q):
    ents={e["id"]:e for e in data["entities"]}; cells={}
    models=[m["id"] for m in q["models"]]; names={m["id"]:m["name"] for m in q["models"]}
    for m in q["models"]:
        for eid in set(m["entities"]):
            if eid in ents:cells.setdefault(eid,set()).add(m["id"])
    ranked=sorted(cells,key=lambda e:(-len(cells[e]),ents[e]["name"],e))
    top=ranked[:3]
    union=lambda ids:set().union(*(cells[e] for e in ids))
    baseline=union(top); missed=set(models)-baseline
    best=None
    if len(top)==3:
        for drop in top:
            for add in ranked[3:]:
                nxt=[e for e in top if e!=drop]+[add]; now=union(nxt)
                if len(now)<=len(baseline):continue
                key=(-len(now),-len(cells[add]&missed),ents[add]["name"],ents[drop]["name"],add,drop)
                if best is None or key<best[0]:best=(key,drop,add,nxt,now)
    return {"slug":q["slug"],"text":q["text"],"total":len(cells),"single":sum(len(v)==1 for v in cells.values()),"common":sum(len(v)==len(models) for v in cells.values()),"models":models,"names":names,"members":{e:sorted(s) for e,s in cells.items()},"top":top,"base":len(baseline),"missed":sorted(missed),"swap":None if not best else {"drop":best[1],"add":best[2],"items":best[3],"covered":len(best[4])}}
def entitylink(e):
    return f'<a href="brands/{quote(e["slug"],safe="")}/index.html">{ESC(e["name"])}</a>'
def markup(data,default):
    e= evidence(data,default); ent={x["id"]:x for x in data["entities"]}; demo=data["mode"]!="live"
    label="가상 데이터 · 기능 예시" if demo else f'{data["week"]} 측정 · GenRank {data["methodology"]}'
    top=", ".join(ent[x]["name"] for x in e["top"])
    missed=", ".join(e["names"][m] for m in e["missed"])
    swap=e["swap"]
    swaptext=(f'{entitylink(ent[swap["drop"]])} 대신 {entitylink(ent[swap["add"]])}로 바꾸면 {e["base"]}/{len(e["models"])} → {swap["covered"]}/{len(e["models"])}개 모델 언급을 포함합니다.' if swap else '현재 상위 세 후보보다 모델 범위를 늘리는 단일 교체는 없습니다. 다른 질문을 확인해 보세요.')
    rows=""
    for x in dict.fromkeys(e["top"]+([swap["add"]] if swap else [])):
        dots="".join(f'<td class="{"hit" if m in e["members"][x] else "miss"}"><span aria-label="{"언급" if m in e["members"][x] else "미언급"}">{"●" if m in e["members"][x] else "·"}</span></td>' for m in e["models"])
        rows+=f'<tr><th scope="row">{entitylink(ent[x])}</th>{dots}</tr>'
    headers="".join(f'<th scope="col">{ESC(e["names"][m])}</th>' for m in e["models"])
    mobile_ids=list(dict.fromkeys(e["top"]+([swap["add"]] if swap else [])))
    mobile_legend="".join(f'<li><b>{chr(65+i)}</b> {entitylink(ent[x])}</li>' for i,x in enumerate(mobile_ids))
    mobile_headers="".join(f'<th scope="col">{chr(65+i)}</th>' for i in range(len(mobile_ids)))
    mobile_rows=""
    for m in e["models"]:
        mobile_dots="".join(f'<td class="{"hit" if m in e["members"][x] else "miss"}"><span aria-label="{"언급" if m in e["members"][x] else "미언급"}">{"●" if m in e["members"][x] else "·"}</span></td>' for x in mobile_ids)
        mobile_rows+=f'<tr><th scope="row">{ESC(e["names"][m])}</th>{mobile_dots}</tr>'
    mobile_table=f'<div class="mobile-evidence"><ul class="matrix-legend">{mobile_legend}</ul><table class="mobile-evidence-table"><caption>실제 AI 모델별 포함 여부</caption><thead><tr><th scope="col">모델</th>{mobile_headers}</tr></thead><tbody>{mobile_rows}</tbody></table></div>'

    # Content is useful even if script fails to load.
    return f'''<section class="v2-intro" id="discover">
    <div class="intro-copy"><p class="eyebrow">금요일 커피 모임 · 주문하기 전</p><h1>AI가 놓친 한 잔을<br>직접 시험해 보세요.</h1><p class="lead">홈카페 모임 진행자와 소규모 카페 테스터를 위한 비교 실험 준비 도구. 검색을 반복하는 대신 놓친 후보까지 확인하고, 실제 준비 가능한 커피로 이름을 가린 시음표를 만드세요.</p><a class="button primary" href="#setup" id="begin">원두 비교 바로 시작 <span aria-hidden="true">↗</span></a></div>
    <div class="discovery-card" id="insight-card">
      <p class="eyebrow">{ESC(label)}</p><h2>이번 주 발견 · {ESC(e["text"])}</h2>
      <div class="insight-metric"><strong>{e["single"]}<small>/{e["total"]}</small></strong><div>후보가 한 모델에만 등장<br><b>전체 공통 후보 {e["common"]}개</b></div></div>
      <p>단순 언급 상위 {len(e["top"])}종은 <b>{e["base"]}/{len(e["models"])}개 모델</b>을 포함합니다. {"놓친 모델: "+ESC(missed) if missed else "모든 모델을 포함합니다."}</p>
      <p class="swap">{swaptext}</p><p class="fine">후보는 GenRank의 엔티티 기준입니다. 제품·원산지·브랜드가 섞일 수 있으며 언급은 맛·품질·구매 가능성의 판단이 아닙니다.</p>
      <div class="card-links"><a href="#evidence" class="light-link">어떤 AI가 언급했는지 보기 ↓</a><a href="{WEB}/q/{quote(e["slug"],safe="")}" target="_blank" rel="noopener">출처: GenRank.com</a></div>
    </div></section>
    <section id="evidence" class="evidence"><div class="section-head"><div><p class="eyebrow">ANSWER EVIDENCE / 질문별 확인</p><h2>후보를 고르기 전에, 근거부터</h2></div><span class="pill">● 언급 · 미언급</span></div>
    <label for="insight-question" class="fine">관심 질문</label><select id="insight-question">{"".join(f'<option value="{ESC(q["slug"])}"{" selected" if q["slug"]==e["slug"] else ""}>{ESC(q["text"])}</option>' for q in data["questions"])}</select>
    <div id="evidence-content"><p><b>기준:</b> 언급 수 내림차순, 동률은 후보명·ID 순. {ESC(top)}.</p><div class="matrix-wrap"><table class="model-matrix"><caption>상위 후보와 교체 후보의 실제 모델별 포함 여부</caption><thead><tr><th scope="col">후보</th>{headers}</tr></thead><tbody>{rows}</tbody></table></div>{mobile_table}<p class="fine">응답 셀: {len(e["models"])}개 정상 응답 모델. 각 모델에서 후보를 한 번만 계산합니다. 미언급은 반대 의견이 아니며, 교체는 구매·가격·맛과 무관한 비교 설계입니다.</p></div>
    <button type="button" id="use-insight" class="button">이 근거로 비교 후보 준비</button></section>
    <section id="history" class="history"><div class="section-head"><div><p class="eyebrow">MY LAB / 내 비교 기록</p><h2>지난 실험 이어 보기</h2></div><button id="clear-history" type="button" class="alt" hidden>기록 모두 삭제</button></div><div id="saved-sessions"><p class="muted">아직 저장한 기록이 없습니다. 비교 계획과 평가 결과는 원할 때만 이 기기에 저장하세요.</p></div><p class="fine">계정 없음 · 이 브라우저에만 저장 · 다른 기기와 동기화되지 않음. 실제 측정 주차가 다른 저장 기록이 있을 때만 주간 차이를 비교합니다.</p></section>'''
