#!/usr/bin/env python3
"""Build a tiny purpose-specific site from the official GenRank API, or an explicit synthetic fixture."""
import argparse, datetime, hashlib, html, json, os, pathlib, shutil, sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from urllib.parse import quote, urlencode
from insight import markup, evidence
from lab import landing
from historical import public_observation, prior_snapshot
ROOT=pathlib.Path(__file__).resolve().parent
BASE="https://www.genrank.com/api/v2"
WEB="https://www.genrank.com/ko-kr"
CONFIG=json.loads((ROOT/"src/config.json").read_text())
ESC=lambda x:html.escape(str(x),quote=True)

class ApiClient:
    def __init__(self,key,cache=ROOT/".cache"):
        if not key or not key.startswith("grk_"): raise ValueError("GENRANK_API_KEY missing or invalid")
        self.key=key;self.cache=cache;self.cache.mkdir(exist_ok=True)
    def get(self,path,**params):
        url=BASE+path+"?"+urlencode({"language":"ko",**params})
        loc=self.cache/(hashlib.sha256(url.encode()).hexdigest()+".json")
        old=json.loads(loc.read_text()) if loc.exists() else {}
        headers={"Authorization":"Bearer "+self.key,"User-Agent":"BlindBrewLab/1.0"}
        if old.get("etag"):headers["If-None-Match"]=old["etag"]
        try:
            with urlopen(Request(url,headers=headers),timeout=12) as res:
                data=json.loads(res.read())
                if res.headers.get("X-GenRank-Stale"):
                    raise RuntimeError("GenRank returned stale data. Refresh later; no synthetic fallback.")
                loc.write_text(json.dumps({"etag":res.headers.get("ETag"),"data":data},ensure_ascii=False))
                return data
        except HTTPError as e:
            if e.code==304 and "data" in old:return old["data"]
            wait=e.headers.get("Retry-After","")
            raise RuntimeError(f"API HTTP {e.code}; retry after {wait or 'checking account and time'}") from None
        except URLError:raise RuntimeError("API network unavailable. Refresh later.") from None

def normalize(results,week,mode):
    questions=[];entities={};version=None
    for r in results:
        q=r["question"];slug=q["slug"]
        if q.get("status")!="active":continue
        if r.get("week_start")!=week:raise ValueError("Mixed measurement weeks prohibited")
        if version and version!=r["methodology_version"]:raise ValueError("Mixed methodology prohibited")
        version=r["methodology_version"]
        models={str(m["model_id"]):m["name"] for m in r["models"]}
        cells={}
        for res in r["responses"]:
            if res.get("status")!="ok" or res.get("week_start")!=week:continue
            mid=str(res["model_id"])
            if mid not in models:continue
            found=cells.setdefault(mid,set())
            for e in res.get("entities",[]):
                if e.get("role")!="answer":continue
                eid=str(e["id"]);entity={"id":eid,"slug":e["slug"],"name":e["name"]}
                if eid in entities and entities[eid]!=entity:raise ValueError("Conflicting entity identity")
                entities[eid]=entity;found.add(eid)
        questions.append({"slug":slug,"text":q["text"],"models":[{"id":mid,"name":models[mid],"entities":sorted(es)} for mid,es in sorted(cells.items())]})
    if not questions:raise ValueError("No active measured questions")
    return {"mode":mode,"week":week,"methodology":version,"questions":questions,"entities":sorted(entities.values(),key=lambda e:e["name"]),"generated_at":datetime.datetime.now(datetime.timezone.utc).isoformat()}

def load_live(client):
    runs=client.get("/runs",weeks=4)["runs"]
    complete=sorted(r["week_start"] for r in runs if r["status"]=="completed" and r.get("scope")=="national" and r.get("language")=="ko")
    if not complete:raise RuntimeError("No completed Korean national measurement")
    week=complete[-1]
    results=[client.get("/questions/"+quote(q["slug"],safe="")+"/results",week=week) for q in CONFIG]
    data=normalize(results,week,"live")
    data["api_previous"]=prior_snapshot(client,data,results,complete)
    return data

def demo():
    # No GenRank values in fixture. Fictional names, deliberately different mentions,
    # useful for testing subset optimization. Each simulated surface's labels are synthetic.
    names=["가상 새벽 원두","가상 달빛 블렌드","가상 마루 원두","가상 여울 원두","가상 모래 로스트","가상 온기 원두"]
    es=[{"id":"mock-"+str(i),"slug":"mock-"+str(i),"name":name,"role":"answer"} for i,name in enumerate(names)]
    qs=[]
    choices=[[[0,1],[0,1],[0,1],[0,1],[0,2],[2,4]],[[0,1],[0,1],[0,1],[3],[3,5],[3,5]],[[0,1],[0],[0,1],[0],[0,4],[0,1]],[[2,3],[2],[3],[2,5],[2,3],[5]],[[1,4],[1],[1,4],[4],[4,5],[5]],[[3,5],[3],[5],[3,4],[5],[4]],[[4],[4,5],[4],[5],[4],[5]]]
    for n,q in enumerate(CONFIG):
        qs.append({"question":{"slug":q["slug"],"text":"가상 질문: "+q["label"],"status":"active"},"week_start":"2026-12-27","methodology_version":"synthetic","models":[{"model_id":str(i),"name":"가상 AI "+str(i+1)} for i in range(6)],"responses":[{"model_id":str(i),"week_start":"2026-12-27","status":"ok","entities":[es[k] for k in row]} for i,row in enumerate(choices[n])]})
    return normalize(qs,"2026-12-27","demo")

def safe_json(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c").replace(">","\\u003e").replace("&","\\u0026")

def asset(name):
    """Content-address asset URLs so old browser/CDN cache cannot mix releases."""
    return name+"?v="+hashlib.sha256((ROOT/"src"/name).read_bytes()).hexdigest()[:12]

def page(title,description,body,prefix="",demo_mode=False,script=""):
    return f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>{ESC(title)} · 한잔판정</title><meta name="description" content="{ESC(description)}"><meta property="og:title" content="{ESC(title)} · 한잔판정"><meta property="og:description" content="{ESC(description)}"><meta property="og:image" content="{prefix}share.png">
{"<meta name='robots' content='noindex,nofollow'>" if demo_mode else ""}
<link rel="stylesheet" href="{prefix}{asset("style.css")}"></head><body><header><a class="logo" href="{prefix}index.html">한잔판정<i> .</i></a><span class="edition">BLIND BREW LAB</span></header>{body}<footer><span>한잔판정 · 이름보다 실제 한 잔.</span><span>출처: <a href="{WEB}/c/products-food-coffee" rel="noopener">GenRank.com</a> | 독립 비교 실험 도구</span></footer>{script}</body></html>'''
def source(kind,slug):
    return WEB+"/"+kind+"/"+quote(slug,safe="")
def build(data,out):
    out.mkdir(parents=True,exist_ok=True)
    data=dict(data)
    if data["mode"]=="live":
        data["public_rank_history"]=public_observation(data)
        data.setdefault("api_previous",{"kind":"official_api_previous_week","slug":"food-coffee-best-bean-coffee","status":"unavailable","reason":"이전 주 API 원본 미확보 (공식 공개 에디션 순위 별도 확인)"})
    demo_mode=data["mode"]=="demo"
    for n in ["style.css","app.js","logic.js","v2.js","lab.js","lab.css","lab_logic.js","group_logic.js","ballot.js","share.png"]:shutil.copyfile(ROOT/"src"/n,out/n)
    stamp=("가상 데이터 · 실제 API 미연계" if demo_mode else f"측정 주 {data['week']} · GenRank.com {data['methodology']}")
    question_links="".join(f'<li><a href="questions/{ESC(q["slug"])}/index.html">{ESC(q["text"])}</a> <small>{len(q["models"])}개 응답</small></li>' for q in data["questions"])
    body=landing(data)
    scripts=f'<script type="application/json" id="dataset">{safe_json(data)}</script><script src="{asset("lab_logic.js")}"></script><script src="{asset("group_logic.js")}"></script><script src="{asset("lab.js")}"></script>'
    home=page("블라인드 커피 입맛 실험실","GenRank AI 언급 가설을 봉인하고 두 잔을 블라인드로 직접 비교한 뒤 다음 입맛 실험을 설계합니다.",body,demo_mode=demo_mode,script=scripts)
    home=home.replace("</head>",f'<link rel="stylesheet" href="{asset("lab.css")}"></head>')
    (out/"index.html").write_text(home)
    participant=page("모임 익명 투표","한잔판정 블라인드 모임 참가자용 A/B 투표 카드",'<main class="lab-shell participant-shell" id="participant"><h1>참가 링크 확인 중</h1><p>진행자가 보낸 링크로 익명 A/B 투표 카드를 사용할 수 있습니다.</p></main>',demo_mode=True,script=f'<script src="{asset("group_logic.js")}"></script><script src="{asset("ballot.js")}"></script>')
    participant=participant.replace("</head>",f'<link rel="stylesheet" href="{asset("lab.css")}"></head>')
    (out/"ballot.html").write_text(participant)

    for q in data["questions"]:
        folder=out/"questions"/q["slug"];folder.mkdir(parents=True,exist_ok=True)
        title=q["text"]
        content=f'<main class="detail"><p class="eyebrow">{ESC(stamp)}</p><h1>{ESC(title)}</h1><p>한잔판정은 이 질문의 응답들을 같은 형식의 샘플 후보를 고르는 실험의 입력으로만 사용합니다.</p>'
        if not demo_mode:content+=f'<p><a href="{source("q",q["slug"])}">출처: GenRank.com 질문 원문</a></p>'
        ev=evidence(data,q); content+=f'<p>정상 응답 모델: {len(q["models"])}개 · 후보 {ev["total"]}개 중 {ev["single"]}개가 한 모델에만 등장 · 전체 공통 후보 {ev["common"]}개. AI 언급은 맛이나 품질을 보증하지 않습니다.</p>'
        content+='<a class="button" href="../../index.html">비교 실험 만들기</a></main>'
        (folder/"index.html").write_text(page(title,title+" 블라인드 실험 근거",content,"../../",demo_mode))
    # Live brand pages only for entities that appear in this narrow set. The page contains
    # a method explanation and links, not another ranking or full raw data dump.
    for e in data["entities"]:
        slug=e["slug"]
        if len(slug)>180 or not slug or slug in (".","..") or "/" in slug or "\\" in slug:continue
        folder=out/"brands"/slug;folder.mkdir(parents=True,exist_ok=True)
        qs=[q for q in data["questions"] if any(e["id"] in m["entities"] for m in q["models"])]
        body=f'<main class="detail"><p class="eyebrow">{ESC(stamp)}</p><h1>{ESC(e["name"])}</h1><p>실험 후보의 언급 근거. 실제 품질이나 구입 가능 여부는 평가에서 확인합니다.</p>'
        if not demo_mode:body+=f'<a href="{source("e",slug)}">출처: GenRank.com 브랜드 원문</a>'
        body+='<ul>'+''.join(f'<li><a href="../../questions/{ESC(q["slug"])}/index.html">{ESC(q["text"])}</a></li>' for q in qs)+'</ul><a class="button" href="../../index.html">실험으로 돌아가기</a></main>'
        (folder/"index.html").write_text(page(e["name"]+" | 비교 실험 근거","실험 후보에 연결된 질문과 근거",body,"../../",demo_mode))
    if demo_mode:(out/"robots.txt").write_text("User-agent: *\nDisallow: /\n")
    else:
        (out/"robots.txt").write_text("User-agent: *\nAllow: /\n")
    print(f"Built {data['mode']} | {data['week']} | {len(data['questions'])} questions, {len(data['entities'])} candidate names")
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--demo",action="store_true");ap.add_argument("--out",default="dist")
    args=ap.parse_args();out=ROOT/args.out
    try:
        data=demo() if args.demo else load_live(ApiClient(os.environ.get("GENRANK_API_KEY")))
        # Clear generated output only when inside this project and name explicitly allowed.
        if out.resolve().parent!=ROOT or out.name not in ("dist","demo_dist"):raise ValueError("Use dist or demo_dist")
        if out.exists():shutil.rmtree(out)
        build(data,out)
    except (ValueError,RuntimeError,KeyError) as e:
        sys.exit(str(e))
