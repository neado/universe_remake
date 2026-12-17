"""Recompute every rectangular RGB measurement of a redacted technical replay receipt."""
import hashlib
import json
import math
import re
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
if report["id"]=="t1g-i":
    assert receipt["lowSkim"]["restored"]["rgbMAE"]==0 and any(i.get("code")=="KeyR" and i["trusted"] for i in report["inputs"])
    restored=receipt["lowSkim"]["restored"]["rgbMAE"]
elif report["id"]=="t1e-i":
    assert receipt["baselineRecovery"]["rgbMAE"]==receipt["orbit"]["restored"]["rgbMAE"]==0
    op=report["orbitTrial"]
    assert op["first"]==op["recovered"]
    states=[op["first"],op["home"],op["end"]]
    points=[]
    for s,record in zip(states,receipt["orbit"]["samples"],strict=True):
        percent=record["percent"]
        dist=.02925*149597870.7*(.692/(3*.09*332946))**(1/3)*percent/100
        hours=2*math.pi*math.sqrt(dist**3/(398600.44*.692))/3600
        assert s["percent"]==f"{percent}%" and s["stats"].startswith(f"{dist:,.0f} km · {hours:.1f} h · ")
        assert record["km"]==round(dist) and record["hours"]==round(hours,1)
        x,y,w,h=1068,299,122,113
        pixels=image(record["file"],(x,y,w,h))
        bright=[i//3 for i in range(0,len(pixels),3) if min(pixels[i:i+3])>=242]
        assert len(bright)==record["whiteCorePixels"]
        spot=[sum(i%w for i in bright)/len(bright)+x+.5,sum(i//w for i in bright)/len(bright)+y+.5]
        assert spot==record["centroidXY"]
        points.append(spot)
    delta=receipt["orbit"]["delta34to65"]
    assert delta["km"]==26783 and delta["hours"]==27.5 and math.dist(points[0],points[2])==delta["centroidDistancePx"]
    restored=receipt["baselineRecovery"]["rgbMAE"]
elif report["id"]=="sir3-i":
    assert report["reverseTest"]["first"]==report["reverseTest"]["recovered"]
    assert report["basin"]["first"]==report["basin"]["recovered"]!=report["basin"]["changed"]
    assert receipt["baselineRecovery"]["rgbMAE"]==receipt["reversedContours"]["restored"]["rgbMAE"]==0
    restored=receipt["baselineRecovery"]["rgbMAE"]
elif report["id"]=="sir3-ii":
    assert report["opposed"]["first"]==report["opposed"]["recovered"]!=report["opposed"]["changed"]
    assert receipt["opposedLight"]["restored"]["rgbMAE"]==receipt["transect"]["restored"]["rgbMAE"]==0
    scan=report["transect"]
    rebuilt=[]
    for k,portion in [("first",50),("home",15),("end",85),("recovered",50)]:
        state=scan[k]
        assert state["line"]==f"{portion}%" and state["state"]==scan["first"]["state"]
        points=re.findall(r"([ML])(\d+) (-?\d+\.\d+)",state["path"])
        assert len(points)>=170 and points[0][0]=="M"
        y=[float(p[2]) for p in points]
        value=float(re.search(r"(\d+\.\d+)% R",state["value"]).group(1))
        computed=(max(y)-min(y))*100/470
        assert abs(computed-value)<.0072
        rebuilt.append(dict(line=portion,readoutPctR=value,pathRangePctR=computed,points=len(y),pathSHA256=sha(state["path"].encode())))
    assert rebuilt==receipt["transect"]["samples"] and rebuilt[0]==rebuilt[-1]
    assert round(rebuilt[2]["readoutPctR"]-rebuilt[0]["readoutPctR"],2)==-.94
    restored=receipt["opposedLight"]["restored"]["rgbMAE"]
else:
    raise ValueError("Unsupported technical receipt")
print(json.dumps({"verifiedMetrics":count,"trustedInputs":len(report["inputs"]),
                  "rgbMAE":receipt["primary"]["rgbMAE"],"restoredRGBMAE":restored,
                  "formalCoordinatorAcceptance":"pending"}))
