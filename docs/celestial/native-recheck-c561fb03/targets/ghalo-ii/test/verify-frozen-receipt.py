"""Offline cross-check of a staged native proof. No game launch or write."""
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess
import sys

from PIL import Image


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def hashfile(p):
    return sha256(p.read_bytes()).hexdigest()


def check(ok, label):
    if not ok:
        raise ValueError(label)


def file_for(base, name):
    p = base / name
    check(not Path(name).is_absolute() and p.is_file() and not p.is_symlink(), name)
    check(p.resolve().is_relative_to(base.resolve()), name)
    return p


def verify(manifest, checker):
    base = manifest.parent
    m = load(manifest)
    tid = m["id"]
    route = "atlas-orbit:" + tid
    check(list(m["routes"]) == [route], "route")
    d = m["routes"][route]
    r = load(file_for(base, d["report"]["file"]))
    check(r["completed"] and r["closed"] and not r.get("failure"), "closure")
    check(r["id"] == tid and r["route"] == route, "target")
    check(r["queue"]["id"] == tid and r["queue"]["routes"] == [route], "recorded registry routes")
    check(d["kind"] == r["kind"] == "native-instrument", "instrument scope")
    check(m["products"] == r["products"] and m["frames"] == r["frames"], "artifacts")
    check(m["sourceCommit"] == r["sourceCommit"] and m["build"] == r["build"], "build")
    check(not r["errors"] and not r["warnings"], "render warnings/errors")
    inputs = r["inputs"]
    check(all(i["trusted"] for i in inputs), "trusted inputs")
    check({"Digit4", "KeyG", "Escape", "KeyX"} <= {i.get("code") for i in inputs}, "route keys")
    check(r["reset"]["initial"] == r["reset"]["again"], "reopen reset")
    samples = {s["tag"]: s for s in r["samples"]}
    check(samples["entry"]["focusInside"] and samples["reopen"]["focusInside"], "entry focus")
    check(samples["escape"]["focusLaunch"] == samples["button-close"]["focusLaunch"] == tid,
          "restored focus")
    neighbor = samples["neighbor-instrument"]
    check(neighbor["dialog"] != tid and neighbor["launches"] == [neighbor["dialog"]], "neighbor isolation")
    final = samples["return-map"]
    check(final["view"] == "solar" and (final.get("moon") or final.get("parent")) == tid, "map return")
    view = (r["viewport"]["width"], r["viewport"]["height"])
    for c in m["frames"] + [s["capture"] for s in samples.values() if s.get("capture")]:
        p = file_for(base, c["file"])
        check(hashfile(p) == c["sha256"], "source hash: " + c["file"])
        with Image.open(p) as im:
            im.load()
            check(im.size == view and im.format == "PNG", "source viewport: " + c["file"])
    delta = r["change"]
    check(delta["channel"] == "instrument-renderer", "renderer")
    check(all(delta[k] == d["change"][k] for k in ["action", "channel", "before", "after"]), "change")
    check(set(delta["files"]) <= {f["file"] for f in m["frames"]}, "actual comparisons")
    x, y, w, h = delta["rect"]
    check(0 <= x < x+w <= view[0] and 0 <= y < y+h <= view[1], "ROI")
    images = []
    for filename in delta["files"]:
        with Image.open(file_for(base, filename)) as im:
            images.append(im.convert("RGB").crop((x, y, x+w, y+h)).tobytes())
    check(len(images) == 2 and [sha256(v).hexdigest() for v in images] == delta["shaRGB"], "ROI SHA")
    flat = bytes(abs(a-b) for a, b in zip(*images, strict=True))
    mae = sum(flat) / len(flat)
    threshold_count = sum(max(flat[i:i+3]) >= 8 for i in range(0, len(flat), 3))
    check(mae > 0 and math.isclose(mae, delta["rgbMAE"], abs_tol=1e-8), "ROI pixel MAE")
    check(threshold_count == delta["changedMaxChannelAtLeast8"], "ROI changes >= 8")
    check(len(flat) == w*h*3 and delta["pixels"] == w*h, "ROI sample size")
    if "control" in r:
        with Image.open(file_for(base,r["control"]["file"])) as im:
            roi=im.convert("RGB").crop((x,y,x+w,y+h)).tobytes()
        check(roi==images[0] and r["control"]["shaRGB"]==delta["shaRGB"][0]
              and r["control"]["rgbMAE"]==0,"A→B→A same ROI restores exactly")
    if "stableArea" in r:
        area=r["stableArea"]
        sx,sy,sw,sh=area["rect"]
        check(0<=sx<sx+sw<=view[0] and 0<=sy<sy+sh<=view[1],"reference area")
        values=[]
        for file in area["files"]:
            with Image.open(file_for(base,file)) as im:
                values.append(sha256(im.convert("RGB").crop((sx,sy,sx+sw,sy+sh)).tobytes()).hexdigest())
        check(values[0]==values[1] and values==area["shaRGB"],"unchanged area")
    out = subprocess.check_output(["node", str(checker), str(manifest)], text=True)
    check(json.loads(out) == load(base/"local-verification.json"), "checker output")
    return {"id":tid, "frames": len(m["frames"]), "trustedInputs": len(inputs),
            "roiRGBMAE": mae, "changedMaxChannelAtLeast8": threshold_count, "phase": r["trial"],
            "scope":"local evidence cross-check only; not coordinator acceptance"}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 test/verify-frozen-receipt.py /path/to/native-proof.json")
    manifest = Path(sys.argv[1]).resolve()
    checker = Path(__file__).resolve().parents[1]/"tools/celestial-native-proof.mjs"
    print(json.dumps(verify(manifest, checker), ensure_ascii=False, indent=2))
