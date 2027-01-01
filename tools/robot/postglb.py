"""Shrink the exported GLB: drop animation channels that never move.

- scale channels equal to the node's rest scale -> removed
- translation channels equal to the rest translation -> removed (except KEEP_T nodes, which are
  collapsed to a single key instead so every clip still writes root/hips position)
- rotation channels that are constant -> collapsed to one key (still written by every clip)
Then unused accessors / bufferViews are compacted out of the binary chunk.
usage: run.sh postglb.py robot.glb   (or import and call strip(path))
"""
import json, struct, sys
import numpy as np

KEEP_T = {"root", "hips"}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
CTYPE = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}

def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, total = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67
    off = 12; js = None; bin_ = b""
    while off < total:
        ln, typ = struct.unpack_from("<II", data, off); off += 8
        chunk = data[off:off + ln]; off += ln
        if typ == 0x4E4F534A: js = json.loads(chunk)
        elif typ == 0x004E4942: bin_ = bytes(chunk)
    return js, bin_

def write_glb(path, js, bin_):
    j = json.dumps(js, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    bin_ += b"\0" * (-len(bin_) % 4)
    total = 12 + 8 + len(j) + 8 + len(bin_)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(j), 0x4E4F534A)); f.write(j)
        f.write(struct.pack("<II", len(bin_), 0x004E4942)); f.write(bin_)

def acc_array(js, bin_, i):
    a = js["accessors"][i]; bv = js["bufferViews"][a["bufferView"]]
    n = NCOMP[a["type"]]; dt = CTYPE[a["componentType"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride")
    item = np.dtype(dt).itemsize * n
    if stride and stride != item:
        raw = np.frombuffer(bin_, np.uint8, a["count"] * stride, start).reshape(a["count"], stride)[:, :item]
        return np.frombuffer(raw.tobytes(), dt).reshape(a["count"], n)
    return np.frombuffer(bin_, dt, a["count"] * n, start).reshape(a["count"], n)

def strip(path, tol=1e-5, verbose=True):
    js, bin_ = read_glb(path)
    nodes = js["nodes"]
    extra = bytearray()  # new data appended after the original binary
    def new_acc(arr, typ):
        arr = np.ascontiguousarray(arr, np.float32)
        off = len(bin_) + len(extra)
        pad = -off % 4; extra.extend(b"\0" * pad); off += pad
        extra.extend(arr.tobytes())
        js["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": arr.nbytes})
        flat = arr.reshape(len(arr), -1)
        js["accessors"].append({"bufferView": len(js["bufferViews"]) - 1, "componentType": 5126,
                                "count": len(arr), "type": typ,
                                "min": flat.min(0).tolist(), "max": flat.max(0).tolist()})
        return len(js["accessors"]) - 1
    t0 = new_acc(np.zeros((1, 1)), "SCALAR")
    stats = {"dropped": 0, "collapsed": 0, "kept": 0}
    for anim in js.get("animations", []):
        chans, samplers = [], []
        for ch in anim["channels"]:
            s = anim["samplers"][ch["sampler"]]
            node = nodes[ch["target"]["node"]]; path_ = ch["target"]["path"]
            vals = acc_array(js, bin_, s["output"])
            const = np.abs(vals - vals[0]).max() < tol
            rest = {"translation": node.get("translation", [0, 0, 0]),
                    "rotation": node.get("rotation", [0, 0, 0, 1]),
                    "scale": node.get("scale", [1, 1, 1])}[path_]
            at_rest = const and np.abs(vals[0] - np.array(rest)).max() < tol
            if path_ == "scale" and at_rest or (path_ == "translation" and at_rest and node.get("name") not in KEEP_T):
                stats["dropped"] += 1
                continue
            if const:
                out = new_acc(vals[:1], {3: "VEC3", 4: "VEC4"}[vals.shape[1]])
                s = {"input": t0, "output": out, "interpolation": "LINEAR"}
                stats["collapsed"] += 1
            else:
                stats["kept"] += 1
            samplers.append(dict(s))
            chans.append({"sampler": len(samplers) - 1, "target": ch["target"]})
        anim["channels"], anim["samplers"] = chans, samplers
    bin_ = bin_ + bytes(extra)
    # ---- compact: keep only accessors / bufferViews that are referenced
    used_acc = set()
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            used_acc.update(p["attributes"].values())
            if "indices" in p: used_acc.add(p["indices"])
            for t in p.get("targets", []): used_acc.update(t.values())
    for sk in js.get("skins", []):
        if "inverseBindMatrices" in sk: used_acc.add(sk["inverseBindMatrices"])
    for a in js.get("animations", []):
        for s in a["samplers"]: used_acc.update((s["input"], s["output"]))
    acc_map = {o: n for n, o in enumerate(sorted(used_acc))}
    used_bv = {js["accessors"][i]["bufferView"] for i in used_acc if "bufferView" in js["accessors"][i]}
    used_bv |= {im["bufferView"] for im in js.get("images", []) if "bufferView" in im}
    bv_map, newbin, new_bvs = {}, bytearray(), []
    for o in sorted(used_bv):
        bv = dict(js["bufferViews"][o])
        newbin.extend(b"\0" * (-len(newbin) % 4))
        st = bv.get("byteOffset", 0)
        chunk = bin_[st:st + bv["byteLength"]]
        bv["byteOffset"] = len(newbin); newbin.extend(chunk)
        bv_map[o] = len(new_bvs); new_bvs.append(bv)
    new_accs = []
    for o in sorted(used_acc):
        a = dict(js["accessors"][o])
        if "bufferView" in a: a["bufferView"] = bv_map[a["bufferView"]]
        new_accs.append(a)
    js["accessors"], js["bufferViews"] = new_accs, new_bvs
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            p["attributes"] = {k: acc_map[v] for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] = acc_map[p["indices"]]
            if "targets" in p: p["targets"] = [{k: acc_map[v] for k, v in t.items()} for t in p["targets"]]
    for sk in js.get("skins", []):
        if "inverseBindMatrices" in sk: sk["inverseBindMatrices"] = acc_map[sk["inverseBindMatrices"]]
    for a in js.get("animations", []):
        for s in a["samplers"]:
            s["input"] = acc_map[s["input"]]; s["output"] = acc_map[s["output"]]
    for im in js.get("images", []):
        if "bufferView" in im: im["bufferView"] = bv_map[im["bufferView"]]
    js["buffers"] = [{"byteLength": len(newbin) + (-len(newbin) % 4)}]
    write_glb(path, js, bytes(newbin))
    if verbose:
        print("postglb:", stats)
    return stats

if __name__ == "__main__":
    for p in [a for a in sys.argv[1:] if a.endswith(".glb")]:
        strip(p)
