import json,pathlib,tempfile,threading,unittest,sys
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import generate as g
class FakeApi:
 def __init__(self):self.calls=[];self.mode="ok"
 def server(self):
  f=self
  class H(BaseHTTPRequestHandler):
   def log_message(self,*_):pass
   def do_GET(self):
    f.calls.append((self.path,self.headers.get("Authorization"),self.headers.get("If-None-Match")))
    if f.mode=="429":self.send_response(429);self.send_header("Retry-After","60");self.end_headers();return
    if self.headers.get("If-None-Match")=='"test-v1"' and f.mode=="ok":self.send_response(304);self.end_headers();return
    self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("ETag",'"test-v1"')
    if f.mode=="stale":self.send_header("X-GenRank-Stale","old")
    self.end_headers();self.wfile.write(b'{"meta":{},"runs":[]}')
  return ThreadingHTTPServer(("127.0.0.1",0),H)
class AdapterTests(unittest.TestCase):
 def test_local_http_and_cache(self):
  fake=FakeApi();sv=fake.server();t=threading.Thread(target=sv.serve_forever,daemon=True);t.start()
  old=g.BASE;g.BASE="http://127.0.0.1:"+str(sv.server_port)
  try:
   with tempfile.TemporaryDirectory(dir=str(g.ROOT)) as cache:
    c=g.ApiClient("grk_synthetic_test",pathlib.Path(cache))
    self.assertEqual(c.get("/runs",weeks=4),{"meta":{},"runs":[]})
    self.assertEqual(c.get("/runs",weeks=4),{"meta":{},"runs":[]})
    self.assertEqual(fake.calls[0],("/runs?language=ko&weeks=4","Bearer grk_synthetic_test",None))
    self.assertEqual(fake.calls[1][2],'"test-v1"')
    fake.mode="429";self.assertRaisesRegex(RuntimeError,"HTTP 429",c.get,"/runs",weeks=4)
    fake.mode="stale";self.assertRaisesRegex(RuntimeError,"stale",c.get,"/runs",weeks=4)
  finally:sv.shutdown();sv.server_close();g.BASE=old
 def test_missing_key_blocks(self):
  self.assertRaises(ValueError,g.ApiClient,None)
 def test_normalize(self):
  q={"question":{"slug":"q","text":"test","status":"active"},"week_start":"2026-12-27","methodology_version":"7.3","models":[{"model_id":"a","name":"A"},{"model_id":"b","name":"B"}],"responses":[{"model_id":"a","week_start":"2026-12-27","status":"ok","entities":[{"id":"i","slug":"i","name":"test","role":"answer"},{"id":"i","slug":"i","name":"test","role":"answer"},{"id":"j","slug":"j","name":"other","role":"excluded"}]},{"model_id":"b","week_start":"2026-12-27","status":"failed","entities":[{"id":"bad","slug":"bad","name":"bad","role":"answer"}]}]}
  out=g.normalize([q],"2026-12-27","live")
  self.assertEqual(out["questions"][0]["models"],[{"id":"a","name":"A","entities":["i"]}])
  self.assertEqual(out["entities"],[{"id":"i","slug":"i","name":"test"}])
  self.assertRaises(ValueError,g.normalize,[q],"2026-12-20","live")
 def test_latest_completed_ko_national(self):
  class Stub:
   def __init__(self):self.calls=[]
   def get(self,p,**args):
    self.calls.append((p,args))
    if p=="/runs":return {"runs":[{"week_start":"2027-01-03","status":"running","scope":"national","language":"ko"},{"week_start":"2026-12-27","status":"completed","scope":"national","language":"ko"},{"week_start":"2027-01-03","status":"completed","scope":"regional","language":"ko"}]}
    return {"question":{"slug":p.split("/")[2],"text":"question","status":"active"},"week_start":args["week"],"methodology_version":"7.3","models":[],"responses":[]}
  s=Stub();d=g.load_live(s)
  self.assertEqual(d["week"],"2026-12-27");self.assertEqual(len(d["questions"]),7);self.assertEqual(len(s.calls),8)
 def test_html_json_escape(self):self.assertNotIn("</script>",g.safe_json({"x":"</script><h1>"}))
if __name__=="__main__":unittest.main(verbosity=2)
