"""Mở trang web trên máy để xem thử. Khi đưa lên GitHub Pages thì không cần file này."""
import functools
import http.server
import pathlib
import socket
import sys
import webbrowser

PORT = 8123
URL = f"http://localhost:{PORT}/"


class Handler(http.server.SimpleHTTPRequestHandler):
    # Ghi rõ kiểu file, vì một số máy Windows khai báo sai kiểu của .js
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json; charset=utf-8",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def already_running():
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", PORT)) == 0


if __name__ == "__main__":
    open_browser = "--mo" in sys.argv
    if already_running():
        if open_browser:
            webbrowser.open(URL)
        sys.exit(0)
    folder = str(pathlib.Path(__file__).resolve().parent)
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", PORT), functools.partial(Handler, directory=folder)
    )
    if open_browser:
        webbrowser.open(URL)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
