"""Recompute every rectangular RGB measurement of a redacted technical replay receipt."""
import hashlib
import json
from pathlib import Path
import sys

from PIL import Image

sha=lambda data:hashlib.sha256(data).hexdigest()
package=Path(sys.argv[1]).resolve()
receipt=json.loads((package/"independent-technical-result.json").read_bytes())


def image(name,rect):
    p=package/name
    assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(package)
    x,y,w,h=rect
    with Image.open(p) as im:
        assert im.format=="PNG" and im.size==(1536,864)
        assert 0<=x<x+w<=im.width and 0<=y<y+h<=im.height
        return im.convert("RGB").crop((x,y,x+w,y+h)).tobytes()


def verify(value):
    if isinstance(value,dict):
        if {"files","rect","shaRGB","rgbMAE","changedMaxChannelAtLeast8","meanLuma709"}<=value.keys():
            a,b=(image(name,value["rect"]) for name in value["files"])
            assert [sha(a),sha(b)]==value["shaRGB"]
            flat=bytes(abs(x-y) for x,y in zip(a,b,strict=True))
            assert abs(sum(flat)/len(flat)-value["rgbMAE"])<1e-9
            assert sum(max(flat[i:i+3])>=8 for i in range(0,len(flat),3))==value["changedMaxChannelAtLeast8"]
            w=(.2126,.7152,.0722)
            l=[sum(sum(raw[ch::3])*weight for ch,weight in enumerate(w))/(len(raw)//3) for raw in (a,b)]
            assert all(abs(x-y)<1e-8 for x,y in zip(l,value["meanLuma709"],strict=True))
            assert abs(l[1]-l[0]-value["meanLumaDelta"])<1e-8
            return 1
        return sum(map(verify,value.values()))
    if isinstance(value,list):
        return sum(map(verify,value))
    return 0


count=verify(receipt)
assert count>0
base=package/"technical-replay"
assert sha((base/"native-proof.json").read_bytes())==receipt["manifest"]
assert sha((base/"report.json").read_bytes())==receipt["report"]
assert sha((package/"native-proof.json").read_bytes())==receipt["originalManifest"]
report=json.loads((base/"report.json").read_bytes())
assert (report["completed"] and report["closed"] and not report["errors"] and not report["warnings"]
        and all(i["trusted"] for i in report["inputs"]) and receipt["frames"]==len(report["frames"]))
assert report["id"]==receipt["id"] and report["build"]==receipt["build"] and report["sourceCommit"]==receipt["sourceCommit"]
assert {name:r["sha256"] for name,r in report["products"].items()}==receipt["products"]
assert receipt["lowSkim"]["restored"]["rgbMAE"]==0 and any(i.get("code")=="KeyR" and i["trusted"] for i in report["inputs"])
print(json.dumps({"verifiedMetrics":count,"trustedInputs":len(report["inputs"]),
                  "rgbMAE":receipt["primary"]["rgbMAE"],"restoredRGBMAE":receipt["lowSkim"]["restored"]["rgbMAE"],
                  "formalCoordinatorAcceptance":"pending"}))
