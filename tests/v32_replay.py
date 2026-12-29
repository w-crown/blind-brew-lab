from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from concurrent.futures import ThreadPoolExecutor
import threading,time,json,base64
ROOT=Path(__file__).resolve().parents[1];QA=ROOT/'qa';QA.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_port}';BIN=ROOT.parent/'genrank_live_capture/runtime/chrome-headless-shell-linux64/chrome-headless-shell'
def snap(pg,w,n,loc=None):
 if loc:pg.locator(loc).scroll_into_view_if_needed()
 pg.wait_for_timeout(80)
 assert pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),(w,n)
 pg.screenshot(path=str(QA/f'r{w}_{n}.png'),animations='disabled')
def check(w,h):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=str(BIN),args=['--no-sandbox']);context=b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=w<700);pg=context.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)))
  start=time.perf_counter();pg.goto(URL,wait_until='networkidle');load=time.perf_counter()-start
  assert pg.locator('#start-demo').is_visible();assert '실제 시음 결과 아님' in pg.locator('.replay-note').first.inner_text();snap(pg,w,'home')
  start=time.perf_counter();pg.locator('#start-demo').focus();pg.keyboard.press('Enter');pg.locator('.fixture-banner').wait_for();demo=time.perf_counter()-start
  assert '실제 시음 0회' in pg.locator('.fixture-banner').inner_text()
  assert '가설 불일치' in pg.locator('.reveal-result').inner_text()
  assert '2/2' in pg.locator('.reveal-result').inner_text()
  assert '3/6' in pg.locator('.observation-card').inner_text() and '1/6' in pg.locator('.observation-card').inner_text()
  assert '2026-12-27' in pg.locator('.observation-card').inner_text()
  assert '인도네시아 만델링' in pg.locator('.next-card').inner_text()
  assert '502커피로스터스' in pg.locator('.next-card').inner_text()
  assert pg.evaluate('localStorage.length===0 && sessionStorage.length===0')
  assert pg.evaluate('document.activeElement.tagName==="H1"')
  snap(pg,w,'replay','.fixture-banner');snap(pg,w,'evidence','.observation-card');snap(pg,w,'next','.next-card')
  start=time.perf_counter();pg.get_by_role('button',name='이 예시에서 다음 실험 체험').click();pg.locator('#session-type').wait_for();nextTime=time.perf_counter()-start
  assert pg.locator('#session-type').input_value()=='group';assert '502커피로스터스' in pg.locator('#pick-0 option:checked').inner_text()
  assert '인도네시아 만델링' in pg.locator('#pick-1 option:checked').inner_text()
  snap(pg,w,'continue','#pick-0')
  pg.get_by_role('button',name='← 처음으로').click();pg.locator('#start-real').click()
  assert pg.locator('#session-type').input_value()=='group' and pg.locator('#seat-count').input_value()=='2'
  assert 'Brazil Cerrado' in pg.locator('#pick-0 option:checked').inner_text()
  assert '502커피로스터스' in pg.locator('#pick-1 option:checked').inner_text()
  snap(pg,w,'actual_setup','#session-type')
  pg.locator('#available').check();pg.get_by_role('button',name='가설 봉인하고 라벨 만들기').click();pg.locator('.sealed-ticket').wait_for()
  pg.locator('.private-map summary').click();mapping=pg.locator('.private-map .source-row b').all_text_contents();wanted=next(x[0] for x in mapping if '502커피로스터스' in x)
  pg.get_by_role('button',name='모임 참가 링크 만들기').click()
  links=pg.locator('.seat-card input').evaluate_all('xs=>xs.map(x=>x.value)');codes=[]
  for i,url in enumerate(links):
   phone=b.new_context(viewport={'width':[320,390][i],'height':[740,844][i]},is_mobile=True,has_touch=True);pp=phone.new_page();pp.on('pageerror',lambda e:err.append(str(e)));pp.goto(url);assert 'dataset' not in pp.content();assert 'Brazil Cerrado' not in pp.content()
   payload=json.loads(base64.urlsafe_b64decode(url.split('#vote=')[1]+'='*(-len(url.split('#vote=')[1])%4)));assert payload['example']==False
   pp.locator(f'.vote-option[data-value="{wanted}"]').click();pp.get_by_role('button',name='높음',exact=True).click();pp.get_by_role('button',name='익명 투표 코드 만들기').click();codes.append(pp.locator('#vote-code').input_value());phone.close()
  # Actual-mode exercise only tests function in isolated clean QA contexts. No recordings/saved real observations.
  pg.locator('#import-code').fill('\n'.join(codes));pg.get_by_role('button',name='익명 투표 코드 수합').click();assert pg.locator('#group-progress strong').inner_text()=='2/2';pg.get_by_role('button',name='투표 마감 · 결과 개봉').click();pg.locator('.next-card').wait_for()
  assert pg.get_by_role('button',name='다음 실험 시작',exact=True).is_enabled();assert pg.evaluate('localStorage.length===0 && sessionStorage.length===0');pg.get_by_role('button',name='다음 실험 시작',exact=True).click()
  assert '502커피로스터스' in pg.locator('#pick-0 option:checked').inner_text();assert '인도네시아 만델링' in pg.locator('#pick-1 option:checked').inner_text()
  assert pg.evaluate('localStorage.length===0 && sessionStorage.length===0')
  context.close();b.close();assert not err,err
 print('PASS V3.2',w,'1 tap replay, keyboard focus, no example persistence, 1 tap next, actual separate mobile return, 2-code intake, unsaved next; local automated timings seconds',round(load,3),round(demo,3),round(nextTime,3),flush=True)
with ThreadPoolExecutor(max_workers=2) as e:list(e.map(lambda x:check(*x),[(1440,850),(320,740),(360,800),(390,844)]))
