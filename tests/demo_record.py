"""Actual local headless browser screenshots captured in a sequence, not final submission."""
import pathlib,threading,time,subprocess,os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
out=ROOT/"qa";frames=out/"record_frames";frames.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT/"demo_dist")))
threading.Thread(target=server.serve_forever,daemon=True).start()
n=0
with sync_playwright() as p:
 browser=p.chromium.launch(**({"executable_path":os.environ["BROWSER_EXECUTABLE"]} if os.environ.get("BROWSER_EXECUTABLE") else {}),headless=True,args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":1280,"height":900})
 page.goto("http://127.0.0.1:"+str(server.server_port),wait_until="networkidle")
 # Marker is explicitly added by the capture script, never part of the public live site.
 page.evaluate("""()=>{const e=document.createElement('div');e.id='capture-label';e.style.cssText='position:fixed;z-index:99999;top:8px;right:8px;background:#752b22;color:white;padding:10px 14px;font-size:14px;font-weight:700;border-radius:2px;box-shadow:0 1px 8px #0003';e.textContent='가상 데이터 실기 시연 · 실제 GenRank API 미연계';document.body.append(e)}""")
 def capture(seconds):
  global n
  for _ in range(int(seconds*5)):
   page.screenshot(path=str(frames/f"{n:05d}.png"),animations="disabled")
   n+=1
   page.wait_for_timeout(100)
 capture(3)
 page.locator("#setup").scroll_into_view_if_needed()
 page.wait_for_timeout(600);capture(3)
 page.get_by_role("button",name="질문별 후보 확인").click()
 page.locator(".candidate-list").scroll_into_view_if_needed();page.wait_for_timeout(500);capture(4)
 page.get_by_role("button",name="예산 내 실험 묶음 찾기").click()
 page.locator(".outcome").scroll_into_view_if_needed();page.wait_for_timeout(500);capture(5)
 page.get_by_role("button",name="이 묶음으로 블라인드 라벨 만들기").click()
 page.locator("#kit").scroll_into_view_if_needed();page.wait_for_timeout(500)
 page.locator("#kit summary").click();capture(3)
 page.locator("#kit summary").click()
 page.get_by_role("button",name="평가자 모드 시작").click()
 capture(3)
 selects=page.locator("#test select")
 for i in range(selects.count()):
  selects.nth(i).select_option(str((i%3)+3))
  if i%6==5:capture(.4)
 page.get_by_role("button",name="점수 집계 및 이름 공개").click()
 page.locator("#test-report").scroll_into_view_if_needed();page.wait_for_timeout(500);capture(5)
 browser.close()
server.shutdown();server.server_close()
subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","5","-i",str(frames/"%05d.png"),"-vf","fps=25,format=yuv420p","-c:v","libx264","-crf","20","-movflags","+faststart","-an",str(out/"한잔판정_가상실기_시연.mp4")],check=True)
print("Actual browser frame sequence:",n,"frames, video duration",n/5,"seconds. Synthetic data; not final contest demo.")
