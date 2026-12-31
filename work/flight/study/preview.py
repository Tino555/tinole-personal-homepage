from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit

page = Path(__file__).resolve().parents[3] / 'outputs' / 'tinole-render-study.html'

class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        path = urlsplit(self.path).path
        if path in ('/gridworks/', '/gridworks/index.html'):
            target = page.parent / 'tinole-orbit/gridworks/index.html'
        elif path.startswith('/pixel/'):
            name = 'pixel/index.html' if path == '/pixel/' else path[1:]
            public = page.parent / 'tinole-orbit'
            files = (public / 'pixel-files.txt').read_text().splitlines()
            target = public / name if name in files else None
        elif path == '/':
            target = page
        else:
            target = None
        if not target or not target.is_file():
            self.send_error(404)
            return
        data = target.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(target.name)[0] or 'application/octet-stream')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', len(data))
        self.end_headers()
        self.wfile.write(data)

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1',4174), Preview).serve_forever()
