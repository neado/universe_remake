"""Convert a successful exact-product capture report to one acceptance entry."""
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
assert target=="alpha-cen-ab"
assert all(r["native"][k] is True for k in ("entry","visual","observation","return"))
assert not r["errors"] and not r["webgl_errors"]
frames=r["frames"]
assert 8<=len(frames)<=16
assert len(frames)==len({f["sha256"] for f in frames})
def verify(m):
    file=Path(m["file"])
    assert sha256(file.read_bytes()).hexdigest()==m["sha256"],file
for item in frames:
    verify(item)
verify(r["sheet"])
build=sha256(("atlas-drift.html "+r["atlas_sha256"]+"\n"+
    "explore/atlas-explore.html "+r["explore_sha256"]+"\n").encode()).hexdigest()
evidence={"scope":"fixed-natural-v1","build":build,"targets":{target:{
    "progress":"candidate",
    "science":{"basis":"fiction-with-analogue","source":"https://doi.org/10.3847/1538-4365/ab775f",
       "label":"虚构 Cen 巨星云场；真实木星伽利略 732/886 nm 与 Hubble/Gemini 4.7 μm 的独立类比，不代表实测行星。",
       "checkedInEntry":True},
    "routes":{"atlas-orbit:"+target:{"build":build,"origin":"production-browser",
       "checks":dict.fromkeys(("entry","visual","observation","return"),"pass"),
       "artifact":str(a.proof),"observed":"Atlas G→半人马座→Cen 虚构气巨星近轨，热窗换云厚和实际木星图，关闭与 X 返回。",
       "browser":"Chromium "+r["browser"]}},
    "sheet":{"artifact":r["sheet"]["file"],"frames":frames},
    "note":"单目标冻结产物；Explore 无该目标入口，本次保持原字节，不表示本轮全目录回归。"
}}}
a.output.write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+"\n")
