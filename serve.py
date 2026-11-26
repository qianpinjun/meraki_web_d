import http.server
import socket
import threading
import os

PORT = 8080
ROOT = os.path.dirname(os.path.abspath(__file__))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()


class IPv6Server(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6


def run_v4():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), NoCacheHandler)
    print(f"Serving IPv4 at http://127.0.0.1:{PORT}", flush=True)
    srv.serve_forever()


def run_v6():
    try:
        srv = IPv6Server(("::1", PORT), NoCacheHandler)
        print(f"Serving IPv6 at http://[::1]:{PORT}", flush=True)
        srv.serve_forever()
    except OSError as e:
        print(f"IPv6 bind skipped ({e})", flush=True)


if __name__ == "__main__":
    t = threading.Thread(target=run_v6, daemon=True)
    t.start()
    run_v4()
