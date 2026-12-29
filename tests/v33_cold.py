"""Automated cold-start task walk-through, NOT a human usability test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from concurrent.futures import ThreadPoolExecutor
import threading,time
ROOT=Path(__file__).resolve().parents[1];Q=ROOT/'qa';Q.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_port}';BIN=ROOT.parent/'genrank_live_capture/runtime/chrome-headless-shell-linux64/chrome-headless-shell'
def screen(pg,w,name,loc=None):
 if loc:pg.locator(loc).scroll_into_view_if_needed()
 pg.wait_for_timeout(120);assert pg.evaluate('document.documentElement.scrollWidth<=window.innerWidth');pg.screenshot(path=str(Q/f'v33_{w}_{name}.png'))
def check(w,h):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=str(BIN),args=['--no-sandbox']);ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=w<700);pg=ctx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)))
  start=time.perf_counter();pg.goto(URL,wait_until='networkidle');load=time.perf_counter()-start
  assert '12/20 7위 → 12/27 2위' in pg.locator('.lab-copy').inner_text();screen(pg,w,'home')
  # Task: Find out how this helps without entering any information. Use visible control only.
  start=time.perf_counter();demo=pg.get_by_role('button',name='한 번에 예시 보기');demo.focus();pg.keyboard.press('Enter');pg.get_by_text('실제 시음 0회',exact=False).first.wait_for();elapsed=time.perf_counter()-start
  assert pg.evaluate('localStorage.length===0&&sessionStorage.length===0')
  assert '가설 불일치' in pg.locator('.reveal-result').inner_text()
  assert '3/6' in pg.locator('.observation-card').inner_text()
  assert '1/6' in pg.locator('.observation-card').inner_text()
  assert '0위 또는 언급 없음으로 해석하지' in pg.locator('.observation-card').inner_text()
  assert pg.evaluate('document.activeElement.tagName==="H1"')
  screen(pg,w,'example','.reveal-result');screen(pg,w,'source','.observation-card')
  # Task: What would I compare next, and why? Visible next card.
  card=pg.locator('.next-card')
  assert '인도네시아 만델링' in card.inner_text() and '7위 → 2위' in card.inner_text() and '9/24회' in card.inner_text()
  assert '2026-12-20' in card.inner_text() and '2026-12-27' in card.inner_text()
  assert '출처: GenRank.com' in card.inner_text()
  assert card.get_by_role('link',name='출처: GenRank.com 공식 순위 추이').get_attribute('href')=='https://www.genrank.com/ko-kr/q/food-coffee-best-bean-coffee'
  card.get_by_text('왜 다른 지표인가요?').click();assert '통계적으로 유의한 변화와 다릅니다' in card.inner_text();assert '이전주 응답 원본' in card.inner_text()
  screen(pg,w,'history','.next-card .rank-evidence')
  card.get_by_text('왜 다른 지표인가요?').click()
  start=time.perf_counter();pg.get_by_role('button',name='이 예시에서 다음 실험 체험').click();pg.get_by_role('combobox',name='비교 후보').wait_for();follow=time.perf_counter()-start
  assert '인도네시아 만델링' in pg.get_by_role('combobox',name='비교 후보').locator('option:checked').inner_text()
  assert '7위 → 2위' in pg.locator('#workbench').inner_text();screen(pg,w,'next','.rank-evidence')
  assert pg.evaluate('localStorage.length===0&&sessionStorage.length===0')
  # Task: return home and start an actual meetup. No hidden selectors needed to act.
  pg.get_by_role('button',name='← 처음으로').click();pg.get_by_role('button',name='모임 시작').click()
  assert pg.get_by_role('combobox',name='실험 참여 방식').input_value()=='group'
  pg.get_by_role('button',name='가설 봉인하고 라벨 만들기').click();assert '먼저 확인' in pg.locator('#form-error').inner_text()
  screen(pg,w,'error','#form-error')
  assert not err,err;ctx.close();b.close()
 print('PASS cold automated',w,'visible entry 1 tap, actual source/method notes, next candidate 1 tap, no storage, keyboard focus, failure feedback; local timing',round(load,3),round(elapsed,3),round(follow,3),flush=True)
with ThreadPoolExecutor(max_workers=2) as e:list(e.map(lambda x:check(*x),[(1440,850),(320,740),(360,800),(390,844)]))
