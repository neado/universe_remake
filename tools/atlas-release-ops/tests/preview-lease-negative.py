import argparse,json,os,subprocess,sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import preview_capture as p
with TemporaryDirectory() as tmp:
    root=Path(tmp)
    other=root/'other-output-root';other.mkdir()
    (root/'preview-receipt.json').write_text(json.dumps({'leaseAtStartup':{'launch_id':'old'},'marker':'fixture'}))
    with patch.object(p,'official_status',return_value={'launch_id':'someone-else'}), \
         patch.object(p,'health',return_value=True), \
         patch.object(p.subprocess,'run',side_effect=AssertionError('must not call stop')):
        r=p.lease_info(argparse.Namespace(root=root))
        assert r['status']=='UNVERIFIED_OR_FOREIGN' and r['didStop'] is False
    with patch.object(p,'official_status',return_value={'launch_id':'old'}), \
         patch.object(p,'health',return_value=True), \
         patch.object(p.subprocess,'run',side_effect=AssertionError('must not call stop even if ownership observed')):
        r=p.lease_info(argparse.Namespace(root=root))
        assert r['status']=='OWNERSHIP_OBSERVED' and r['didStop'] is False
    lock=root/'mock-only-global-user-port.lock'
    with patch.object(p,'global_lock_path',return_value=lock):
        with p.global_preview_gate():
            try:
                with p.global_preview_gate():raise AssertionError('two roots held the same lease lock')
            except RuntimeError as e:assert 'Another release' in str(e)
            else:raise AssertionError('second starter was allowed')
    assert p.global_lock_path().parent==Path('/tmp')
    assert '4173-uid'+str(os.getuid()) in p.global_lock_path().name
print(json.dumps({'status':'PASS','cases':['foreign lease not stopped','observational ownership never stops',
  'different output roots contend on one fixed OS/runtime lock','no use of shared preview port in this test']}))
