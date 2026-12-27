#!/usr/bin/env python3
"""구산고 탐방 개인용 last-time에 음악실을 추가한다. Python 3.10 이상.

app.py 옆에 이 파일을 넣고 python3 add_music.py 로 실행한다.
--check   복사본에서 빌드와 호환성만 검사
--no-run  검사와 설치 후 종료
--restore 이 설치에서 바꾼 파일만 직전 상태로 복원
서버는 127.0.0.1에서만 열린다. Git 명령이나 인터넷 요청을 하지 않는다.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
SRC = 'incoming/music_room.json'
MODULE = 'docs/features/music_room.js'
TEST = 'test_music_room.js'
CAT = 'docs/catalog.json'
ROOM = 'docs/rooms/music_room.json'
ALLOWED = (SRC, MODULE, TEST, 'docs/play.html', ROOM, CAT)
BACKUPS = Path.home() / '.last-time-backups'
BACKUP_ID = 'music-' + hashlib.sha256(str(HERE).encode()).hexdigest()[:16] + '-'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def safe(name):
    require(name in ALLOWED, '허용되지 않은 파일 경로입니다.')
    file = HERE / name
    require(file.resolve() == file and not file.is_symlink(), f'링크된 파일은 수정하지 않습니다. {name}')
    return file


def get(name):
    path = safe(name)
    return path.read_bytes() if path.exists() else None


def digest(data):
    return hashlib.sha256(data).hexdigest() if data is not None else None


def write(name, data):
    path = safe(name)
    if data is None:
        path.unlink(missing_ok=True)
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
        except BaseException:
            f.close()
            tmp.unlink(missing_ok=True)
            raise
    try:
        if path.exists():
            shutil.copymode(path, tmp)
        else:
            tmp.chmod(0o644)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def commit_files(originals, changes):
    require(all(get(k) == v for k, v in originals.items()),
            '검사 도중 수정된 파일이 있습니다. 저장한 뒤 다시 실행하세요.')
    written = []
    try:
        for k, v in changes.items():
            write(k, v)
            written.append(k)
    except BaseException:
        for k in reversed(written):
            write(k, originals[k])
        raise


def make_backup(originals, changes):
    BACKUPS.mkdir(exist_ok=True, mode=0o700)
    folder = Path(tempfile.mkdtemp(prefix=BACKUP_ID, dir=BACKUPS))
    file = folder / 'before.zip'
    with zipfile.ZipFile(file, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
        info = {'base': str(HERE), 'after': {k:digest(v) for k,v in changes.items()}}
        archive.writestr('info.json', json.dumps(info, ensure_ascii=False))
        for k in changes:
            if originals[k] is not None:
                archive.writestr(k, originals[k])
    return file


def restore():
    candidates = list(BACKUPS.glob(BACKUP_ID + '*/before.zip'))
    require(candidates, '이 프로젝트의 음악실 백업이 없습니다.')
    file = max(candidates, key=lambda p:p.stat().st_mtime_ns)
    with zipfile.ZipFile(file) as archive:
        info = json.loads(archive.read('info.json'))
        require(info['base'] == str(HERE), '다른 프로젝트의 백업입니다.')
        current = {k:get(k) for k in info['after']}
        changes = {k:archive.read(k) if k in archive.namelist() else None for k in current}
    if current == changes:
        print('이미 복원된 상태입니다.')
        return
    for k, v in current.items():
        require(digest(v) == info['after'][k], f'설치 후 수정된 {k} 보호를 위해 복원을 중단했습니다. 백업 위치 {file}')
    commit_files(current, changes)
    print('음악실 설치 직전 상태로 복원했습니다. 서버를 다시 시작하세요.')


def prepare(stage, old):
    pack = json.loads(zlib.decompress(base64.b64decode(PAYLOAD)))
    # 원본 프로젝트의 Python 빌더와 실제 리소스로 임시 폴더에서 먼저 검사한다.
    for p in HERE.glob('*.py'):
        if not p.is_symlink() and p.resolve() != Path(__file__).resolve():
            shutil.copyfile(p, stage / p.name)
    for folder in ['incoming', 'docs']:
        for p in (HERE / folder).rglob('*'):
            if not p.is_file() or p.resolve() != p:
                continue
            if p.suffix.lower() not in (['.json'] if folder == 'incoming' else
                                        ['.js','.json','.html','.svg','.jpg','.png','.css']):
                continue
            out = stage / p.relative_to(HERE)
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(p, out)
    for name in (SRC, MODULE, TEST):
        data = pack['files'][name].encode()
        if old[name] is not None:
            match = old[name].replace(b'\r\n', b'\n') == data
            if name == SRC:
                a,b = json.loads(old[name]),json.loads(data)
                if isinstance(a, dict):
                    a.pop('description', None)
                    b.pop('description', None)
                    match = a == b
            require(match, f'이미 다른 내용의 {name} 파일이 있어 덮어쓰지 않았습니다.')
            data = old[name]
        (stage / name).write_bytes(data)
    for name,pairs in pack['edits'].items():
        raw = old[name]
        source = raw.decode('utf8').replace('\r\n','\n')
        for before, after in pairs:
            if source.count(after) == 1:
                continue
            require(source.count(before) == 1 and after not in source,
                    f'{name}의 구조가 달라서 안전하게 추가할 수 없습니다.')
            source = source.replace(before, after, 1)
        if name.endswith('.html'):
            require(source.count('features/music_room.js') == 1, '음악실 기능이 이미 다른 방식으로 등록됐습니다.')
        if b'\r\n' in raw:
            source = source.replace('\n','\r\n')
        (stage / name).write_bytes(source.encode())
    result = subprocess.run([sys.executable, '-B', '-X', 'utf8', 'app.py', '--build'],
                            cwd=stage, text=True, encoding='utf8', errors='replace', capture_output=True)
    require(result.returncode == 0, '복사본 빌드 실패\n' + result.stdout + result.stderr)
    catalog = json.loads((stage / CAT).read_bytes())
    require(catalog.get('music_room',{}).get('name') == '음악실', '음악실을 불러오지 못했습니다.')
    require(len(json.loads((stage / ROOM).read_bytes())[2]) == 45, '음악실 소품 개수가 다릅니다.')
    if old[ROOM] is not None:
        require(json.loads(old[ROOM]) == json.loads((stage / ROOM).read_bytes()),
                '기존 음악실 출력이 다릅니다. 이전 작업을 덮어쓰지 않았습니다.')
    if old[CAT] is not None:
        prev = json.loads(old[CAT])
        require(isinstance(prev, dict), '공간 목록이 올바르지 않습니다.')
        if 'music_room' in prev:
            require(prev['music_room'] == catalog['music_room'], '이미 다른 음악실이 등록되어 있습니다.')
        # 별도 편집된 다른 공간이나 아직 다시 빌드하지 않은 방을 건드리지 않는다.
        if {k:v for k,v in catalog.items() if k!='music_room'} != {k:v for k,v in prev.items() if k!='music_room'}:
            prev['music_room'] = catalog['music_room']
            catalog = prev
            (stage / CAT).write_bytes(json.dumps(catalog, ensure_ascii=False, separators=(',',':')).encode())
    else:
        require(all(k=='music_room' or (HERE/'docs'/'rooms'/(k+'.json')).is_file() for k in catalog),
                '기본 공간 파일이 없습니다. 먼저 python3 app.py --build 를 실행하세요.')
    if shutil.which('node'):
        ver = subprocess.check_output(['node','-p','process.versions.node.split(".")[0]'], cwd=stage)
        if int(ver) >= 18:
            run = subprocess.run(['node', TEST], cwd=stage, capture_output=True, text=True, encoding='utf8', errors='replace')
            require(run.returncode == 0, '음악실 조작 검사 실패\n' + run.stdout + run.stderr)
            print('의자, 악보, 연필, 선풍기, 자동문, 단상 이동 검사를 통과했습니다.')
    print('공간 목록 검사 완료 · 총',len(catalog),'개')
    new = {k:(stage/k).read_bytes() for k in ALLOWED}
    return {k:v for k,v in new.items() if v != old[k]}


def serve():
    # 기존 app.py와 같은 서버로 docs/만 제공한다. 다른 방은 다시 쓰지 않는다.
    from app import Site
    from http.server import ThreadingHTTPServer
    for port in range(8080,8091):
        try:
            server = ThreadingHTTPServer(('127.0.0.1',port), Site)
            break
        except OSError:
            continue
    else:
        server = ThreadingHTTPServer(('127.0.0.1',0), Site)
    with server:
        print(f'실행 중   http://127.0.0.1:{server.server_port}/')
        print(f'Codespaces에서는 PORTS → {server.server_port} → Private 확인 → Open in Browser')
        print('시작 → 캐릭터 선택 → 공간 선택 → 음악실     서버 종료 Ctrl+C', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print('\n서버를 종료했습니다. 음악실은 그대로 남습니다.')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--no-run',action='store_true',help='설치만 하고 종료')
    group.add_argument('--check',action='store_true',help='설치 없이 검사만 실행')
    group.add_argument('--restore',action='store_true',help='가장 최근의 설치를 되돌림')
    args = parser.parse_args()
    require(sys.version_info >= (3,10), 'Python 3.10 이상이 필요합니다.')
    os.chdir(HERE)
    if args.restore:
        restore()
        return
    required = ['app.py','build.py','docs/index.html','docs/features/core.js','docs/actors.js',
                'docs/home.js','docs/friends.js','docs/game.js','docs/play.html','docs/rooms/clinic.json']
    require(HERE.name != 'gusan-team' and (HERE/'incoming').is_dir() and all((HERE/p).is_file() for p in required)
            and '먼작귀' in (HERE/'docs/index.html').read_text(encoding='utf8'),
            '개인용 last-time을 찾지 못했습니다. add_music.py를 last-time의 app.py와 같은 폴더에 올리세요.')
    print('last-time 복사본에서 먼저 검사합니다.', flush=True)
    old = {k:get(k) for k in ALLOWED}
    with tempfile.TemporaryDirectory(prefix='music-install-') as temp:
        changed = prepare(Path(temp), old)
    if changed:
        print('변경 대상\n  ' + '\n  '.join(changed))
        if args.check:
            print('설치 가능 · 원본 변경 없음')
            return
        backup = make_backup(old, changed)
        print('설치 전 백업',backup)
        commit_files(old, changed)
        print('음악실 추가 완료 · 공개 저장소에 전송한 파일은 없습니다.')
        print('복원하려면 서버 종료 후 python3 add_music.py --restore')
    else:
        print('이미 음악실이 설치되어 있습니다.')
    if not args.no_run and not args.check:
        serve()


# JSON 데이터와 JavaScript 소스, 교체 전후의 텍스트를 zlib·Base64로 묶은 오프라인 자료
PAYLOAD = b"""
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
SyIB3R6U8//Oydty+ciigth1V4JART+dTRGcGw6vc6HaHn8xd2uQABwqzaZdku7USg0H6/283lfAi5OAsh1U40d3fRrA/2oJ9CR2eIoCcWe0qE
XPc1n+mN7Edv9ls7edk+wXKX0YIVFYhLSnFJKS4pxSWluKQUl5TiklJcUopLSnFJKS4pUSwpKTzCK+4SR0ofKX2k9JHSR0ofKX2k9JHSR0ofKf
01pfQ2LVz8litS+kjpI6WPlD5S+kjpI6WPlD5S+kjpr3nGNZFIFil9pPSR0kdKHyl9pPSR0kdKHyl9pPSR0l/bjGuR0kdKHyl9pPSR0kdKHyl9
pPSR0kdKHyn9tc64Fil9pPSR0kdKHyl9pPSR0kdKHyl9pPSR0l/rjGuR0kdKHyl9pPSR0kdKHyl9pPSR0kdKHyn9tc54Eyl9pPSR0kdKHyl9pP
SR0kdKHyl9pPSR0l/rjDfNU/pVOBelk8od0aE5F2XesuO5KPFclOt5LopKMtGS0HvjsSjxWJTSGWU5+CIj46kocUEpLijFBaW4oBQXlOKCUlxQ
igtKcUEpLihdo3xrCl6Le8SR0kdKHyl9pPSR0kdKHyl9pPSR0kdKf23zrTVP6Vdhj1hI6EkZzR7xvGXHPeK4R3w994jTJJdgeLSMe8Rxj9h1CZ
6k0COkiVvEcT0prifF9aS4nhTXk+J6UlxPiutJcT0priddo2SfcYs4UvpI6SOlj5Q+UvpI6SOlj5Q+UvpI6a91ss9I6SOlj5Q+UvpI6SOlj5Q+
UvpI6SOlj5T+Wif7jJQ+UvpI6SOlj5Q+UvpI6SOlj5Q+UvpI6a91ss9I6SOlj5Q+UvpI6SOlj5Q+UvpI6SOlj5T+Wqdbs4mTI6WPlD5S+kjpI6
WPlD5S+kjpI6WPlD5S+mubbi1S+kjpI6WPlD5S+kjpI6WPlD5S+kjpI6W/1hlvIqWPlD5S+kjpI6WPlD5S+kjpI6WPlD5S+mud8aZ5Sr8Kh6LI
DvikLs2hKPOWHQ9FiYeiXM9DUQT0TNXSloLEU1HiqSiFNxLS9gnG47kocUkpLinFJaW4pBSXlOKSUlxSiktKcUkpLildo4xrcZc4UvpI6SOlj5
Q+UvpI6SOlj5Q+UvpI6a91xrVI6SOlj5Q+UvpI6SOlj5Q+UvpI6SOlj5T+WmdcM3bERkofKX2k9JHSR0ofKX2k9JHSR0ofKX2k9Nc141rzlH4V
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
"""

if __name__ == '__main__':
    try:
        sys.dont_write_bytecode = True
        main()
    except (ValueError, OSError, KeyError, IndexError, TypeError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        sys.exit('작업 중단 · ' + str(error))
