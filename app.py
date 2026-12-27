import http.server
import socketserver
import socket
import os
import sys
import threading
import webbrowser

DEFAULT_PORT = int(os.environ.get("PORT", "8000"))
MAX_PORT_TRIES = 11


class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()


def get_lan_ip():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return None


def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.2)
        return s.connect_ex(("127.0.0.1", port)) == 0


def find_available_server(start_port, handler):
    # On Windows, SO_REUSEADDR allows silent port hijacking; disable it on Windows
    socketserver.ThreadingTCPServer.allow_reuse_address = (os.name != "nt")
    for port in range(start_port, start_port + MAX_PORT_TRIES):
        if is_port_in_use(port):
            continue
        try:
            httpd = socketserver.ThreadingTCPServer(("", port), handler)
            return httpd, port
        except OSError:
            continue
    raise RuntimeError(f"Tidak ada port kosong antara {start_port} dan {start_port + MAX_PORT_TRIES - 1}.")


if __name__ == "__main__":
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)

    no_browser = ("--no-browser" in sys.argv) or (os.environ.get("NO_BROWSER", "").lower() in ("1", "true", "yes"))

    handler = CustomHTTPRequestHandler
    handler.extensions_map.update({
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".svg": "image/svg+xml",
        ".ico": "image/x-icon",
        ".mp3": "audio/mpeg",
        ".json": "application/json",
    })

    httpd, port = find_available_server(DEFAULT_PORT, handler)
    url = f"http://localhost:{port}"
    lan_ip = get_lan_ip()

    with httpd:
        print("==================================================", flush=True)
        print(" KIOSK JADWAL SHALAT - SERVER AKTIF", flush=True)
        print("==================================================", flush=True)
        print(f" Buka di PC ini : {url}", flush=True)
        if lan_ip:
            print(f" Buka di jaringan: http://{lan_ip}:{port}", flush=True)
        print(" Tekan Ctrl+C untuk menghentikan server.", flush=True)
        print("==================================================", flush=True)

        if not no_browser:
            threading.Timer(0.8, lambda: webbrowser.open(url)).start()

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer dihentikan.", flush=True)
