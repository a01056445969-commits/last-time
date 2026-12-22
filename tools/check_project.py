"""웹 프로젝트를 임시 복사본에서 빌드하고 배포 데이터와 조작을 검사한다."""
from html.parser import HTMLParser
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
RADIUS = .162  # docs/game.js의 캐릭터 반경과 함께 검토할 값


class Scripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        src = dict(attrs).get('src')
        if tag == 'script' and src and not urlsplit(src).netloc:
            self.paths.append(urlsplit(src).path)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def check_rooms(project):
    docs = project / 'docs'
    catalog = load(docs / 'catalog.json')
    expected = {'clinic', 'classroom'} | {
        f.stem.lower() for f in (project / 'incoming').iterdir()
        if f.is_file() and f.suffix.lower() == '.json'
    }
    require(set(catalog) == expected, '입력과 목록 불일치')
    stale = {f.stem for f in (docs / 'rooms').glob('*.json')} - expected
    require(not stale, f'목록 밖의 JSON을 확인하세요. 자동 삭제하지 않습니다. {sorted(stale)}')
    for key, meta in catalog.items():
        room = load(docs / 'rooms' / (key + '.json'))
        nodes, fixed, items = room[:3]
        require(sum(n[0] == 'student' for n in nodes) == 1, f'{key} 캐릭터 수')
        require(nodes[0][1] == -1 and all(0 <= n[1] < i for i, n in enumerate(nodes[1:], 1)),
                f'{key} 부모 노드 순서')
        x, y = meta['spawn']
        clear = min(x, y, meta['width'] - x, meta['depth'] - y)
        boxes = list(fixed)
        for idx, (a, b, z), w, d, h in items:
            require(0 < idx < len(nodes), f'{key} 이동 물체 인덱스')
            boxes.append((a-w/2, a+w/2, b-d/2, b+d/2, z+h))
        for left, right, bottom, top, _height in boxes:
            clear = min(clear, math.hypot(max(left-x, 0, x-right), max(bottom-y, 0, y-top)))
        require(clear > RADIUS, f'{key} 시작점 충돌 가능성 {clear:.3f} m')
        print(f'  {key:18} 시작점 여유 반경 {clear:.3f} m    도형 {sum(len(n[4]) for n in nodes):5}')
    for name in ['catalog.json'] + [f'rooms/{key}.json' for key in catalog]:
        require(load(docs / name) == load(ROOT / 'docs' / name),
                f'docs/{name} 재생성 결과가 다릅니다. 입력 확인 후 python -X utf8 app.py --build 실행')
    print(f'공간 {len(catalog)}개, 노드·시작점·생성 결과 확인 완료')


def run(project, *args, quiet=False):
    if not quiet:
        print('+', *args, flush=True)
    subprocess.run(args, check=True, cwd=project, env={**os.environ, 'PYTHONUTF8': '1'})


def check(project):
    node = shutil.which('node')
    require(node, '조작 검사에 Node.js가 필요합니다. Node.js 18 이상을 권장합니다.')
    for filename in ['app.py', 'build.py', 'scene_import.py', 'science_geometry.py',
                     'auditorium_geometry.py', 'library.example.json', 'test_build.py', 'test_room_controls.js']:
        shutil.copyfile(ROOT / filename, project / filename)
    for file in ROOT.glob('test_*.js'):
        if file.name != 'test_room_controls.js':
            shutil.copyfile(file, project / file.name)
    for folder in ('incoming', 'docs'):
        shutil.copytree(ROOT / folder, project / folder)
    run(project, sys.executable, '-X', 'utf8', 'app.py', '--build')
    check_rooms(project)
    for html in ('index.html', 'play.html'):
        scripts = Scripts()
        scripts.feed((project / 'docs' / html).read_text(encoding='utf8'))
        for path in scripts.paths:
            require((project / 'docs' / path).is_file(), f'{html} 스크립트 누락 {path}')
        if html == 'play.html':
            require(scripts.paths.index('features/core.js') < scripts.paths.index('game.js'),
                    'features/core.js 로드 순서')
    for file in sorted((project / 'docs').rglob('*.js')):
        run(project, node, '--check', str(file.relative_to(project)), quiet=True)
    run(project, sys.executable, '-X', 'utf8', '-m', 'unittest', '-v', 'test_build')
    for file in sorted(project.glob('test_*.js')):
        run(project, node, file.name)
    print('검사 통과. 실제 브라우저의 화면·소리·터치 입력은 별도 확인하세요.')


if __name__ == '__main__':
    try:
        with tempfile.TemporaryDirectory() as tmp:
            check(Path(tmp))
    except (OSError, ValueError, KeyError, IndexError, TypeError, subprocess.CalledProcessError) as error:
        sys.exit(f'검사 실패 — {error}')
