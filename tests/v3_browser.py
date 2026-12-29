from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from concurrent.futures import ThreadPoolExecutor
import threading,json,hashlib,csv,os
ROOT=Path(__file__).resolve().parents[1];QA=ROOT/'qa';QA.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}'
BIN=Path(os.environ.get('CHROME_BINARY',ROOT.parent/'genrank_live_capture/runtime/chrome-headless-shell-linux64/chrome-headless-shell'))
def shot(page,w,n,loc=None):
 if loc:page.locator(loc).scroll_into_view_if_needed()
 page.wait_for_timeout(80)
 assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),(w,n)
 page.screenshot(path=str(QA/f'{w}_{n}.png'),animations='disabled')
def go(page,m,w,round=1):
 page.locator('#start-practice' if m=='example' else '#start-personal').click()
 shot(page,w,f'{m}_{round}_prep')
def prep(page,w,m,round=1):
 a=page.locator('#pick-0').input_value();b=page.locator('#pick-1').input_value();assert a!=b
 page.get_by_role('button',name='가설 봉인하고 라벨 만들기').click()
 assert '먼저 확인' in page.locator('#form-error').inner_text()
 page.locator('#available').check()
 page.get_by_role('button',name='가설 봉인하고 라벨 만들기').click()
 page.get_by_text('가설이 봉인되었습니다.').wait_for()
 assert 'SHA-256' in page.locator('.sealed-ticket').inner_text()
 shot(page,w,f'{m}_{round}_sealed')
 page.locator('.private-map summary').click()
 labels=page.locator('.private-map .source-row b').all_text_contents()
 assert len(labels)==2
 # Actual public candidate identity is selected by label. Ratings are explicitly illustrative.
 wanted='502커피로스터스 클래식 스페셜티 블렌드' if round==1 else '인도네시아 만델링'
 label=next(x[0] for x in labels if wanted in x)
 shot(page,w,f'{m}_{round}_host')
 page.get_by_role('button',name='평가자에게 넘기기').click()
 assert 'Brazil Cerrado' not in page.locator('#workbench').inner_text()
 assert '502커피로스터스' not in page.locator('#workbench').inner_text()
 assert '인도네시아 만델링' not in page.locator('#workbench').inner_text()
 page.get_by_role('button',name='내 선택 확정 · 결과 개봉').click()
 assert '모두 입력' in page.locator('#vote-error').inner_text()
 page.locator(f'.vote-option[data-value="{label}"]').click()
 page.get_by_role('button',name='높음',exact=True).click()
 shot(page,w,f'{m}_{round}_vote')
 page.get_by_role('button',name='내 선택 확정 · 결과 개봉').click()
 page.locator('.reveal-result h2').wait_for();assert ('불일치' if round==1 else '일치')==page.locator('.reveal-result h2').inner_text()
 assert wanted in page.locator('.reveal-grid').inner_text()
 shot(page,w,f'{m}_{round}_result')
 page.get_by_text('봉인 확인 / SHA-256 및 시간').click()
 with page.expect_download() as f:page.get_by_role('button',name='봉인·개봉 근거 JSON').click()
 fp=QA/f'{w}_proof_{m}{round}.json';f.value.save_as(fp);proof=json.loads(fp.read_text())
 assert hashlib.sha256(json.dumps(proof['precommit'],separators=(',',':'),ensure_ascii=False).encode()).hexdigest()==proof['commitment']
 # Proof contains no fabricated tasting observation, only the chosen label in this QA sample.
 with page.expect_download() as f:page.get_by_role('button',name='익명 결과 CSV').click()
 fp=QA/f'{w}_{m}_{round}.csv';f.value.save_as(fp);rows=list(csv.reader(fp.open(encoding='utf-8-sig')))
 assert len(rows)==2 and ('예시' if m=='example' else '개인입력') in rows[1]
 assert wanted not in str(rows)
 page.get_by_role('button',name='예시 기록에 저장' if m=='example' else '이 기기에 실험 저장').click()
 shot(page,w,f'{m}_{round}_next','#workbench .next-card')
 return a,b
def test(w,h):
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=str(BIN),args=['--no-sandbox'])
  context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w<700,has_touch=w<700,accept_downloads=True)
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(URL);page.wait_for_load_state('networkidle');assert '아직 첫 잔' in page.locator('#return-panel').inner_text();shot(page,w,'home')
  go(page,'example',w);a,b=prep(page,w,'example')
  assert page.evaluate('localStorage.getItem("blindcup-v3-real")') is None
  assert page.evaluate('JSON.parse(sessionStorage.getItem("blindcup-v3-example")).length')==1
  page.reload();assert '아직 첫 잔' in page.locator('#return-panel').inner_text()
  assert '예시 체험 기록 1회' in page.locator('#return-panel').inner_text()
  page.get_by_role('button',name='예시 계속').click();shot(page,w,'example_2_prep')
  assert page.locator('#pick-0').input_value()==b
  assert page.locator('#pick-1').input_value() not in [a,b]
  _,_=prep(page,w,'example',2)
  page.reload();assert '예시 체험 기록 2회' in page.locator('#return-panel').inner_text()
  page.get_by_role('button',name='예시 기록 삭제').click();assert '예시 체험 기록' not in page.locator('#return-panel').inner_text()
  # Isolated actual storage pathway test: synthetic QA input, not represented as real in video or retained.
  go(page,'real',w);a,b=prep(page,w,'real')
  assert page.evaluate('JSON.parse(localStorage.getItem("blindcup-v3-real")).length')==1
  page.reload();assert '지난 내 선택: 502' in page.locator('#return-panel').inner_text()
  page.get_by_role('button',name='다음 실험 시작').click();assert page.locator('#pick-0').input_value()==b
  page.get_by_role('button',name='← 처음으로').click()
  page.get_by_text('저장한 실험 기록 / 삭제').click();page.once('dialog',lambda d:d.accept())
  page.get_by_role('button',name='실제 기록 모두 삭제').click();assert '아직 첫 잔' in page.locator('#return-panel').inner_text()
  assert page.evaluate('localStorage.getItem("blindcup-v3-real")') is None
  context.set_offline(True);page.wait_for_timeout(100);assert '오프라인' in page.locator('#freshness').inner_text()
  context.set_offline(False);assert not errors,errors
  browser.close()
 print('PASS',w,'cold start; confirmation; SHA-256; blind ballot; miss+match; two-round winner/challenger; separate sample storage; actual local save/return/delete; CSV; offline; no overflow/runtime errors',flush=True)
with ThreadPoolExecutor(max_workers=4) as ex:
 list(ex.map(lambda x:test(*x),[(1440,850),(320,740),(360,800),(390,844)]))
