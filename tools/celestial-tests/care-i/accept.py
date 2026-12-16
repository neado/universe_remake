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
assert target=="care-i"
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
    "science":{"basis":"fiction-with-analogue","source":"https://www.jpl.nasa.gov/images/pia00834-nims-g1-observation-of-europa/",
       "label":"虚构卫星的水冰反射与带深都为示意；NASA/JPL 木卫二 PIA00834 是单独的真实观测类比。",
       "checkedInEntry":True},
    "routes":{"atlas-orbit:"+target:{"build":build,"origin":"production-browser",
       "checks":dict.fromkeys(("entry","visual","observation","return"),"pass"),
       "artifact":str(a.proof),"observed":"Atlas G→船底座→Keel Ice 近轨；切换到 2.00 µm 带深，对比不同冰粒和暗色杂质，查看离线木卫二原图，Esc 恢复焦点、重新打开恢复默认、X 退出。",
       "browser":"Chromium "+r["browser"]}},
    "sheet":{"artifact":r["sheet"]["file"],"frames":frames},
    "note":"单目标精确冻结产物；Explore 无此目标入口并按字节复用。本证据只验证原生近轨，未做手机硬件性能验收。"
}}}
a.output.write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+"\n")
