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
assert target=="carina-e"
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
    "science":{"basis":"fiction-with-analogue","source":"https://doi.org/10.1029/2022JE007189",
       "label":"虚构 Carina e 的甲烷、压力与霾单线模型；Irwin 等原始观测为真实天王星和海王星，不是该星谱线。",
       "checkedInEntry":True},
    "routes":{"atlas-orbit:"+target:{"build":build,"origin":"production-browser",
       "checks":dict.fromkeys(("entry","visual","observation","return"),"pass"),
       "artifact":str(a.proof),"observed":"Atlas G→船底座→Carina e 近轨，比较压力/霾、匹配参考线心再探线翼、查看真实冰巨星光谱、Esc 与 X。",
       "browser":"Chromium "+r["browser"]}},
    "sheet":{"artifact":r["sheet"]["file"],"frames":frames},
    "note":"单目标精确冻结产物；Explore 无此目标入口并按字节复用。目标本来不可着陆，未做手机硬件性能验收。"
}}}
a.output.write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+"\n")
