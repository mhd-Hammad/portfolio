"""Clipping check: for every clip (sampled frames) find vertices of one part that end up inside the
solid volume of a lofted shell on another bone (geo.VOLS). Reports pairs that penetrate deeper when
animated than at rest. usage: clipcheck.py [--step N] [--only clip,clip] [--margin m]"""
import os, sys, math, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, numpy as np
from mathutils import Matrix
import geo, rig, anim, build

A = sys.argv
STEP = int(A[A.index("--step") + 1]) if "--step" in A else 5
ONLY = A[A.index("--only") + 1].split(",") if "--only" in A else None
MARGIN = float(A[A.index("--margin") + 1]) if "--margin" in A else 0.0015

build.reset()
parts = geo.build_robot()
info = []
SKIP = ("core", "rod", "ball", "ring", "_k", "cap", "accent", "visor", "helmet", "abdomen", "sole")
for o, b in parts:
    if any(k in o.name for k in SKIP):
        continue
    v = np.array([tuple(o.matrix_world @ x.co) for x in o.data.vertices])
    info.append((o.name, b, v))

# volume grids: r(z, phi) in the volume bone's rest space
NZ, NP = 48, 96
vols = []
for name, bone, prof, z0, z1, cx, cy in geo.VOLS:
    zs = np.linspace(z0, z1, NZ); phis = np.linspace(-math.pi, math.pi, NP, endpoint=False)
    R = np.zeros((NZ, NP))
    for i, z in enumerate(zs):
        for j, ph in enumerate(phis):
            th = ph
            for _ in range(6):
                x, y = prof(z, th)
                a = math.atan2(x, -y)
                d = (ph - a + math.pi) % (2 * math.pi) - math.pi
                th += d
            x, y = prof(z, th)
            R[i, j] = math.hypot(x, y)
    vols.append((name, bone, z0, z1, cx, cy, R, R.max()))

def depths(pts, vol):
    name, bone, z0, z1, cx, cy, R, rmax = vol
    x = pts[:, 0] - cx; y = pts[:, 1] - cy; z = pts[:, 2]
    r = np.hypot(x, y)
    m = (z > z0) & (z < z1) & (r < rmax)
    if not m.any():
        return 0.0
    zi = np.clip(((z[m] - z0) / (z1 - z0) * (NZ - 1)).round().astype(int), 0, NZ - 1)
    ph = np.arctan2(x[m], -y[m])
    pj = (((ph + math.pi) / (2 * math.pi)) * NP).round().astype(int) % NP
    d = R[zi, pj] - r[m]
    return float(d.max()) if len(d) else 0.0

arm_obj = rig.build_armature()
solver = rig.Solver(arm_obj)
bones = arm_obj.pose.bones

def deform():
    bpy.context.view_layer.update()
    return {pb.name: np.array(arm_obj.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()) for pb in bones}

def check(D):
    out = {}
    for pname, pb_name, v in info:
        M = D[pb_name]
        vw = v @ M[:3, :3].T + M[:3, 3]
        for vol in vols:
            if vol[1] == pb_name or vol[0] == pname:
                continue
            Mi = np.linalg.inv(D[vol[1]])
            vl = vw @ Mi[:3, :3].T + Mi[:3, 3]
            d = depths(vl, vol)
            if d > MARGIN:
                out[(pname, vol[0])] = d
    return out

sol = solver.solve(anim.finalize(dict(anim.copy_stand(), arm_space="chest", feet_space="root")))
solver.apply(sol)
rest = check(deform())
print("static overlaps in stand pose (by design or not):")
for k, d in sorted(rest.items(), key=lambda kv: -kv[1])[:25]:
    print(f"   {d*1000:5.1f} mm  {k[0]} -> {k[1]}")
worst = collections.defaultdict(lambda: (0.0, None))
for name, dur, spec in anim.all_actions():
    if ONLY and name not in ONLY:
        continue
    nfr = int(round(dur * anim.FPS))
    for fr in range(0, nfr + 1, STEP):
        solver.apply(solver.solve(spec(fr / anim.FPS)))
        for k, d in check(deform()).items():
            if d > rest.get(k, 0.0) + 0.002 and d > worst[k][0]:
                worst[k] = (d, f"{name}@{fr}")
print("animated penetrations (deeper than in stand pose by >2 mm):")
for k, (d, where) in sorted(worst.items(), key=lambda kv: -kv[1][0]):
    print(f"   {d*1000:5.1f} mm  {k[0]} -> {k[1]}   worst at {where}")
print("done")
