"""last-time 전용. app.py 옆에 두고 python3 import_rooms.py 실행.
drop 폴더에 새 공간 JSON 또는 JSON이 들어 있는 ZIP을 넣고 다시 실행.
--check 검사만, --no-run 등록만. 받은 코드와 설치 파일은 실행하지 않는다.
"""
import argparse, json, os, re, shutil, sys, tempfile, zipfile
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DROP = ROOT/'drop'
DOCS = ROOT/'docs'
IN = ROOT/'incoming'
CAT = DOCS/'catalog.json'
LIMIT = 20_000_000

def check(ok, msg):
    if not ok:
        raise ValueError(msg)

def candidates():
    total = count = 0
    for f in sorted(DROP.iterdir()):
        if f.is_symlink() or not f.is_file() or f.name.startswith('.'):
            continue
        if f.suffix.lower()=='.json':
            total += f.stat().st_size
            count += 1
            check(count<=100 and total<=64000000 and f.stat().st_size<=LIMIT,'용량이나 개수 초과')
            yield f, f.read_bytes()
        elif f.suffix.lower()=='.zip':
            check(f.stat().st_size<=64000000, 'ZIP은 64MB 이하로 넣으세요.')
            with zipfile.ZipFile(f) as archive:
                found = False
                members = [(Path(i.filename.replace(chr(92),'/')),i) for i in archive.infolist() if not i.is_dir()]
                for path, info in members:
                    if path.suffix.lower()!='.json' or path.name.startswith('.') or any(x.lower() in ('docs','__macosx','node_modules','.git') for x in path.parts):
                        continue
                    total += info.file_size
                    count += 1
                    check(count<=100 and total<=64000000 and info.file_size<=LIMIT, '압축 내부 데이터가 너무 큽니다.')
                    found = True
                    yield path,archive.read(info)
                if not found:
                    print(f.name, '공간 원본 JSON 없음 · 제작자에게 JSON 내보내기를 요청하세요.')
        else:
            print(f.name, '건너뜀 · JSON 또는 ZIP을 넣으세요.')

def prepare(tmp, catalog):
    import build, app
    build.BASE = tmp
    build.OUT = tmp/'docs'
    rooms = build.OUT/'rooms'
    rooms.mkdir(parents=True)
    incoming = tmp/'incoming'
    incoming.mkdir()
    for name in ('index.html','play.html','game.js','three.min.js','rooms/clinic.json','rooms/classroom.json','rooms/clinic.png','rooms/classroom.png','clinic.jpg','classroom.jpg'):
        shutil.copyfile(DOCS/name,build.OUT/name)
    known = set(catalog) | {f.stem.lower() for f in IN.iterdir() if f.suffix.lower()=='.json'}
    added = {}
    for path,data in candidates():
        key = path.stem.lower()
        if key in known:
            print(path.name,'이미 있는 공간 · 기존 파일 유지')
            continue
        scratch = tmp/'sample.json'
        scratch.write_bytes(data)
        try:
            obj = build.read_json(scratch)
        except ValueError as e:
            raise ValueError(f'{path.name} 읽기 실패 · {e}') from e
        if not isinstance(obj,dict) or not (set(('size','parts','blocks','items'))<=obj.keys() or set(('room','scene','colliders','movableObjects'))<=obj.keys()):
            print(path.name,'지원하는 공간 원본 형식이 아니어서 건너뜁니다.')
            continue
        check(re.fullmatch('[a-z][a-z0-9_]{0,39}',key) and key not in ('constructor','prototype','tostring','valueof'),
              f'{path.name} 이름을 library.json처럼 영문으로 바꿔 주세요. 숫자와 밑줄도 사용할 수 있습니다.')
        check(key not in added or added[key]==data, f'{key} 중복 · 서로 다른 파일에 고유 이름을 붙이세요.')
        check(not (DOCS/'rooms'/(key+'.json')).exists(), f'{key}의 기존 출력 파일을 확인하세요.')
        added[key] = data
        (incoming/(key+'.json')).write_bytes(data)
    if not added:
        return {}
    check(not build.build(app.ROOMS.copy()), '위 오류를 고친 후 다시 실행하세요. 기존 공간은 그대로입니다.')
    meta = build.read_json(build.OUT/'catalog.json')
    changes = {}
    for key, data in added.items():
        name = key+'.json'
        nodes = build.read_json(rooms/name)[0]
        check(sum(x[0]=='student' for x in nodes)==1, f'{key} 캐릭터 연결을 확인하세요.')
        catalog[key] = meta[key]
        changes[IN/name] = data
        changes[DOCS/'rooms'/name] = (rooms/name).read_bytes()
        print('등록 가능 ·',meta[key]['name'],name)
    return changes

def install(changes,catalog,original):
    created = []
    temp = None
    try:
        with tempfile.NamedTemporaryFile(dir=DOCS,delete=False) as f:
            temp = Path(f.name)
            f.write(json.dumps(catalog,ensure_ascii=False,allow_nan=False,separators=(',',':')).encode())
        shutil.copymode(CAT,temp)
        for dest, data in changes.items():
            with dest.open('xb') as output:
                created.append(dest)
                output.write(data)
        check(CAT.read_bytes()==original, '공간 목록이 바뀌었습니다. 다시 실행하세요.')
        os.replace(temp,CAT)
    except BaseException:
        if temp is not None and temp.exists():
            for path in created:
                path.unlink(missing_ok=True)
        raise
    finally:
        if temp: temp.unlink(missing_ok=True)

def serve():
    from app import Site
    for port in range(8080,8091):
        try:
            server=ThreadingHTTPServer(('127.0.0.1',port),Site)
            break
        except OSError: continue
    else: server=ThreadingHTTPServer(('127.0.0.1',0),Site)
    with server:
        port=server.server_port
        print(f'http://127.0.0.1:{port}/   PORTS → {port} → Private 확인 → Open in Browser')
        print('시작 → 캐릭터 선택 → 공간 선택 | 종료 Ctrl+C',flush=True)
        try: server.serve_forever()
        except KeyboardInterrupt: pass

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--no-run',action='store_true')
    args=parser.parse_args()
    os.chdir(ROOT)
    check(ROOT.name!='gusan-team' and IN.is_dir() and all((ROOT/f).is_file() for f in ('app.py','build.py','docs/actors.js','docs/friends.js','docs/catalog.json')) and '먼작귀' in (DOCS/'index.html').read_text(encoding='utf8'),
          '개인용 last-time에서 app.py와 같은 위치에 넣으세요.')
    for p in [DROP,IN,DOCS,DOCS/'rooms',CAT]:
        check(p.resolve()==p,'링크된 폴더나 파일은 변경하지 않습니다.')
    if not DROP.exists() and not args.check: DROP.mkdir()
    if not DROP.exists() or not any(DROP.iterdir()):
        print('drop 폴더에 친구의 JSON 또는 ZIP을 넣은 뒤 python3 import_rooms.py 를 다시 실행하세요.')
        return
    original=CAT.read_bytes()
    catalog=json.loads(original)
    with tempfile.TemporaryDirectory() as tmp:
        changes=prepare(Path(tmp),catalog)
    if args.check:
        print('검사 완료 · 신규 공간',len(changes)//2,'개 · 실제 변경 없음')
        return
    if changes:
        install(changes,catalog,original)
        print('등록 완료 · 신규 공간',len(changes)//2,'개')
    else:
        print('새로 등록한 공간이 없습니다.')
    print('전체 공간',len(catalog),'개 · GitHub 전송 없음')
    if not args.no_run: serve()

if __name__=='__main__':
    sys.dont_write_bytecode=True
    try: main()
    except (OSError,ValueError,TypeError,RuntimeError,zipfile.BadZipFile,KeyError,IndexError,RecursionError) as e:
        sys.exit('작업 중단 · '+str(e))
