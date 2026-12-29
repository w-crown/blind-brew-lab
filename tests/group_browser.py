from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from concurrent.futures import ThreadPoolExecutor
import threading,json,base64,hashlib,csv
ROOT=Path(__file__).resolve().parents[1];QA=ROOT/'qa';QA.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_port}';BIN=ROOT.parent/'genrank_live_capture/runtime/chrome-headless-shell-linux64/chrome-headless-shell'
def shot(p,w,n,loc=None):
 if loc:p.locator(loc).scroll_into_view_if_needed()
 p.wait_for_timeout(100)
 assert p.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),(w,n)
 p.screenshot(path=str(QA/f'g{w}_{n}.png'),animations='disabled')
def decode(v):return json.loads(base64.urlsafe_b64decode(v+'='*(-len(v)%4)))
def encode(v):return base64.urlsafe_b64encode(json.dumps(v,separators=(',',':')).encode()).decode().rstrip('=')
def scenario(w,h,tie=False):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=str(BIN),args=['--no-sandbox'])
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=w<700,accept_downloads=True);org=c.new_page();errors=[];org.on('pageerror',lambda e:errors.append(str(e)))
  org.goto(URL);org.wait_for_load_state('networkidle');org.locator('#start-practice').click();org.locator('#session-type').select_option('group');org.locator('#seat-count').select_option('2')
  shot(org,w,'setup','#seat-wrap');org.locator('#available').check();org.get_by_role('button',name='가설 봉인하고 라벨 만들기').click()
  org.locator('.private-map summary').click()
  names=org.locator('.private-map .source-row b').all_text_contents()
  wanted=next(x[0] for x in names if '502커피로스터스' in x)
  shot(org,w,'sealed','.sealed-ticket');org.get_by_role('button',name='모임 참가 링크 만들기').click()
  urls=org.locator('.seat-card input').evaluate_all('xs=>xs.map(x=>x.value)')
  assert len(urls)==2 and urls[0]!=urls[1]
  assert org.get_by_role('button',name='투표 마감 · 결과 개봉').is_disabled()
  shot(org,w,'invite','#group-progress')
  codes=[]
  for i,url in enumerate(urls):
   cc=b.new_context(viewport={'width':[320,390][i],'height':[740,844][i]},is_mobile=True,has_touch=True);ph=cc.new_page();ph.on('pageerror',lambda e:errors.append(str(e)))
   ph.goto(url);ph.wait_for_load_state('networkidle')
   payload=decode(url.split('#vote=')[1]);assert set(payload)=={'v','session','token','seat','example'} and payload['seat']==i+1 and payload['example']
   assert 'Brazil Cerrado' not in ph.content() and '502커피로스터스' not in ph.content() and 'dataset' not in ph.content()
   ph.get_by_role('button',name='익명 투표 코드 만들기').click();assert '입력하세요' in ph.locator('#participant-error').inner_text()
   pick=wanted if not tie or i==0 else ('B' if wanted=='A' else 'A')
   ph.locator(f'.vote-option[data-value="{pick}"]').click();ph.get_by_role('button',name='높음',exact=True).click()
   shot(ph,w,f'phone{i+1}_vote')
   ph.get_by_role('button',name='익명 투표 코드 만들기').click()
   code=ph.locator('#vote-code').input_value()
   assert set(decode(code))=={'v','session','token','seat','example','choice','confidence'}
   assert decode(code)['choice']==pick;codes.append(code);shot(ph,w,f'phone{i+1}_code');cc.close()
  org.locator('#import-code').fill(codes[0]);org.get_by_role('button',name='익명 투표 코드 수합').click();assert org.locator('#group-progress strong').inner_text()=='1/2'
  wrong=decode(codes[1]);wrong['session']='a'*32
  org.locator('#import-code').fill(codes[0]+'\n'+encode(wrong));org.get_by_role('button',name='익명 투표 코드 수합').click()
  assert '이미 수합한' in org.locator('#import-status').inner_text() and '다른 모임' in org.locator('#import-status').inner_text()
  assert org.get_by_role('button',name='투표 마감 · 결과 개봉').is_disabled()
  shot(org,w,'reject','#import-status')
  org.locator('#import-code').fill(codes[1]);org.get_by_role('button',name='익명 투표 코드 수합').click()
  assert org.locator('#group-progress strong').inner_text()=='2/2'
  assert org.locator('.seat-status.received').count()==2;assert org.locator('.reveal-result').count()==0
  shot(org,w,'received','#group-progress')
  org.get_by_role('button',name='투표 마감 · 결과 개봉').click();org.locator('.group-tally').wait_for()
  assert '2/2표' in org.locator('.group-tally').inner_text()
  assert org.locator('.reveal-result h2').inner_text()==('차이 없음' if tie else '불일치')
  assert '우열 없음' in org.locator('.reveal-grid').inner_text() if tie else '502커피로스터스' in org.locator('.reveal-grid').inner_text()
  assert '3/6' in org.locator('.observation-card').inner_text() and '1/6' in org.locator('.observation-card').inner_text();assert org.locator('.next-card').is_visible();assert org.evaluate('sessionStorage.getItem("blindcup-v3-example")') is None;shot(org,w,'result','.reveal-result');shot(org,w,'tally','.group-tally')
  org.get_by_role('button',name='예시 기록에 저장').click()
  saved=org.evaluate('JSON.parse(sessionStorage.getItem("blindcup-v3-example"))[0]')
  assert saved['group']['received']==2
  if tie:assert saved['winner'] is None;assert org.get_by_role('button',name='두 잔 재검증 시작').is_enabled()
  else:assert saved['winner'];assert org.get_by_role('button',name='다음 실험 시작',exact=True).is_enabled()
  shot(org,w,'next','.next-card')
  with org.expect_download() as x:org.get_by_role('button',name='익명 결과 CSV').click()
  f=QA/f'g{w}_summary.csv';x.value.save_as(f);r=list(csv.reader(f.open(encoding='utf-8-sig')));assert len(r)==2 and '예시모임' in r[1] and '502' not in str(r)
  assert org.evaluate('localStorage.getItem("blindcup-v3-real")') is None;assert not errors,errors;c.close();b.close()
 print('PASS GROUP',w,'2 separate mobile participants, no candidates/dataset, 2 distinct tokens, code return, duplicate/wrong rejected, close gate, result, personal isolation, CSV, next/tie, no errors',flush=True)
with ThreadPoolExecutor(max_workers=2) as e:list(e.map(lambda x:scenario(*x),[(1440,850,False),(320,740,True),(360,800,False),(390,844,False)]))
