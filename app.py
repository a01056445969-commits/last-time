"""Private school exploration server, Python 3.10+, no external dependencies."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse, json, os, webbrowser, threading, sys
STATIC = Path(__file__).resolve().parent / "docs"
ROOMS = {
    "clinic": dict(name="보건실", width=8.3, depth=8.03, spawn=[3.63,2.15]),
    "classroom": dict(name="2학년 1반", width=9.5, depth=8.1, spawn=[5.2015,1.89])
}

class Site(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(STATIC),**kwargs)

    def list_directory(self,path):
        self.send_error(404)

    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Robots-Tag","noindex, nofollow, noarchive")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?")[0]=="/api/rooms":
            payload=(STATIC/"catalog.json").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type","application/json; charset=utf-8")
            self.send_header("Content-Length",str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        else:
            super().do_GET()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--build",action="store_true",help="데이터만 검증·생성")
    parser.add_argument("--no-browser",action="store_true")
    parser.add_argument("--port",type=int,default=8080)
    args=parser.parse_args()
    from build import build
    try:
        failures=build(ROOMS.copy())
    except Exception as e:
        print("빌드 실패:",e,file=sys.stderr)
        return 1
    if args.build: return int(bool(failures))
    if failures: print("주의: 실패한 공간은 제외하고 실행합니다.")
    try:
        server=ThreadingHTTPServer(("127.0.0.1",args.port),Site)
    except OSError as e:
        print("서버 실행 실패:",e,"기존 서버를 Ctrl+C로 종료하거나 --port 8081 사용",file=sys.stderr)
        return 1
    url=f"http://127.0.0.1:{server.server_port}/"
    print("개인용 3D 탐방:",url,"| 종료 Ctrl+C",flush=True)
    if os.getenv("CODESPACES")=="true":
        print("PORTS 탭에서 포트 Visibility가 Private인지 확인하고 Open in Browser를 누르세요.",flush=True)
    elif not args.no_browser:
        threading.Timer(.4,webbrowser.open,args=(url,)).start()
    with server:
        try: server.serve_forever()
        except KeyboardInterrupt: pass
    return 0

if __name__=="__main__":
    sys.exit(main())
