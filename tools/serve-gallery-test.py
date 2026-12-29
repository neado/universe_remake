from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import sys

ROOT = Path(__file__).resolve().parent.parent / 'dist'
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4318
BLOCK_PDS = '--block-mercury-pds' in sys.argv


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = urlsplit(self.path).path
        if BLOCK_PDS and '/chunks/mercury-pds-' in path:
            self.send_error(503, 'Injected Mercury PDS load failure')
            return
        super().do_GET()


print(f'gallery-test-root={ROOT} port={PORT} block_mercury_pds={BLOCK_PDS}', flush=True)
ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
