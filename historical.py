"""Only narrow actual evidence. Never equate edition ranks with weekly counts."""
import datetime as dt, json, pathlib
from urllib.parse import quote
ROOT=pathlib.Path(__file__).resolve().parent
SLUG="food-coffee-best-bean-coffee"
def public_observation(data):
    if data.get("mode")!="live":return None
    t=json.loads((ROOT/"src/public_rank_history.json").read_text())
    q=next((q for q in data["questions"] if q["slug"]==t["slug"]),None)
    if not q:return None
    # Match exact entity ID & slug in the current data, not similar spelling.
    known={e["id"]:e["slug"] for e in data["entities"]}
    allowed=set(x for m in q["models"] for x in m["entities"])
    rows=[x for x in t["observations"] if known.get(x["id"])==x["slug"] and x["id"] in allowed]
    return {**t,"observations":rows,"current":t["latest_week"]==data["week"]}

def raw_cells(r,week):
    models={str(x["model_id"]):x["name"] for x in r["models"]}
    cells={}
    for x in r["responses"]:
        uid=str(x["model_id"])
        if uid not in models or uid in cells or x.get("status")!="ok" or x.get("week_start")!=week:
            raise ValueError("Normal response panel not exactly one response per model.")
        cells[uid]=set(str(e["id"]) for e in x.get("entities",[]) if e.get("role")=="answer")
    if set(cells)!=set(models) or len(cells)<2:raise ValueError("Incomplete panel.")
    return models,cells

def prior_snapshot(client,data,results,complete):
    status={"kind":"official_api_previous_week","slug":SLUG,"current_week":data["week"],"status":"unavailable"}
    if data["mode"]!="live":return status
    try:
        week=data["week"];prev=(dt.date.fromisoformat(week)-dt.timedelta(days=7)).isoformat()
        if prev not in complete:return {**status,"reason":"이전 완료 측정 주 미확인"}
        current=next(r for r in results if r["question"]["slug"]==SLUG)
        earlier=client.get("/questions/"+quote(SLUG,safe="")+"/results",week=prev)
        expected=current["question"]
        if earlier["week_start"]!=prev or earlier["question"].get("slug")!=SLUG or earlier["question"].get("text")!=expected.get("text") or earlier["question"].get("status")!="active":
            return {**status,"reason":"동일 질문 및 이전 측정 주 검증 불가"}
        if earlier["methodology_version"]!=data["methodology"]:
            return {**status,"reason":"이전 주와 방법론 버전 불일치","previous_week":prev}
        curmodels,cur=raw_cells(current,week);oldmodels,old=raw_cells(earlier,prev)
        if curmodels!=oldmodels:return {**status,"reason":"정상 응답 모델 패널 불일치","previous_week":prev}
        # Only current question candidates; no full earlier answer text, no old index redistribution.
        candidates=set().union(*cur.values())
        return {**status,"status":"verified","previous_week":prev,"methodology":data["methodology"],"denominator":len(cur),"model_ids":sorted(cur),"counts":[{"id":e,"previous":sum(e in v for v in old.values()),"current":sum(e in v for v in cur.values())} for e in sorted(candidates)]}
    except (RuntimeError,ValueError,KeyError,TypeError,StopIteration):
        return {**status,"reason":"이전 주 API 응답 미확인 또는 검증 실패"}
