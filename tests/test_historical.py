import sys,pathlib,unittest,copy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from historical import prior_snapshot,public_observation,SLUG
from generate import normalize
class HistoryTests(unittest.TestCase):
 def setUp(self):
  self.week="2026-12-27";self.prev="2026-12-20"
  self.current={"question":{"slug":SLUG,"text":"질문","status":"active"},"week_start":self.week,"methodology_version":"mock-version","models":[{"model_id":i,"name":"mock-"+i} for i in ["a","b"]],"responses":[{"model_id":i,"status":"ok","week_start":self.week,"entities":[{"id":"mock-a","slug":"mock-a","name":"mock-a","role":"answer"}]} for i in ["a","b"]]}
  self.old=copy.deepcopy(self.current);self.old["week_start"]=self.prev
  for r in self.old["responses"]:r["week_start"]=self.prev
  self.old["responses"][1]["entities"]=[]
  self.data=normalize([self.current],self.week,"live")
 def runprior(self):
  outer=self
  class Client:
   def get(self,path,**args):
    assert args["week"]==outer.prev and path.endswith("/results")
    return outer.old
  return prior_snapshot(Client(),self.data,[self.current],[self.prev,self.week])
 def test_equal_panel(self):
  r=self.runprior();self.assertEqual(r["status"],"verified");self.assertEqual(r["counts"],[{"id":"mock-a","previous":1,"current":2}])
 def test_method_mismatch(self):
  self.old["methodology_version"]="other";r=self.runprior();self.assertEqual(r["status"],"unavailable");self.assertNotIn("counts",r)
 def test_panel_mismatch(self):
  self.old["models"][0]["name"]="changed";self.assertEqual(self.runprior()["status"],"unavailable")
 def test_failed_response(self):
  self.old["responses"][0]["status"]="failed";self.assertEqual(self.runprior()["status"],"unavailable")
 def test_wrong_week(self):
  self.old["week_start"]="2026-12-13";self.assertEqual(self.runprior()["status"],"unavailable")
 def test_absence_not_published_zero(self):
  self.assertEqual(public_observation(self.data)["observations"],[])
 def test_synthetic_data_no_public_history(self):
  self.data["mode"]="demo";self.assertIsNone(public_observation(self.data))
if __name__=="__main__":unittest.main()
