import json,pathlib,threading,os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(root/"demo_dist")))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:"+str(server.server_port)
browser_bin=os.environ.get("BROWSER_EXECUTABLE")
out=root/"qa";out.mkdir(exist_ok=True)
errors=[]
def ok(label):print("PASS",label)
with sync_playwright() as p:
 browser=p.chromium.launch(**({"executable_path":browser_bin} if browser_bin else {}),headless=True,args=["--no-sandbox"])
 for size in [(1440,950),(390,844)]:
  page=browser.new_page(viewport={"width":size[0],"height":size[1]},device_scale_factor=1)
  page.on("pageerror",lambda exc:errors.append(str(exc)))
  page.goto(url,wait_until="networkidle")
  assert page.locator("h1").inner_text().startswith("이름을 가리고")
  assert page.get_by_text("가상 데이터 · 실제 API 미연계",exact=False).count()==1
  assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
  ok(f"{size[0]}px landing no horizontal overflow")
  if size[0]==1440:page.screenshot(path=str(out/"desktop_home.png"),full_page=False)
  else:page.screenshot(path=str(out/"mobile_home.png"),full_page=True)
  page.get_by_role("button",name="질문별 후보 확인").click()
  assert page.locator(".candidate-row").count()==6
  page.get_by_role("button",name="예산 내 실험 묶음 찾기").click()
  assert "12/12" in page.locator(".coverage").inner_text()
  assert "11/12" in page.locator(".outcome").inner_text()
  page.locator(".outcome").scroll_into_view_if_needed()
  page.wait_for_timeout(500)
  page.screenshot(path=str(out/f"plan_{size[0]}.png"),full_page=False)
  ok(f"{size[0]}px optimization 12/12 vs frequency 11/12, actual DOM")
  page.get_by_role("button",name="이 묶음으로 블라인드 라벨 만들기").click()
  assert page.locator(".printballot").count()==3
  page.get_by_role("button",name="평가자 모드 시작").click()
  assert page.locator("#kit").is_hidden()
  assert page.locator("#test .rating").count()==9
  assert page.locator("#test select").count()==27
  page.get_by_role("button",name="점수 집계 및 이름 공개").click()
  assert page.get_by_text("평가 점수는 1~5입니다.").is_visible()
  page.locator("#test select").evaluate_all("(items)=>items.forEach(e=>e.value='4')")
  page.get_by_role("button",name="점수 집계 및 이름 공개").click()
  assert page.get_by_text("4.00 / 5",exact=False).count()==3
  page.locator("#test-report").scroll_into_view_if_needed()
  page.wait_for_timeout(500)
  page.screenshot(path=str(out/f"results_{size[0]}.png"),full_page=False)
  with page.expect_download() as dl:page.get_by_role("button",name="익명 실험 결과 CSV").click()
  dest=out/f"example_{size[0]}.csv";dl.value.save_as(dest)
  assert len(dest.read_text(encoding="utf-8-sig").splitlines())==10
  assert "가상" not in dest.read_text(encoding="utf-8-sig")
  assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
  ok(f"{size[0]}px blinded evaluation, incomplete rating gate, result + CSV")
  page.close()
 browser.close()
server.shutdown();server.server_close()
assert not errors,errors
print("PASS no browser runtime errors; real headless browser UI in synthetic mode")
