"""Read and hash final exact-product evidence before writing one acceptance entry."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json

p=ArgumentParser()
p.add_argument("proof",type=Path)
p.add_argument("output",type=Path)
a=p.parse_args()
r=json.loads(a.proof.read_text())
target=r["id"]
assert target=="gargantua-edmunds"
assert all(r["native"][k] is True for k in ("entry","visual","observation","return"))
assert not r["errors"] and not r["webgl_errors"]
frames=r["frames"]
assert 8<=len(frames)<=16 and any(f["origin"]=="game-capture" for f in frames)
assert len(frames)==len({f["sha256"] for f in frames})
for item in [*frames,r["sheet"]]:
    assert sha256(Path(item["file"]).read_bytes()).hexdigest()==item["sha256"],item["file"]
build=sha256(("atlas-drift.html "+r["atlas_sha256"]+"\n"+
              "explore/atlas-explore.html "+r["explore_sha256"]+"\n").encode()).hexdigest()
evidence={"scope":"fixed-natural-v1","build":build,"targets":{target:{
    "progress":"candidate",
    "science":{"basis":"fiction-with-analogue","source":"https://doi.org/10.1029/2020JE006713",
       "label":"虚构埃德蒙兹的温度和荒漠，Mars Odyssey/THEMIS 实拍为独立火星类比，模型不能推断真实气候。",
       "checkedInEntry":True},
    "routes":{"atlas-orbit:"+target:{"build":build,"origin":"production-browser",
       "checks":dict.fromkeys(("entry","visual","observation","return"),"pass"),
       "artifact":str(a.proof),"observed":"Atlas G→卡冈图雅→埃德蒙兹近轨，改变当地时刻及尘盖、取样、查看火星实拍和退出。",
       "browser":"Chromium "+r["browser"]}},
    "sheet":{"artifact":r["sheet"]["file"],"frames":frames},
    "note":"单目标精确冻结产物；Explore 无此目标入口并按字节复用。旧着陆单元探针通过，未做实机着陆或手机硬件验收。"
}}}
a.output.write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+"\n")
