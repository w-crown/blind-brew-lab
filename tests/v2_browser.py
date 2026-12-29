from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,json,csv,subprocess
ROOT=Path(__file__).resolve().parents[1];QA=ROOT/'qa';QA.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}'
BIN=ROOT.parent/'genrank_live_capture/runtime/chrome-headless-shell-linux64/chrome-headless-shell'
def shot(page,name,locator=None):
 if locator:page.locator(locator).scroll_into_view_if_needed()
 page.wait_for_timeout(170)
 assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),name+" page overflow"
 for number in page.locator(".step-title>span").all():
  if number.is_visible():
   assert number.evaluate("""e=>{const r=document.createRange();r.selectNodeContents(e);const box=r.getBoundingClientRect();return r.getClientRects().length===1 && box.width<=e.getBoundingClientRect().width+1}"""),name+" broken step number"
 page.screenshot(path=str(QA/name),animations='disabled')
def scenario(page,w):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(URL);page.wait_for_load_state('networkidle')
 assert page.locator('#insight-card').inner_text().find('22/26')>=0
 assert '5/6' in page.locator('#insight-card').inner_text() and '6/6' in page.locator('#insight-card').inner_text()
 assert 'Naver AI Briefing' in page.locator('#insight-card').inner_text()
 assert 'ARMOR 아머' in page.locator('#insight-card').inner_text()
 assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 shot(page,f'{w}_home.png')
 assert page.locator('.model-matrix tbody tr').count()==4
 assert page.locator('.model-matrix td.hit').count()==10
 assert page.locator('.mobile-evidence-table td.hit').count()==10
 assert page.locator('.mobile-evidence-table').is_visible()==(w<=520)
 assert page.locator('.model-matrix').is_visible()==(w>520)
 shot(page,f'{w}_evidence.png','#evidence')
 page.get_by_role('link',name='원두 비교 바로 시작').click()
 assert page.locator('#questions input:checked').count()==1
 assert page.locator('.candidate-row input[type=checkbox]:checked').count()==0
 assert page.locator('.candidate-row').count()==20
 page.get_by_role('button',name='예산 내 실험 묶음 찾기').click();assert '없습니다' in page.locator('#outcome').inner_text()
 page.locator('#example-mode').check();page.get_by_role('button',name='근거 후보에 예시 10,000원').click()
 assert page.locator('.candidate-row input[type=checkbox]:checked').count()==4
 shot(page,f'{w}_input.png','#candidates')
 page.get_by_role('button',name='예산 내 실험 묶음 찾기').click()
 assert page.locator('.coverage').inner_text()=='6/6'
 assert '5/6칸' in page.locator('#outcome').inner_text()
 assert 'Naver AI Briefing' in page.locator('.counterfactual').inner_text()
 assert '30,000원' in page.locator('#outcome').inner_text()
 shot(page,f'{w}_plan.png','#outcome')
 page.get_by_role('button',name='이 기기에 비교 계획 저장').click()
 assert page.evaluate('JSON.parse(localStorage.getItem("blind-brew-local-v2")).length')==1
 page.reload();page.get_by_role('button',name='조건 다시 사용').click()
 assert page.locator('.candidate-row input[type=checkbox]:checked').count()==0
 assert page.locator('.candidate-row .cost').evaluate_all('xs=>xs.filter(x=>x.value==="10000").length')==4
 page.locator('#example-mode').check();page.get_by_role('button',name='근거 후보에 예시 10,000원').click()
 page.get_by_role('button',name='예산 내 실험 묶음 찾기').click()
 page.get_by_role('button',name='이 묶음으로 블라인드 라벨 만들기').click()
 assert page.locator('.printballot').count()==3
 shot(page,f'{w}_kit.png','#kit')
 page.get_by_role('button',name='평가자 모드 시작').click()
 assert page.locator('#insight-card').is_hidden()
 assert page.locator('#history').is_hidden()
 assert 'ARMOR 아머' not in page.locator('#test').inner_text()
 assert page.locator('#test select').count()==27
 page.get_by_role('button',name='점수 집계 및 이름 공개').click();assert '1~5' in page.locator('#test-report').inner_text()
 shot(page,f'{w}_blind.png','#test')
 for i,l in enumerate(page.locator('#test select').all()):l.select_option(str((i%3)+3))
 page.get_by_role('button',name='점수 집계 및 이름 공개').click()
 assert '4.00 / 5' in page.locator('#test-report').inner_text()
 assert '실제 시음 검증값' in page.locator('#test-report').inner_text()
 with page.expect_download() as x:page.get_by_role('button',name='익명 실험 결과 CSV').click()
 f=QA/f'{w}_anon.csv';x.value.save_as(f);rows=list(csv.reader(f.open(encoding='utf-8-sig')))
 assert len(rows)==10 and not any('ARMOR' in ','.join(r) for r in rows)
 shot(page,f'{w}_result.png','#test-report')
 page.get_by_role('button',name='이 기기에 결과 저장').click()
 page.reload();assert page.locator('.saved-card').count()==2
 shot(page,f'{w}_history.png','#history')
 page.on('dialog',lambda dialog:dialog.accept());page.locator('#clear-history').click()
 assert page.locator('.saved-card').count()==0
 assert page.evaluate('JSON.parse(localStorage.getItem("blind-brew-local-v2")).length')==0
 page.evaluate('window.dispatchEvent(new Event("offline"))')
 page.context.set_offline(True);page.wait_for_timeout(200);assert '오프라인' in page.locator('.status').inner_text()
 page.context.set_offline(False);page.wait_for_timeout(100)
 assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 assert not errors,errors
 print('PASS',w,'actual discovery, 6/6 vs 5/6, cost, persistence, re-confirmation, anonymity, real CSV, delete, offline, responsive, no runtime errors',flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=str(BIN),args=['--no-sandbox'])
 # Verify crawler-readable actual figures even without scripts.
 ctx=browser.new_context(java_script_enabled=False,viewport={'width':1440,'height':850});pg=ctx.new_page();pg.goto(URL);assert '22/26' in pg.locator('#insight-card').inner_text() and 'Naver AI Briefing' in pg.locator('#insight-card').inner_text();ctx.close();print('PASS static actual discovery / no JS',flush=True)
 for w,h in [(1440,850),(320,740),(360,800),(390,844)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,accept_downloads=True,is_mobile=w<700,has_touch=w<700)
  pg=ctx.new_page();scenario(pg,w);ctx.close()
 browser.close()
