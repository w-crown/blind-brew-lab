import sys,pathlib,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from insight import evidence,markup
from generate import demo
class InsightTests(unittest.TestCase):
 def setUp(self):
  self.d=demo()
 def test_synthetic_correct(self):
  q=self.d["questions"][0];r=evidence(self.d,q)
  self.assertEqual(r["total"],len(set(x for m in q["models"] for x in m["entities"])))
  self.assertEqual(r["single"],sum(len(v)==1 for v in r["members"].values()))
  self.assertTrue(r["base"]<=len(q["models"]))
  if r["swap"]:self.assertGreater(r["swap"]["covered"],r["base"])
  self.assertIn("가상 데이터",markup(self.d,q))
 def test_no_entity_is_not_agreement(self):
  q={"slug":"none","text":"empty","models":[{"id":"a","name":"A","entities":[]}]}
  r=evidence(self.d,q);self.assertEqual(r["total"],0);self.assertEqual(r["common"],0);self.assertIsNone(r["swap"])
 def test_duplicate_mentions_do_not_inflate(self):
  q=self.d["questions"][0];before=evidence(self.d,q);q["models"][0]["entities"]*=3
  self.assertEqual(before,evidence(self.d,q))
if __name__=="__main__":unittest.main()
