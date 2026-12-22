"""Regression tests. Run python -m unittest -v test_build."""
import json, shutil, tempfile, unittest, subprocess, sys, os, time, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent
class BuildTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)/'project'
        shutil.copytree(ROOT,self.root,ignore=shutil.ignore_patterns('__pycache__','.git'))
        # 도서관 예시는 배포 목록에 넣지 않고 기존 회귀 검사의 임시 폴더에서만 사용한다.
        library=self.root/'incoming/library.json'
        if not library.exists(): shutil.copyfile(self.root/'library.example.json',library)
    def tearDown(self): self.tmp.cleanup()
    def call(self):
        return subprocess.run([sys.executable,'app.py','--build'],cwd=self.root,capture_output=True,text=True,encoding='utf8')
    def catalog(self): return json.loads((self.root/'docs/catalog.json').read_text())
    def test_valid(self):
        before=[(self.root/'docs/rooms'/f'{x}.json').read_bytes() for x in ('clinic','classroom')]
        source=(self.root/'incoming/studyroom.json').read_bytes()
        p=self.call(); self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertTrue({'clinic','classroom','library','studyroom'}.issubset(self.catalog()))
        self.assertEqual(before,[(self.root/'docs/rooms'/f'{x}.json').read_bytes() for x in ('clinic','classroom')])
        self.assertEqual(source,(self.root/'incoming/studyroom.json').read_bytes())
        nodes,fixed,items,features=json.loads((self.root/'docs/rooms/studyroom.json').read_text())
        self.assertEqual(len(features['lamps']),16)
        self.assertEqual([len(l['seatSpots']) for l in features['lamps'] if l['kind']=='personal'],[1]*13)
        self.assertEqual([len(l['seatSpots']) for l in features['lamps'] if l['kind']=='shared'],[6]*3)
        self.assertTrue(all(not l['on'] for l in features['lamps']))
        self.assertEqual(len(features['seats']),31)
        self.assertEqual(len(features['doors']),1)
        self.assertEqual(len(features['fans']),1)
        self.assertTrue(all(0<=f['node']<len(nodes) for k in ('lamps','seats','doors','fans') for f in features[k]))
        self.assertEqual(len(items),39); self.assertEqual(len(fixed),54)
        self.assertTrue(all(n[1]<i for i,n in enumerate(nodes)))
        self.assertEqual(sum(n[0]=='student' for n in nodes),1)
        self.assertTrue(all(0<i<len(nodes) for i,*_ in items))
    def test_auditorium(self):
        source=self.root/'incoming/auditorium.json'
        if not source.exists(): self.skipTest('auditorium.json not supplied')
        before=source.read_bytes()
        p=self.call()
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertEqual(before,source.read_bytes())
        meta=self.catalog()['auditorium']
        self.assertEqual([meta[k] for k in ('width','depth','height')],[14.62,10.26,3.2])
        self.assertEqual(meta['spawn'],[7.31,2.68])
        nodes,fixed,items,features=json.loads((self.root/'docs/rooms/auditorium.json').read_text(encoding='utf8'))
        self.assertEqual({nodes[i][0] for i,*_ in items},{'리모컨','마이크','안내 책자'})
        self.assertEqual(len(features['doors']),8)  # 양개문 4곳
        seats=[nodes[s['node']][2] for s in features['seats']]
        self.assertEqual(len(seats),60)
        self.assertEqual(len({x for x,y,z in seats}),10)
        self.assertEqual(len({y for x,y,z in seats}),6)
        self.assertEqual(len(set(map(tuple,seats))),60)
        self.assertEqual(sum(n[0]=='student' for n in nodes),1)
        self.assertTrue({'av-screen','av-lens','av-partition','av-outline'} <= {n[0] for n in nodes})
        # 예전 직사각형이 남아 있으면 양옆에서 보이지 않는 턱에 걸린다.
        self.assertNotIn([2.52,12.1,7.96,10.26,.5],fixed)
        av=features['auditorium']
        rows=sorted({(y,z) for x,y,z in seats})
        self.assertEqual(len(rows),6)
        self.assertAlmostEqual(rows[0][1]-rows[-1][1],av['rise'])
        self.assertEqual(rows[0][0],av['rearY'])
        self.assertEqual(rows[-1][0],av['frontY'])
        for x,y,z in seats:
            self.assertAlmostEqual(z,av['rise']*(av['frontY']-y)/(av['frontY']-av['rearY']),6)
            self.assertTrue(any(abs((l+r)/2-x)<1e-5 and abs((b+t)/2-y)<1e-5 and
                                abs(h-z-.46)<1e-5 for l,r,b,t,h in fixed))
        groups={n[0]:n for n in nodes}
        self.assertAlmostEqual(groups['rear_a'][2][2],av['rise'])
        self.assertAlmostEqual(groups['rear_b'][2][2],av['rise'])
        self.assertLess(groups['av-floor-slope'][5][0],0)
        for page in ('index.html','play.html'):
            self.assertIn('features/auditorium_stage.js',(self.root/'docs'/page).read_text(encoding='utf8'))
        self.assertIn('features/auditorium.js',(self.root/'docs/play.html').read_text(encoding='utf8'))
        self.assertTrue((self.root/'docs/features/auditorium.js').is_file())
    def test_auditorium_rise(self):
        source=self.root/'incoming/auditorium.json'
        if not source.exists(): self.skipTest('auditorium.json not supplied')
        raw=json.loads(source.read_text(encoding='utf8'))
        raw['auditorium']['rise']=.35
        source.write_text(json.dumps(raw),encoding='utf8')
        p=self.call()
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        nodes,fixed,items,features=json.loads((self.root/'docs/rooms/auditorium.json').read_text(encoding='utf8'))
        self.assertAlmostEqual(max(nodes[seat['node']][2][2] for seat in features['seats']),.35)
        raw['auditorium']['stage']['tip']=raw['auditorium']['stage']['shoulder']
        source.write_text(json.dumps(raw),encoding='utf8')
        self.assertNotEqual(self.call().returncode,0)
        self.assertNotIn('auditorium',self.catalog())
    def test_science(self):
        source=self.root/'incoming/science_lab.json'
        if not source.exists(): self.skipTest('science_lab.json not supplied')
        before=source.read_bytes()
        p=self.call();self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        nodes,fixed,items,features=json.loads((self.root/'docs/rooms/science_lab.json').read_text())
        self.assertEqual(len(features['scienceCords']),5)
        self.assertEqual(sum(c['generated'] for c in features['scienceCords']),3)
        self.assertEqual(len({tuple(c['anchor']) for c in features['scienceCords']}),5)
        self.assertEqual(len(features['scienceSinks']),2)
        self.assertEqual(len(features['seats']),31)
        self.assertEqual(source.read_bytes(),before)
    def test_invalid(self):
        inc=self.root/'incoming'
        (inc/'broken.json').write_text('{invalid',encoding='utf8')
        (inc/'clinic.json').write_text('{}',encoding='utf8')
        (inc/'unknown.json').write_text('{}',encoding='utf8')
        bad=json.loads((inc/'library.json').read_text());bad['spawn']=[-1,0]
        (inc/'bad_spawn.json').write_text(json.dumps(bad),encoding='utf8')
        p=self.call();self.assertEqual(p.returncode,1)
        self.assertTrue({'clinic','classroom','library','studyroom'}.issubset(self.catalog()))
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
                e.exception.close()
                self.assertEqual(e.exception.code,404)
            finally:
                proc.terminate();proc.wait(timeout=5)
if __name__=='__main__': unittest.main()
