import unittest
from importlib.util import spec_from_file_location,module_from_spec
from pathlib import Path
from PIL import Image,ImageDraw
spec=spec_from_file_location('visual',Path(__file__).with_name('compare-visuals.py'));v=module_from_spec(spec);spec.loader.exec_module(v)
class VisualTests(unittest.TestCase):
 def test_identity_and_regression(self):
    a=Image.new('RGBA',(64,64));ImageDraw.Draw(a).rectangle((8,8,55,55),fill=(220,20,30,255))
    self.assertTrue(v.compare(a,a)['candidate_pass'])
    b=a.copy();ImageDraw.Draw(b).rectangle((8,8,20,55),fill=(0,0,0,0))
    self.assertFalse(v.compare(a,b)['candidate_pass'])
    c=a.copy();ImageDraw.Draw(c).rectangle((8,8,55,55),fill=(20,220,30,255))
    self.assertFalse(v.compare(a,c)['candidate_pass'])
 def test_empty(self):
    a=Image.new('RGBA',(8,8))
    with self.assertRaises(ValueError):v.compare(a,a)
if __name__=='__main__':unittest.main()
