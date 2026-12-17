"""Recalculate the released instrument evidence checks; never launches a game."""
import hashlib
import json
from pathlib import Path
import runpy
import sys
from PIL import Image

home=Path(__file__).resolve().parent
verify=runpy.run_path(str(home/"verify-frozen-receipt.py"))["verify"]
trial=home.parent
report=json.loads((trial/"report.json").read_bytes())
proof=trial/"native-proof.json"
out=verify(proof,trial/"tools/celestial-native-proof.mjs")
tid=report["id"]
assert tid == "dyson-relay-inner"
assert report["protocol"]=="independent-instrument-reverse-replay-v1"
assert report["reset"]["initial"]==report["reset"]["again"]==report["reset"]["afterMap"]
assert list(report["maps"])==["catalog","return-map","return-map-again"]
assert all(x["visible"] and x["selected"]==tid for x in report["maps"].values())
samples={s["tag"]:s for s in report["samples"]}
assert samples["map-reopen"]["dialog"]==tid and samples["map-reopen"]["focusInside"]
assert samples["map-reopen-escape"]["focusLaunch"]==tid
assert samples["return-map-again"]["view"]=="solar"
assert sum(i.get("code")=="KeyX" and i["trusted"] for i in report["inputs"])>=2
assert sum(i.get("code")=="Digit4" and i["trusted"] for i in report["inputs"])>=2
def roi(name,rect):
    im=trial/name
    assert im.resolve().is_relative_to(trial.resolve())
    x,y,w,h=rect
    with Image.open(im) as obj:
        assert obj.size==(1536,864) and 0<=x<x+w<=1536 and 0<=y<y+h<=864
        return obj.convert("RGB").crop((x,y,x+w,y+h)).tobytes()
for d in report["comparisons"]:
    a,b=[roi(p,d["rect"]) for p in d["files"]]
    assert d["shaRGB"]==[hashlib.sha256(x).hexdigest() for x in (a,b)]
    flat=bytes(abs(a-b) for a,b in zip(a,b,strict=True))
    assert abs(sum(flat)/len(flat)-d["rgbMAE"])<1e-8
    assert sum(max(flat[i:i+3])>=8 for i in range(0,len(flat),3))==d["changedMaxChannelAtLeast8"]
d=report["change"]
assert d["before"]=="100%" and d["after"]=="0%"
assert d["rect"]==[834,255,200,200] and d["pixels"]==40000
assert d["changedMaxChannelAtLeast8"]==5389
rec=report["control"]
a,b=[roi(p,d["rect"]) for p in [d["files"][0],rec["file"]]]
assert a==b and rec["shaRGB"]==hashlib.sha256(a).hexdigest() and rec["rgbMAE"]==0
fg=report["stableArea"]
assert fg["rect"]==[46,484,154,61] and fg["files"]==d["files"]
a,b=[roi(p,fg["rect"]) for p in fg["files"]]
assert a==b and fg["shaRGB"]==[hashlib.sha256(x).hexdigest() for x in (a,b)]
esc=[e for e in report["inputs"] if e["type"]=="keydown" and e.get("code")=="Escape"]
assert len(esc)==2 and all(e["trusted"] for e in esc)
assert esc[0]["tag"]=="INPUT" and "relayPhase" in esc[0]["data"]
assert esc[0]["t"]<samples["escape"]["t"]<samples["map-reopen"]["t"]<esc[1]["t"]<samples["map-reopen-escape"]["t"]
assert samples["escape"]["focusLaunch"]==tid and samples["map-reopen-escape"]["focusLaunch"]==tid
for d in report.get("extraRecovery",[]):
    a,b=[roi(d[k],d["rect"]) for k in ("reference","file")]
    assert a==b and d["shaRGB"]==hashlib.sha256(a).hexdigest() and d["rgbMAE"]==0
out.update({"formalCoordinatorAcceptance":"pending","comparisonsVerified":len(report["comparisons"]),
            "restoredRgbMAE":report["control"]["rgbMAE"],"restoredExtras":report.get("extraRecovery",[]),
            "mapReentryAndFocusVerified":True})
print(json.dumps(out,ensure_ascii=False,indent=2))
