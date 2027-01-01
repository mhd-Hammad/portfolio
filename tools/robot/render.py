"""Studio renders. usage: render.py [--fast] [--only name,name] [--out dir]"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector, Euler

ARGS = sys.argv
FAST = "--fast" in ARGS
OUT = ARGS[ARGS.index("--out") + 1] if "--out" in ARGS else os.path.join(HERE, "renders")
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "robot.blend"))
sc = bpy.context.scene
arm = bpy.data.objects["Robot"]

def srgb(h):
    c = int(h, 16) / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

# ---------------------------------------------------------------- studio
PAPER = (0.93, 0.775, 0.55, 1)
def cyclorama():
    import bmesh
    me = bpy.data.meshes.new("cyc")
    bm = bmesh.new()
    R = 2.6
    prof = [(y, 0.0) for y in (-9, -5, -2, 0.0, 4.2 - R)]
    for i in range(1, 17):
        a = (math.pi / 2) * i / 16
        prof.append((4.2 - R + R * math.sin(a), R - R * math.cos(a)))
    prof.append((4.2, 7.0))
    W = 12
    vs = []
    for y, z in prof:
        vs.append((bm.verts.new((-W, y, z)), bm.verts.new((W, y, z))))
    for i in range(len(vs) - 1):
        a, b = vs[i]; c, d = vs[i + 1]
        bm.faces.new((a, b, d, c))
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new("Cyclorama", me)
    sc.collection.objects.link(o)
    m = bpy.data.materials.new("paper"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = PAPER
    b.inputs["Roughness"].default_value = 0.92
    b.inputs["Specular IOR Level"].default_value = 0.2
    o.data.materials.append(m)
    return o

def area(name, loc, target, size, energy, color=(1, 1, 1), sy=None):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
    l.energy = energy; l.color = color
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o

cyclorama()
area("Key", (-2.6, -2.8, 3.2), (0, 0, 0.95), 3.0, 650, (1.0, 0.97, 0.93))
area("Fill", (3.4, -2.6, 1.6), (0, 0, 0.9), 4.0, 230, (0.95, 0.97, 1.0))
area("Rim", (1.7, 2.1, 2.9), (0, 0, 1.2), 1.2, 420, (1.0, 0.98, 0.95), sy=2.2)
area("Wall", (0, 1.2, 3.4), (0, 4.2, 1.3), 5.0, 650, (1.0, 0.96, 0.9), sy=2.0)
area("Rim2", (-1.8, 1.8, 2.2), (0, 0, 1.1), 1.0, 200)
w = sc.world or bpy.data.worlds.new("W"); sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (srgb("F2"), srgb("EC"), srgb("E1"), 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data); sc.collection.objects.link(cam)
sc.camera = cam

r = sc.render
r.engine = 'CYCLES'
sc.cycles.device = 'CPU'
r.resolution_x, r.resolution_y = (600, 800) if FAST else (1200, 1600)
r.resolution_percentage = 100
sc.cycles.samples = 32 if FAST else 96
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 8
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'None'
sc.view_settings.exposure = 0.1
r.image_settings.file_format = 'PNG'
r.film_transparent = False

def aim(loc, target, lens):
    cam.location = loc
    cam_data.lens = lens
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

ad = arm.animation_data
for t in ad.nla_tracks:
    t.mute = True

def set_pose(action, frame):
    if action is None:
        ad.action = bpy.data.actions["idle"]; frame = 0
    else:
        ad.action = bpy.data.actions[action]
    if ad.action_slot is None and len(ad.action.slots):
        ad.action_slot = ad.action.slots[0]
    sc.frame_set(frame)

def render(name, action, frame, cam_loc, cam_tgt, lens, yaw=0.0):
    if ONLY and name not in ONLY:
        return
    set_pose(action, frame)
    arm.rotation_euler = (0, 0, math.radians(yaw))
    aim(cam_loc, cam_tgt, lens)
    r.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", r.filepath)

FULL = ((0, -4.6, 1.0), (0, 0, 0.88), 70)
TQ = ((2.9, -3.6, 1.15), (0, 0, 0.88), 70)
views = [
    ("front", None, 0, *FULL, 0),
    ("three_quarter", None, 0, *TQ, 0),
    ("back", None, 0, *FULL, 180),
    ("head_closeup", None, 0, (0.48, -1.12, 1.70), (0, 0, 1.585), 100, 0),
    ("pose_talk_gesture", "talk_gesture", 36, (1.4, -4.3, 1.1), (0, 0, 0.9), 70, 0),
    ("pose_point", "point", 50, (1.6, -4.2, 1.15), (-0.15, 0, 0.92), 68, 0),
    ("pose_reach", "reach", 36, (2.6, -3.7, 1.2), (0, 0, 0.92), 70, 0),
    ("pose_think", "think", 60, (1.5, -4.3, 1.1), (0, 0, 0.9), 70, 0),
    ("pose_wave", "wave", 33, (1.0, -4.4, 1.1), (0, 0, 0.92), 70, 0),
]
extra = [
    ("pose_present", "present", 50, (1.0, -4.4, 1.05), (-0.2, 0, 0.9), 66, 0),
    ("pose_type", "type", 20, (2.6, -3.7, 1.25), (0, 0, 0.92), 70, 0),
    ("pose_walk", "walk", 6, (3.6, -2.8, 1.0), (0, 0, 0.88), 70, 0),
    ("pose_turn", "turn_to_camera", 24, (1.0, -4.4, 1.1), (0, 0, 0.9), 70, 0),
]
debug = [  # close-ups for clipping checks; only rendered when named via --only
    ("dbg_elbow_think", "think", 60, (0.9, -0.9, 1.45), (0.0, -0.05, 1.3), 60, 0),
    ("dbg_elbow_think_side", "think", 60, (-1.2, -0.3, 1.35), (-0.15, -0.05, 1.3), 60, 0),
    ("dbg_hip", None, 0, (0.9, -1.4, 0.95), (0.05, 0, 0.88), 70, 0),
    ("dbg_hip_walk", "walk", 6, (1.3, -1.2, 0.95), (0.05, 0, 0.85), 60, 0),
    ("dbg_shoulder", None, 0, (0.75, -0.65, 1.75), (0.17, 0, 1.40), 110, 0),
    ("dbg_think_face", "think", 60, (0.25, -1.0, 1.55), (0.0, -0.05, 1.47), 100, 0),
    ("dbg_hand", None, 0, (0.75, -0.75, 0.85), (0.19, 0, 0.80), 110, 0),
    ("dbg_head_side", None, 0, (-1.2, 0.0, 1.62), (0, 0, 1.60), 110, 0),
]
# ad-hoc poses: --pose action:frame[:cam] renders "p_<action>_<frame>" (cam: front|tq|side|back)
CAMS = {"front": ((0, -3.0, 1.15), (0, 0, 1.0), 60), "tq": ((2.0, -2.4, 1.25), (0, 0, 1.0), 60),
        "side": ((3.0, 0.0, 1.15), (0, 0, 1.0), 60), "otq": ((-2.0, -2.4, 1.25), (0, 0, 1.0), 60),
        "back": ((0.8, 3.0, 1.2), (0, 0, 1.0), 60), "legs": ((1.6, -2.2, 0.75), (0, 0, 0.62), 60),
        "hipback": ((-0.9, 1.5, 1.05), (0, 0, 0.88), 60), "hipfront": ((0.9, -1.5, 1.0), (0, 0, 0.88), 60),
        "arm": ((-0.9, -1.2, 1.5), (-0.15, 0, 1.2), 60)}
if "--pose" in ARGS:
    for spec in ARGS[ARGS.index("--pose") + 1].split(","):
        a, f, *c = spec.split(":")
        c = c[0] if c else "front"
        ONLY = None
        render(f"p_{a}_{f}_{c}", a, int(f), *CAMS[c], 0)
    sys.exit(0)
for v in views + extra + (debug if ONLY else []):
    render(*v)
