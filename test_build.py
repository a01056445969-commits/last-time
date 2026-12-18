"""Regression tests. Run python -m unittest -v test_build."""
import json, shutil, tempfile, unittest, subprocess, sys, os, time, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent
class BuildTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)/'project'
        shutil.copytree(ROOT,self.root,ignore=shutil.ignore_patterns('__pycache__','.git'))
    def tearDown(self): self.tmp.cleanup()
    def call(self):
        return subprocess.run([sys.executable,'app.py','--build'],cwd=self.root,capture_output=True,text=True,encoding='utf8')
    def catalog(self): return json.loads((self.root/'docs/catalog.json').read_text())
    def test_valid(self):
        before=[(self.root/'docs/rooms'/f'{x}.json').read_bytes() for x in ('clinic','classroom')]
        source=(self.root/'incoming/studyroom.json').read_bytes()
        p=self.call(); self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertEqual(set(self.catalog()),{'clinic','classroom','library','studyroom'})
        self.assertEqual(before,[(self.root/'docs/rooms'/f'{x}.json').read_bytes() for x in ('clinic','classroom')])
        self.assertEqual(source,(self.root/'incoming/studyroom.json').read_bytes())
        nodes,fixed,items=json.loads((self.root/'docs/rooms/studyroom.json').read_text())
        self.assertEqual(len(items),39); self.assertEqual(len(fixed),54)
        self.assertTrue(all(n[1]<i for i,n in enumerate(nodes)))
        self.assertEqual(sum(n[0]=='student' for n in nodes),1)
        self.assertTrue(all(0<i<len(nodes) for i,*_ in items))
    def test_invalid(self):
        inc=self.root/'incoming'
        (inc/'broken.json').write_text('{invalid',encoding='utf8')
        (inc/'clinic.json').write_text('{}',encoding='utf8')
        (inc/'unknown.json').write_text('{}',encoding='utf8')
        bad=json.loads((inc/'library.json').read_text());bad['spawn']=[-1,0]
        (inc/'bad_spawn.json').write_text(json.dumps(bad),encoding='utf8')
        p=self.call();self.assertEqual(p.returncode,1)
        self.assertEqual(set(self.catalog()),{'clinic','classroom','library','studyroom'})
        for name in ('broken.json','clinic.json','unknown.json','bad_spawn.json'): self.assertIn(name,p.stdout)
    def test_missing(self):
        (self.root/'docs/rooms/clinic.json').unlink()
        p=self.call();self.assertEqual(p.returncode,1);self.assertIn('docs/rooms/clinic.json',p.stderr)
    def test_http(self):
        with subprocess.Popen([sys.executable,'-u','app.py','--no-browser','--port','0'],cwd=self.root,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf8') as proc:
            try:
                for line in proc.stdout:
                    if 'http://127.0.0.1:' in line:
                        url=line.split('http://')[1].split('/')[0]
                        url='http://'+url+'/'
                        break
                else: self.fail('server failed to start')
                for path in ('','catalog.json','rooms/clinic.json','rooms/classroom.json','rooms/studyroom.json','rooms/library.json','game.js','three.min.js','play.html','api/rooms'):
                    with urllib.request.urlopen(url+path,timeout=5) as r:
                        self.assertEqual(r.status,200)
                        self.assertIn('noindex',r.headers['X-Robots-Tag'])
                with self.assertRaises(urllib.error.HTTPError) as e: urllib.request.urlopen(url+'incoming/studyroom.json',timeout=5)
                self.assertEqual(e.exception.code,404)
            finally:
                proc.terminate();proc.wait(timeout=5)
if __name__=='__main__': unittest.main()
