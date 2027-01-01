"""Armature, skinning and a small pose solver (FK params + analytic two-bone IK)."""
import bpy, math
from mathutils import Vector, Quaternion, Matrix
import geo

rad = math.radians

def bone_table():
    B = {}  # name: (head, tail, parent)
    B["root"] = ((0, 0, 0), (0, 0.25, 0), None)
    B["hips"] = ((0, 0, 0.98), (0, 0, 1.07), "root")
    B["spine"] = ((0, 0, 1.07), (0, 0, 1.21), "hips")
    B["chest"] = ((0, 0, 1.21), (0, 0, 1.45), "spine")
    B["neck"] = ((0, 0.006, 1.45), (0, 0.006, 1.545), "chest")
    B["head"] = ((0, 0.006, 1.545), (0, 0.006, 1.73), "neck")
    for s, sx in (("L", 1), ("R", -1)):
        X = geo.SHX * sx
        B[f"shoulder.{s}"] = ((0.03*sx, 0, 1.41), (0.17*sx, 0, 1.405), "chest")
        B[f"upper_arm.{s}"] = ((X, 0, 1.395), (X, 0, 1.115), f"shoulder.{s}")
        B[f"forearm.{s}"] = ((X, 0, 1.115), (X, 0, 0.866), f"upper_arm.{s}")
        B[f"hand.{s}"] = ((X, 0, 0.866), (X, 0, 0.775), f"forearm.{s}")
        for f, (y, w, th, segs) in geo.FINGERS.items():
            z = geo.FINGER_BASE_Z; par = f"hand.{s}"
            for k, L in enumerate(segs):
                n = f"{f}_0{k+1}.{s}"
                B[n] = ((X, y, z), (X, y, z - L), par)
                par = n; z -= L
        p = geo.THUMB_BASE.copy(); par = f"hand.{s}"
        for k, L in enumerate(geo.THUMB_SEGS):
            n = f"thumb_0{k+1}.{s}"
            q = p + geo.THUMB_DIR * L
            B[n] = ((p.x*sx, p.y, p.z), (q.x*sx, q.y, q.z), par)
            par = n; p = q
        HX = 0.095 * sx
        B[f"thigh.{s}"] = ((HX, 0, 0.925), (HX, 0, 0.49), "hips")
        B[f"shin.{s}"] = ((HX, 0, 0.49), (HX, 0, 0.08), f"thigh.{s}")
        B[f"foot.{s}"] = ((HX, 0, 0.08), (HX, -0.13, 0.025), f"shin.{s}")
    return B

def build_armature():
    arm = bpy.data.armatures.new("RobotRig")
    obj = bpy.data.objects.new("Robot", arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    B = bone_table()
    eb = {}
    for n, (h, t, p) in B.items():
        b = arm.edit_bones.new(n)
        b.head = h; b.tail = t
        b.roll = 0.0
        eb[n] = b
    for n, (h, t, p) in B.items():
        if p:
            eb[n].parent = eb[p]
            eb[n].use_connect = False
    for n in eb:
        eb[n].use_deform = True
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    arm.display_type = 'STICK'
    return obj

def skin_and_join(arm_obj, parts):
    for obj, bone in parts:
        vg = obj.vertex_groups.new(name=bone)
        vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
    objs = [o for o, b in parts]
    target = objs[0]
    with bpy.context.temp_override(active_object=target, object=target, selected_objects=objs,
                                   selected_editable_objects=objs):
        bpy.ops.object.join()
    body = target
    body.name = "RobotBody"; body.data.name = "RobotBody"
    body.parent = arm_obj
    m = body.modifiers.new("Armature", 'ARMATURE'); m.object = arm_obj
    return body

# ------------------------------------------------------------- pose solver
AX = {'X': Vector((1, 0, 0)), 'Y': Vector((0, 1, 0)), 'Z': Vector((0, 0, 1))}

def qaxis(axis, deg):
    return Quaternion(Vector(axis).normalized(), rad(deg))

def ops_quat(axes, vals):
    """apply rotations in order (first applied first)."""
    q = Quaternion()
    for a, v in zip(axes, vals):
        if v:
            q = qaxis(a, v) @ q
    return q

def mirror_q(q):
    return Quaternion((q.w, q.x, -q.y, -q.z))

# FK schemas (left side semantics; right side gets mirrored quats)
TORSO_AXES = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]   # bend fwd, tilt to robot-left, yaw to robot-left
SHOULDER_AXES = [(0, -1, 0), (0, 0, -1)]         # elevate, protract
FINGER_CURL = (0, 1, 0)

def thumb_axes():
    d = geo.THUMB_DIR
    curl = d.cross(Vector((-1, 0, 0))).normalized()
    opp = d.cross(Vector((0, 1, 0))).normalized()
    return curl, opp

FINGER_ORDER = ["thumb", "index", "middle", "ring", "pinky"]
SPREAD_AX = {"index": (-1, 0, 0), "middle": (-1, 0, 0), "ring": (1, 0, 0), "pinky": (1, 0, 0)}

def finger_quats(vec):
    """vec: 20 floats, per finger (c1, c2, c3, spread/opp) -> dict name->quat (left semantics)."""
    out = {}
    tc, to = thumb_axes()
    for i, f in enumerate(FINGER_ORDER):
        c1, c2, c3, sp = vec[4*i:4*i+4]
        if f == "thumb":
            out["thumb_01"] = qaxis(tc, c1) @ qaxis(to, sp)
            out["thumb_02"] = qaxis(tc, c2)
            out["thumb_03"] = qaxis(tc, c3)
        else:
            out[f"{f}_01"] = qaxis(FINGER_CURL, c1) @ qaxis(SPREAD_AX[f], sp)
            out[f"{f}_02"] = qaxis(FINGER_CURL, c2)
            out[f"{f}_03"] = qaxis(FINGER_CURL, c3)
    return out

def basis(e1, e2):
    e1 = e1.normalized(); e2 = (e2 - e2.dot(e1) * e1).normalized(); e3 = e1.cross(e2)
    return Matrix((e1, e2, e3)).transposed()

def frame_rot(e1_rest, e2_rest, e1, e2):
    return (basis(e1, e2) @ basis(e1_rest, e2_rest).inverted()).to_quaternion()

class Solver:
    def __init__(self, arm_obj):
        self.obj = arm_obj
        self.bones = arm_obj.data.bones
        self.rest_q = {b.name: b.matrix_local.to_quaternion() for b in self.bones}
        self.rest_h = {b.name: b.head_local.copy() for b in self.bones}
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in self.bones}
        self.order = [b.name for b in self.bones]  # parents before children
        h = self.rest_h
        self.len = {
            "arm": ((h["forearm.L"] - h["upper_arm.L"]).length, (h["hand.L"] - h["forearm.L"]).length),
            "leg": ((h["shin.L"] - h["thigh.L"]).length, (h["foot.L"] - h["shin.L"]).length),
        }

    def solve(self, S):
        """S: pose spec dict. returns {bone: (local_quat, local_loc or None)}"""
        D, H, Q, LOC = {}, {}, {}, {}

        def T(b, p):
            return D[b] @ (Vector(p) - self.rest_h[b]) + H[b]

        def setb(b, q_rest_space, loc=None):
            par = self.parent[b]
            Dp = D[par] if par else Quaternion()
            D[b] = Dp @ q_rest_space
            off = Vector(loc) if loc is not None else Vector()
            H[b] = (T(par, self.rest_h[b] + off) if par else self.rest_h[b] + off)
            Q[b] = q_rest_space
            if loc is not None:
                LOC[b] = off

        def setw(b, Dworld):
            par = self.parent[b]
            setb(b, D[par].inverted() @ Dworld)

        rx, ry, rz, ryaw = S.get("root", (0, 0, 0, 0))
        setb("root", qaxis((0, 0, 1), ryaw), (rx, ry, rz))
        hx, hy, hz, hb, ht, hyw = S.get("hips", (0, 0, 0, 0, 0, 0))
        setb("hips", ops_quat(TORSO_AXES, (hb, ht, hyw)), (hx, hy, hz))
        for b in ("spine", "chest", "neck", "head"):
            setb(b, ops_quat(TORSO_AXES, S.get(b, (0, 0, 0))))
        for s in ("L", "R"):
            q = ops_quat(SHOULDER_AXES, S.get(f"shoulder.{s}", (0, 0)))
            setb(f"shoulder.{s}", q if s == "L" else mirror_q(q))

        # ---- arms (IK)
        L1, L2 = self.len["arm"]
        space = S.get("arm_space", "chest")
        for s in ("L", "R"):
            v = S[f"arm.{s}"]
            W = Vector(v[0:3]); P = Vector(v[3:6]); F = Vector(v[6:9]); N = Vector(v[9:12])
            if space == "chest":
                W = T("chest", W); P = D["chest"] @ P; F = D["chest"] @ F; N = D["chest"] @ N
            else:
                W = T("root", W); P = D["root"] @ P; F = D["root"] @ F; N = D["root"] @ N
            ua = f"upper_arm.{s}"
            Sh = T(f"shoulder.{s}", self.rest_h[ua])
            d = W - Sh; Dl = d.length
            Dl = min(max(Dl, 0.12), (L1 + L2) * 0.997)
            dn = d.normalized()
            pn = (P - P.dot(dn) * dn).normalized()
            ca = (L1*L1 + Dl*Dl - L2*L2) / (2*L1*Dl)
            sa = math.sqrt(max(0.0, 1 - ca*ca))
            a = (ca * dn + sa * pn).normalized()
            E = Sh + a * L1
            Wn = Sh + dn * Dl
            f = (Wn - E).normalized()
            Dua = frame_rot(Vector((0, 0, -1)), Vector((0, -1, 0)), a, -pn)
            setw(ua, Dua)
            beta = math.degrees(math.acos(max(-1, min(1, a.dot(f)))))
            q_bend = qaxis((-1, 0, 0), beta)
            Dfa0 = D[ua] @ q_bend
            n0 = Dfa0 @ Vector((-1 if s == "L" else 1, 0, 0))
            nt = (N - N.dot(f) * f)
            tw = 0.0
            if nt.length > 1e-4:
                nt.normalize()
                n0p = (n0 - n0.dot(f) * f).normalized()
                ang = math.atan2(n0p.cross(nt).dot(f), n0p.dot(nt))
                # rotation about -f (rest +Z maps to -f)
                tw = -math.degrees(ang) * S.get("twist_share", 0.75)
            fa = f"forearm.{s}"
            setb(fa, q_bend @ qaxis((0, 0, 1), tw))
            # hand
            N0 = Vector((-1 if s == "L" else 1, 0, 0))
            Dh = frame_rot(Vector((0, 0, -1)), N0, F, N)
            ha = S.get(f"hand_add.{s}")
            if ha:
                qa = ops_quat([(0, 1, 0), (-1, 0, 0), (0, 0, 1)], ha)
                if s == "R": qa = mirror_q(qa)
                Dh = Dh @ qa
            setw(f"hand.{s}", Dh)
            fq = finger_quats(S.get(f"fingers.{s}"))
            for b in self.order:
                if b.endswith("." + s) and b[:-2] in fq:
                    q = fq[b[:-2]]
                    setb(b, q if s == "L" else mirror_q(q))

        # ---- legs (IK)
        L1, L2 = self.len["leg"]
        fspace = S.get("feet_space", "root")
        for s in ("L", "R"):
            fx, fy, fz, fyaw, fpitch = S[f"foot.{s}"]
            A = Vector((fx, fy, fz)); Rf = qaxis((0, 0, 1), fyaw)
            if fspace == "root":
                A = T("root", A); Rf = D["root"] @ Rf
            th = f"thigh.{s}"
            Hj = T("hips", self.rest_h[th])
            d = A - Hj; Dl = min(max(d.length, 0.3), (L1 + L2) * 0.9995)
            dn = d.normalized()
            P = Rf @ Vector((0.08 if s == "L" else -0.08, -1, 0))
            P = P + Vector(S.get(f"knee.{s}", (0, 0, 0)))
            pn = (P - P.dot(dn) * dn).normalized()
            ca = (L1*L1 + Dl*Dl - L2*L2) / (2*L1*Dl)
            sa = math.sqrt(max(0.0, 1 - ca*ca))
            a = (ca * dn + sa * pn).normalized()
            K = Hj + a * L1
            f = (Hj + dn * Dl - K).normalized()
            setw(th, frame_rot(Vector((0, 0, -1)), Vector((0, 1, 0)), a, -pn))
            beta = math.degrees(math.acos(max(-1, min(1, a.dot(f)))))
            setb(f"shin.{s}", qaxis((1, 0, 0), beta))
            setw(f"foot.{s}", Rf @ qaxis((-1, 0, 0), fpitch))

        out = {}
        for b in self.order:
            R = self.rest_q[b]
            q = Q.get(b, Quaternion())
            ql = R.inverted() @ q @ R
            loc = None
            if b in LOC:
                loc = R.inverted() @ LOC[b]
            out[b] = (ql, loc)
        return out

    def apply(self, sol):
        for b, (q, loc) in sol.items():
            pb = self.obj.pose.bones[b]
            pb.rotation_quaternion = q
            if loc is not None:
                pb.location = loc
