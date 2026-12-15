from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from unittest.mock import patch
import json, time
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import preview_capture as ops
class OldPreview(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers();self.wfile.write(b'other owner still working')
    def log_message(self,format,*args):pass
start=time.monotonic()
with ThreadingHTTPServer(('127.0.0.1',0),OldPreview) as server:
    runner=Thread(target=server.serve_forever,daemon=True);runner.start()
    with TemporaryDirectory(dir=Path.cwd()) as work, \
      patch.object(ops,'BASE',f'http://127.0.0.1:{server.server_port}'), \
      patch.object(ops,'official_status',return_value={'launch_id':None,'work_listening':False}), \
      patch.object(ops.subprocess,'Popen',side_effect=AssertionError('cannot start or stop foreign owner')):
        root=Path(work)
        try:ops.guarded_preview(root,'new-token',root/'preview.json')
        except RuntimeError as e:assert 'occupied' in str(e)
        else:raise AssertionError('must refuse actual unknown preview HTTP owner even when status says idle')
        assert not (root/'preview-start.log').exists()
        assert ops.request('/')[1]==b'other owner still working'
    server.shutdown()
print(json.dumps({'status':'PASS','sameExistingListenerStillResponds':True,
  'officialStateFixtureSaysIdle':True,'candidateProcessesStarted':0,'candidateProcessesStopped':0,
  'seconds':round(time.monotonic()-start,3)}))
