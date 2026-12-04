"""
从 ambientCG / Poly Haven API 拉取 CC0 金属/工业 PBR 贴图，
并从 NASA 3D Resources / HuggingFace 镜像拉取公开领域 (Public Domain) ISS 航天构件 GLB。
缓存目录：tools/blender/cache/{pbr, nasa}
"""
import json
import os
import sys
import urllib.request
import zipfile

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(SCRIPT_DIR, "cache")
PBR_DIR = os.path.join(CACHE_DIR, "pbr")
NASA_DIR = os.path.join(CACHE_DIR, "nasa")
os.makedirs(PBR_DIR, exist_ok=True)
os.makedirs(NASA_DIR, exist_ok=True)

HEADERS = {"User-Agent": "AtlasDriftBlenderPipeline/1.0 (https://science.nasa.gov)"}


def fetch_json(url, timeout=20):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_file(url, dest, timeout=45):
    if os.path.exists(dest) and os.path.getsize(dest) > 1024:
        print(f"[CACHE] {os.path.basename(dest)} ({os.path.getsize(dest)} B)")
        return True
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp, open(dest, "wb") as f:
        while True:
            chunk = resp.read(65536)
            if not chunk:
                break
            f.write(chunk)
    print(f"[DOWNLOADED] {os.path.basename(dest)} ({os.path.getsize(dest)} B)")
    return True


def fetch_polyhaven_metal():
    """Fetch CC0 metal plate / corrugated steel PBR textures from Poly Haven."""
    candidates = ["corrugated_iron_02", "metal_plate_02", "rusty_metal_02", "blue_metal_plate"]
    # First discover real texture IDs from Poly Haven API
    try:
        all_tex = fetch_json("https://api.polyhaven.com/assets?t=textures")
        metal_ids = [
            k for k, v in all_tex.items()
            if any(w in k.lower() or w in " ".join(v.get("tags", [])).lower() for w in ("metal", "plate", "steel", "panel"))
        ]
        print(f"[PolyHaven] Found {len(metal_ids)} metal textures, sample: {metal_ids[:8]}")
        chosen = next((m for m in candidates if m in all_tex), metal_ids[0] if metal_ids else None)
        if not chosen:
            return None
        files = fetch_json(f"https://api.polyhaven.com/files/{chosen}")
        out_sub = os.path.join(PBR_DIR, chosen)
        os.makedirs(out_sub, exist_ok=True)
        saved = {}
        for mtype in ("Diffuse", "nor_gl", "Rough", "Metal"):
            if mtype in files and "2k" in files[mtype]:
                fmt = "jpg" if "jpg" in files[mtype]["2k"] else next(iter(files[mtype]["2k"].keys()))
                info = files[mtype]["2k"][fmt]
                ext = "jpg" if fmt == "jpg" else "png"
                dest = os.path.join(out_sub, f"{chosen}_{mtype}.{ext}")
                download_file(info["url"], dest)
                saved[mtype] = dest
        return {"source": "PolyHaven", "asset": chosen, "maps": saved}
    except Exception as e:
        print(f"[PolyHaven WARN] {e}")
        return None


def fetch_ambientcg_metal():
    """Fallback/extra CC0 metal material from ambientCG v3 API."""
    try:
        data = fetch_json("https://ambientcg.com/api/v3/assets?type=material&q=metal,plates&sort=popular&include=downloads")
        results = data.get("results", data.get("content", []))
        if not results:
            return None
        asset = results[0]
        aid = asset.get("assetId")
        dls = asset.get("downloadData", {}).get("files", [])
        zip_url = None
        for f in dls:
            if f.get("attribute") == "1K-JPG" or f.get("attribute") == "2K-JPG":
                zip_url = f.get("downloadLink")
                if f.get("attribute") == "2K-JPG":
                    break
        if not zip_url:
            return None
        zip_path = os.path.join(PBR_DIR, f"{aid}.zip")
        download_file(zip_url, zip_path)
        out_sub = os.path.join(PBR_DIR, aid)
        os.makedirs(out_sub, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(out_sub)
        return {"source": "ambientCG", "asset": aid, "dir": out_sub}
    except Exception as e:
        print(f"[ambientCG WARN] {e}")
        return None


def fetch_nasa_iss_glb():
    """Fetch Public Domain NASA ISS GLB from nasa/NASA-3D-Resources."""
    urls = [
        ("ISS_stationary.glb", "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/International%20Space%20Station%20(ISS)%20(A)/ISS_stationary.glb"),
        ("ISS_2016.glb", "https://science.nasa.gov/wp-content/uploads/2023/12/iss_stationary.glb"),
    ]
    for fname, url in urls:
        dest = os.path.join(NASA_DIR, fname)
        try:
            if download_file(url, dest, timeout=60):
                return {"source": "NASA-3D-Resources", "file": dest, "bytes": os.path.getsize(dest)}
        except Exception as e:
            print(f"[NASA WARN] {fname}: {e}")
    return None


if __name__ == "__main__":
    summary = {
        "polyhaven": fetch_polyhaven_metal(),
        "ambientcg": fetch_ambientcg_metal(),
        "nasa": fetch_nasa_iss_glb(),
    }
    manifest = os.path.join(CACHE_DIR, "external_assets.json")
    with open(manifest, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print(json.dumps(summary, indent=2))
