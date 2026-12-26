"""只在本机预览最新导出的双宠网页，不提供项目目录或其他文件。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PAGE = Path(__file__).resolve().parents[1] / 'dist/小小同桌.html'

class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] not in ('/', '/index.html'):
            self.send_error(404)
            return
        html = PAGE.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(html)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(html)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 48761), Preview) as httpd:
        print('http://127.0.0.1:48761/', flush=True)
        httpd.serve_forever()
