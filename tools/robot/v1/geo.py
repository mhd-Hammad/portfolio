"""Geometry + materials for the robot. Blender Z-up, robot faces -Y (glTF +Z after export)."""
import bpy, bmesh, math
from mathutils import Vector, Matrix, Quaternion

rad = math.radians

# ----------------------------------------------------------------- utilities
def hermite_keys(keys):
    """Smooth monotone-ish profile: keys [(x, y)] sorted by x -> f(x)."""
    keys = sorted(keys)
    xs = [k[0] for k in keys]; ys = [k[1] for k in keys]
    n = len(xs)
    m = []
    for i in range(n):
        if i == 0 or i == n - 1:
            m.append(0.0 if n < 2 else (ys[min(i+1, n-1)] - ys[max(i-1, 0)]) / (xs[min(i+1, n-1)] - xs[max(i-1, 0)]))
        else:
            if (ys[i] - ys[i-1]) * (ys[i+1] - ys[i]) <= 0:
                m.append(0.0)
            else:
                m.append((ys[i+1] - ys[i-1]) / (xs[i+1] - xs[i-1]))
    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        for i in range(n - 1):
            if xs[i] <= x <= xs[i+1]:
                h = xs[i+1] - xs[i]; s = (x - xs[i]) / h
                h00 = 2*s**3 - 3*s**2 + 1; h10 = s**3 - 2*s**2 + s
                h01 = -2*s**3 + 3*s**2; h11 = s**3 - s**2
                return h00*ys[i] + h10*h*m[i] + h01*ys[i+1] + h11*h*m[i+1]
    return f

def spow(c, e):
    return math.copysign(abs(c) ** e, c)

def gauss(x):
    return math.exp(-x * x)

# --------------------------------------------------------------- materials
MATS = {}

def principled(name, base, rough, metal=0.0, coat=0.0, coat_rough=0.05, emit=None, emit_strength=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*base, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1.0)
        b.inputs["Emission Strength"].default_value = emit_strength
    m.diffuse_color = (*base, 1.0)
    MATS[name] = m
    return m

def srgb(h):
    c = int(h, 16) / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def make_materials():
    principled("shell_white", (0.70, 0.69, 0.665), 0.30, coat=1.0, coat_rough=0.06)
    principled("joint_graphite", (0.022, 0.022, 0.025), 0.42, metal=0.35)
    principled("rubber_black", (0.012, 0.012, 0.013), 0.75)
    principled("metal_dark", (0.06, 0.06, 0.065), 0.3, metal=0.9)
    principled("visor_glass", (0.002, 0.002, 0.003), 0.16, coat=0.35, coat_rough=0.03, spec=0.15)
    # the thin light line inside the visor; Emission Strength is the control knob
    principled("visor", (0.02, 0.02, 0.02), 0.3, emit=(1.0, 0.86, 0.70), emit_strength=2.0)
    o = (srgb("FF"), srgb("4A"), srgb("1C"))
    principled("accent", o, 0.35, emit=o, emit_strength=1.5)

# ------------------------------------------------------------ mesh builders
PARTS = []   # (obj, bone)

def grid_faces(nu, nv, closed_u):
    faces = []
    cols = nu if closed_u else nu - 1
    for j in range(nv - 1):
        for i in range(cols):
            i2 = (i + 1) % nu
            faces.append((j*nu + i, j*nu + i2, (j+1)*nu + i2, (j+1)*nu + i))
    return faces

def surf(fn, nu, nv, closed_u=True, cap0=False, cap1=False):
    """fn(u, v) -> (x,y,z); u in [0,1) around (or [0,1] if open), v in [0,1]."""
    verts = []
    for j in range(nv):
        v = j / (nv - 1)
        for i in range(nu):
            u = i / nu if closed_u else i / (nu - 1)
            verts.append(Vector(fn(u, v)))
    faces = grid_faces(nu, nv, closed_u)
    if cap0:
        faces.append(tuple(reversed(range(0, nu))))
    if cap1:
        faces.append(tuple(range((nv-1)*nu, nv*nu)))
    return verts, faces

def mesh_from(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.update()
    return me

def orient(me, ref_fn):
    """Flip faces so normals point away from ref_fn(face_center)."""
    bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces:
        c = f.calc_center_median()
        r = ref_fn(c)
        if f.normal.dot(c - r) < 0:
            f.normal_flip()
    bm.to_mesh(me); bm.free()

def recalc(me):
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()

def bake(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    bpy.data.meshes.remove(old)

def part(name, verts, faces, mat, bone, solid=0.0, bevel=0.0, bevel_seg=2, bevel_angle=35,
         subsurf=0, ref=None, closed=False, sharp=38, wn=True, solid_offset=-1.0):
    me = mesh_from(name, verts, faces)
    if ref is not None:
        orient(me, ref)
    elif closed:
        recalc(me)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if solid:
        m = obj.modifiers.new("solid", 'SOLIDIFY')
        m.thickness = solid; m.offset = solid_offset; m.use_even_offset = True; m.use_rim = True
    if bevel:
        m = obj.modifiers.new("bevel", 'BEVEL')
        m.width = bevel; m.segments = bevel_seg; m.limit_method = 'ANGLE'
        m.angle_limit = rad(bevel_angle); m.harden_normals = False
        m.miter_outer = 'MITER_ARC'
    if subsurf:
        m = obj.modifiers.new("sub", 'SUBSURF'); m.levels = subsurf; m.render_levels = subsurf
    bake(obj)
    me = obj.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=rad(sharp))
    if wn:
        m = obj.modifiers.new("wn", 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 50
        bake(obj)
    me = obj.data
    me.materials.clear(); me.materials.append(MATS[mat])
    PARTS.append((obj, bone))
    return obj

def mirror_part(obj, bone):
    """Mirror a left part to the right side (x -> -x)."""
    me = obj.data.copy()
    me.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    me.flip_normals()
    name = obj.name.replace(".L", ".R")
    o2 = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o2)
    PARTS.append((o2, bone))
    return o2

# ------------------------------------------------------------- primitives
def cylinder(name, center, r, length, axis='Z', segs=24, mat="joint_graphite", bone=None,
             bevel=0.002, r2=None, rings=2):
    c = Vector(center); r2 = r if r2 is None else r2
    def fn(u, v):
        a = 2 * math.pi * u
        rr = r + (r2 - r) * v
        p = Vector((rr * math.cos(a), rr * math.sin(a), (v - 0.5) * length))
        if axis == 'X':
            p = Vector((p.z, p.x, p.y))
        elif axis == 'Y':
            p = Vector((p.y, p.z, p.x))
        return c + p
    verts, faces = surf(fn, segs, rings, True, True, True)
    return part(name, verts, faces, mat, bone, bevel=bevel, bevel_seg=2, closed=True)

def ellipsoid(name, center, radii, mat, bone, nu=24, nv=14, bevel=0.0):
    c = Vector(center)
    verts = [c + Vector((0, 0, -radii[2]))]
    faces = []
    for j in range(1, nv):
        el = -math.pi/2 + math.pi * j / nv
        for i in range(nu):
            a = 2*math.pi*i/nu
            verts.append(c + Vector((radii[0]*math.cos(el)*math.cos(a), radii[1]*math.cos(el)*math.sin(a), radii[2]*math.sin(el))))
    verts.append(c + Vector((0, 0, radii[2])))
    top = len(verts) - 1
    for i in range(nu):
        faces.append((0, 1 + (i+1) % nu, 1 + i))
    for j in range(nv - 2):
        for i in range(nu):
            a = 1 + j*nu + i; b = 1 + j*nu + (i+1) % nu
            faces.append((a, b, b + nu, a + nu))
    base = 1 + (nv-2)*nu
    for i in range(nu):
        faces.append((base + i, base + (i+1) % nu, top))
    return part(name, verts, faces, mat, bone, closed=True, bevel=bevel)

def rbox(name, center, size, mat, bone, radius=0.004, seg=3, rot=None):
    sx, sy, sz = [s/2 for s in size]
    vs = [Vector((x*sx, y*sy, z*sz)) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    if rot is not None:
        vs = [rot @ v for v in vs]
    vs = [Vector(center) + v for v in vs]
    me_obj = part(name, vs, faces, mat, bone, closed=True, bevel=radius, bevel_seg=seg, bevel_angle=30, sharp=60)
    return me_obj

def loft(name, prof, z0, z1, mat, bone, nu=32, nv=16, th0=None, th1=None, zb=None, zt=None,
         solid=0.0, bevel=0.0, cx=0.0, cy=0.0, cap0=False, cap1=False, solid_offset=-1.0):
    """prof(z, th) -> (x, y) offset of the cross-section at height z and angle th (th=0 front/-Y,
    th=+90deg -> +X). Partial panels via th0/th1 (radians); zb/zt(th) override the z range."""
    closed = th0 is None
    def fn(u, v):
        th = 2*math.pi*u if closed else th0 + (th1 - th0) * u
        a = zb(th) if zb else z0
        b = zt(th) if zt else z1
        z = a + (b - a) * v
        x, y = prof(z, th)
        return (cx + x, cy + y, z)
    verts, faces = surf(fn, nu, nv, closed, cap0, cap1)
    ref = lambda c: Vector((cx, cy, c.z))
    return part(name, verts, faces, mat, bone, solid=solid, bevel=bevel, ref=ref, solid_offset=solid_offset)

def section(rx, ryf, ryb, n):
    """superellipse cross-section function factory."""
    def p(z, th):
        e = 2.0 / n(z)
        s, c = math.sin(th), math.cos(th)
        ry = ryf(z) if c > 0 else ryb(z)
        return rx(z) * spow(s, e), -ry * spow(c, e)
    return p

# =================================================================== ROBOT
def build_head():
    C = Vector((0, 0.004, 1.629)); R = Vector((0.091, 0.110, 0.102))
    A, B, EL0, EXPO = 1.02, 0.60, -0.10, 3.0

    def deform(d):
        p = Vector((d.x * R.x, d.y * R.y, d.z * R.z))
        t = max(0.0, -d.z)              # lower part
        p.x *= 1 - 0.20 * t * t
        if d.y < 0:
            p.y *= 1 - 0.10 * t * t
        tb = max(0.0, d.y) * max(0.0, d.z + 0.3)  # back-top bulge
        p.y += 0.006 * tb
        return C + p

    def dirv(az, el):
        return Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))

    def outline(phi, s=1.0):
        sp = math.sin(phi)
        narrow = 1 - 0.30 * max(0.0, -sp) ** 1.5 + 0.04 * max(0.0, sp)
        lo = 1.0 + 0.12 * max(0.0, -sp)
        return (A*s*narrow*spow(math.cos(phi), 2/EXPO), EL0 + B*s*lo*spow(sp, 2/EXPO))

    def slerp(a, b, t):
        a = a.normalized(); b = b.normalized()
        om = math.acos(max(-1, min(1, a.dot(b))))
        if om < 1e-6: return a
        return (a*math.sin((1-t)*om) + b*math.sin(t*om)) / math.sin(om)

    NP = 56
    back = Vector((0, 1, -0.05)).normalized()
    # helmet: rings from visor outline to the back pole
    NT = 18
    verts = []
    for j in range(NT):
        t = (j / (NT - 1)) ** 1.15 * 0.985
        for i in range(NP):
            az, el = outline(2*math.pi*i/NP)
            d = slerp(dirv(az, el), back, t)
            verts.append(deform(d))
    pole = len(verts); verts.append(deform(back))
    faces = grid_faces(NP, NT, True)
    base = (NT-1)*NP
    for i in range(NP):
        faces.append((base + i, base + (i+1) % NP, pole))
    part("helmet", verts, faces, "shell_white", "head", solid=0.006, bevel=0.0015,
         ref=lambda c: C)

    # visor: polar grid inside the outline, recessed slightly
    NS = 9
    cen = dirv(0, EL0)
    verts = [deform(cen) + (deform(cen) - C) * -0.004]
    for j in range(1, NS + 1):
        s = (j / NS) * 0.985
        for i in range(NP):
            az, el = outline(2*math.pi*i/NP)
            d = slerp(cen, dirv(az, el), s)
            p = deform(d)
            verts.append(C + (p - C) * 0.996)
    faces = [(0, 1 + i, 1 + (i+1) % NP) for i in range(NP)]
    for j in range(NS - 1):
        for i in range(NP):
            a = 1 + j*NP + i; b = 1 + j*NP + (i+1) % NP
            faces.append((a, a + NP, b + NP, b))
    part("visor_glass", verts, faces, "visor_glass", "head", ref=lambda c: C)

    # light line just above the visor surface at eye level
    NL = 40
    verts = []
    for j, de in enumerate((-0.0052, 0.0052)):
        for i in range(NL):
            u = i / (NL - 1)
            az = (u - 0.5) * 1.05
            taper = math.sin(math.pi * u) ** 0.35
            el = EL0 + 0.19 + de * taper
            p = deform(dirv(az, el))
            verts.append(C + (p - C) * 0.9985)
    faces = grid_faces(NL, 2, False)
    part("visor_line", verts, faces, "visor", "head", ref=lambda c: C, wn=False)

def build_neck():
    cylinder("neck_core", (0, 0.006, 1.50), 0.031, 0.13, segs=24, bone="neck")
    for k, z in enumerate((1.462, 1.487, 1.512)):
        cylinder(f"neck_ring{k}", (0, 0.006, z), 0.044 - 0.002*k, 0.019, segs=28, bone="neck", bevel=0.004)
    # tiny accent: thin arc on the left side of the middle neck ring
    NL = 16; verts = []
    for z in (1.4858, 1.4882):
        for i in range(NL):
            a = math.radians(-28 + 56 * i / (NL - 1))     # around +X
            r = 0.0424
            verts.append(Vector((r*math.cos(a), 0.006 + r*math.sin(a), z)))
    part("accent_neck", verts, grid_faces(NL, 2, False), "accent", "neck",
         ref=lambda c: Vector((0, 0.006, c.z)), wn=False, solid=0.0012, solid_offset=1.0)
    # thin actuator rods either side at the back of the neck
    for sx in (-1, 1):
        cylinder(f"neck_rod{sx}", (0.022*sx, 0.03, 1.50), 0.0055, 0.10, segs=10, bone="neck",
                 mat="metal_dark", bevel=0.001)

TORSO_RX = hermite_keys([(1.19, 0.116), (1.24, 0.126), (1.30, 0.137), (1.36, 0.147), (1.39, 0.149),
                         (1.415, 0.143), (1.44, 0.126), (1.458, 0.100), (1.47, 0.068), (1.476, 0.042)])
TORSO_RYF = hermite_keys([(1.19, 0.080), (1.26, 0.092), (1.34, 0.098), (1.40, 0.088), (1.44, 0.070),
                          (1.468, 0.050), (1.475, 0.035)])
TORSO_RYB = hermite_keys([(1.19, 0.080), (1.28, 0.088), (1.36, 0.092), (1.42, 0.086), (1.455, 0.072),
                          (1.468, 0.055), (1.475, 0.040)])
TORSO_N = lambda z: 2.35

def torso_prof(off=0.0, pec=True):
    base = section(TORSO_RX, TORSO_RYF, TORSO_RYB, TORSO_N)
    def p(z, th):
        x, y = base(z, th)
        c = math.cos(th)
        if pec and c > 0:
            b = 0.016 * gauss((z - 1.345) / 0.05) * (gauss((th - 0.62) / 0.45) + gauss((th + 0.62) / 0.45))
            y -= b * c
        # scale outward by offset along the radial direction
        L = math.hypot(x, y) + 1e-9
        return x + off * x / L, y + off * y / L
    return p

def build_torso():
    # black core (chest bone) visible through seams + collar around the neck
    core = torso_prof(-0.007, pec=False)
    loft("chest_core", core, 1.20, 1.474, "joint_graphite", "chest", nu=36, nv=14, cy=0.0, cap1=True)
    pr = torso_prof(0.0)
    zb = lambda th: 1.205 + 0.05 * max(0.0, math.cos(th)) ** 2
    G = 0.009  # half seam gap in radians at the front centre (~3 mm)
    # front left/right pec plates
    loft("chest_front.L", pr, 0, 0, "shell_white", "chest", nu=16, nv=12, th0=G, th1=rad(86),
         zb=zb, zt=lambda th: 1.455 - 0.02*math.sin(th)**2, solid=0.005, bevel=0.0016)
    loft("chest_front.R", pr, 0, 0, "shell_white", "chest", nu=16, nv=12, th0=-rad(86), th1=-G,
         zb=zb, zt=lambda th: 1.455 - 0.02*math.sin(th)**2, solid=0.005, bevel=0.0016)
    # back plates
    loft("chest_back.L", pr, 0, 0, "shell_white", "chest", nu=16, nv=12, th0=rad(92), th1=math.pi - G,
         zb=lambda th: 1.215, zt=lambda th: 1.462, solid=0.005, bevel=0.0016)
    loft("chest_back.R", pr, 0, 0, "shell_white", "chest", nu=16, nv=12, th0=math.pi + G, th1=2*math.pi - rad(92),
         zb=lambda th: 1.215, zt=lambda th: 1.462, solid=0.005, bevel=0.0016)

    # ribbed black abdomen (spine bone)
    rx = hermite_keys([(1.04, 0.104), (1.10, 0.092), (1.16, 0.098), (1.24, 0.118)])
    ry = hermite_keys([(1.04, 0.074), (1.10, 0.066), (1.16, 0.069), (1.24, 0.076)])
    def abd(z, th):
        u = ((z - 1.072) / 0.026) % 1.0
        k = 0.93 + 0.07 * math.sqrt(max(0.0, math.sin(math.pi * u)))
        if z > 1.205 or z < 1.07: k = 0.93
        e = 2 / 2.4
        return rx(z) * k * spow(math.sin(th), e), -ry(z) * k * spow(math.cos(th), e)
    loft("abdomen", abd, 1.04, 1.245, "joint_graphite", "spine", nu=32, nv=44, cap0=True, cap1=True)
    # thin vertical spine actuator at the back of the waist
    cylinder("waist_rod", (0, 0.068, 1.15), 0.008, 0.13, segs=12, bone="spine", mat="metal_dark", bevel=0.001)

    # pelvis (hips bone)
    prx = hermite_keys([(0.86, 0.050), (0.89, 0.105), (0.925, 0.138), (0.97, 0.148), (1.02, 0.140),
                        (1.06, 0.122), (1.09, 0.110)])
    pryf = hermite_keys([(0.86, 0.055), (0.90, 0.085), (0.96, 0.095), (1.03, 0.090), (1.09, 0.080)])
    pryb = hermite_keys([(0.86, 0.055), (0.90, 0.092), (0.95, 0.104), (1.02, 0.098), (1.09, 0.082)])
    ppr = section(prx, pryf, pryb, lambda z: 2.5)
    core = lambda z, th: tuple(c * 0.93 for c in ppr(z, th))
    loft("pelvis_core", core, 0.855, 1.07, "joint_graphite", "hips", nu=32, nv=10, cap0=True, cap1=True)
    zb = lambda th: 0.90 + 0.06 * abs(math.sin(th)) ** 1.2 - 0.012 * max(0.0, abs(math.cos(th))) ** 6
    loft("pelvis_front", ppr, 0, 0, "shell_white", "hips", nu=26, nv=10, th0=-rad(87), th1=rad(87),
         zb=zb, zt=lambda th: 1.085, solid=0.005, bevel=0.0016)
    loft("pelvis_back", ppr, 0, 0, "shell_white", "hips", nu=26, nv=10, th0=rad(93), th1=rad(267),
         zb=zb, zt=lambda th: 1.085, solid=0.005, bevel=0.0016)

SHX = 0.188

def build_arm_L():
    X = SHX
    cylinder("shoulder_ball.L", (X, 0, 1.395), 0.046, 0.075, axis='X', segs=24, bone="upper_arm.L", bevel=0.012)
    # deltoid cap
    drx = hermite_keys([(1.335, 0.052), (1.38, 0.055), (1.41, 0.053), (1.432, 0.043), (1.444, 0.026), (1.449, 0.008)])
    dpr = section(drx, lambda z: drx(z) * 0.95, lambda z: drx(z) * 0.92, lambda z: 2.3)
    loft("deltoid.L", dpr, 1.338, 1.449, "shell_white", "upper_arm.L", nu=22, nv=10, cx=X + 0.002,
         cap1=True, solid=0.004, bevel=0.0014)
    urx = hermite_keys([(1.17, 0.040), (1.22, 0.044), (1.28, 0.049), (1.325, 0.050)])
    uryf = hermite_keys([(1.17, 0.041), (1.24, 0.050), (1.30, 0.052), (1.325, 0.050)])
    upr = section(urx, uryf, lambda z: urx(z) * 1.0, lambda z: 2.3)
    loft("bicep.L", upr, 1.168, 1.328, "shell_white", "upper_arm.L", nu=22, nv=8, cx=X,
         solid=0.004, bevel=0.0014)
    cylinder("upper_arm_core.L", (X, 0, 1.25), 0.033, 0.22, segs=18, bone="upper_arm.L")
    # elbow actuator
    cylinder("elbow.L", (X, 0.0, 1.115), 0.034, 0.068, axis='X', segs=24, bone="forearm.L", bevel=0.004)
    for s in (-1, 1):
        cylinder(f"elbow_cap{s}.L", (X + s*0.036, 0.0, 1.115), 0.026, 0.006, axis='X', segs=14,
                 bone="forearm.L", mat="metal_dark", bevel=0.0015)
    frx = hermite_keys([(0.895, 0.031), (0.94, 0.036), (1.00, 0.043), (1.05, 0.045), (1.082, 0.040)])
    fpr = section(frx, lambda z: frx(z) * 1.06, lambda z: frx(z) * 1.04, lambda z: 2.4)
    loft("forearm_out.L", fpr, 0.895, 1.082, "shell_white", "forearm.L", nu=14, nv=7, cx=X,
         th0=rad(4), th1=rad(176), solid=0.004, bevel=0.0013)
    loft("forearm_in.L", fpr, 0.895, 1.082, "shell_white", "forearm.L", nu=14, nv=7, cx=X,
         th0=rad(184), th1=rad(356), solid=0.004, bevel=0.0013)
    cylinder("forearm_core.L", (X, 0, 0.99), 0.027, 0.23, segs=16, bone="forearm.L")
    cylinder("wrist_ring.L", (X, 0, 0.884), 0.029, 0.016, segs=20, bone="forearm.L", mat="metal_dark", bevel=0.003)
    build_hand_L(X)

FINGERS = {  # name: (y, width, thickness, [segment lengths])
    "index":  (-0.0285, 0.0186, 0.0188, [0.044, 0.027, 0.022]),
    "middle": (-0.0093, 0.0192, 0.0192, [0.048, 0.030, 0.024]),
    "ring":   (0.0095, 0.0184, 0.0184, [0.045, 0.028, 0.022]),
    "pinky":  (0.0275, 0.0166, 0.0168, [0.036, 0.022, 0.019]),
}
FINGER_BASE_Z = 0.771
THUMB_BASE = Vector((0.188 - 0.006, -0.038, 0.846))
THUMB_DIR = Vector((-0.22, -0.50, -0.84)).normalized()
THUMB_SEGS = [0.040, 0.031, 0.025]

def build_hand_L(X):
    rbox("palm.L", (X, -0.002, 0.818), (0.029, 0.083, 0.094), "joint_graphite", "hand.L", radius=0.008)
    rbox("hand_plate.L", (X + 0.0165, -0.002, 0.822), (0.008, 0.074, 0.074), "shell_white", "hand.L", radius=0.0035)
    ellipsoid("wrist_ball.L", (X, 0, 0.866), (0.024, 0.024, 0.02), "joint_graphite", "hand.L", nu=16, nv=10)
    for fname, (y, w, th, segs) in FINGERS.items():
        z = FINGER_BASE_Z
        for k, L in enumerate(segs):
            bone = f"{fname}_0{k+1}.L"
            cylinder(f"{fname}_k{k}.L", (X, y, z), th * 0.48, w * 0.88, axis='Y', segs=8, bone=bone, bevel=0.0015)
            tip = 0.0 if k < 2 else 0.003
            rbox(f"{fname}_s{k}.L", (X, y, z - L / 2 - 0.0005), (th * (0.98 - 0.05*k), w * (0.98 - 0.04*k), L - 0.004 + tip),
                 "joint_graphite", bone, radius=0.0042 if k < 2 else 0.006, seg=2)
            z -= L
    # thumb
    rot = Vector((0, 0, -1)).rotation_difference(THUMB_DIR).to_matrix()
    p = THUMB_BASE.copy()
    for k, L in enumerate(THUMB_SEGS):
        bone = f"thumb_0{k+1}.L"
        ellipsoid(f"thumb_k{k}.L", p, (0.0095, 0.0095, 0.0095), "joint_graphite", bone, nu=10, nv=6)
        c = p + THUMB_DIR * (L / 2)
        th = 0.0205 - 0.002 * k
        rbox(f"thumb_s{k}.L", c, (th, th * 1.05, L - 0.004 + (0.003 if k == 2 else 0)), "joint_graphite", bone,
             radius=0.0045 if k < 2 else 0.0065, rot=rot, seg=2)
        p = p + THUMB_DIR * L

def build_leg_L():
    X = 0.095
    ellipsoid("hip_ball.L", (X, 0, 0.925), (0.056, 0.058, 0.058), "joint_graphite", "thigh.L", nu=24, nv=14)
    cylinder("thigh_core.L", (X, 0, 0.72), 0.046, 0.36, segs=20, bone="thigh.L")
    trx = hermite_keys([(0.555, 0.050), (0.62, 0.056), (0.72, 0.068), (0.82, 0.078), (0.92, 0.080)])
    tryf = hermite_keys([(0.555, 0.049), (0.60, 0.057), (0.70, 0.072), (0.80, 0.080), (0.92, 0.078)])
    tryb = hermite_keys([(0.555, 0.049), (0.60, 0.055), (0.70, 0.068), (0.80, 0.076), (0.92, 0.080)])
    tpr = section(trx, tryf, tryb, lambda z: 2.35)
    zt = lambda th: 0.88 + 0.03 * max(0.0, math.sin(th))
    loft("thigh_front.L", tpr, 0, 0, "shell_white", "thigh.L", nu=20, nv=10, cx=X, th0=-rad(100), th1=rad(100),
         zb=lambda th: 0.556 - 0.006*math.cos(th), zt=zt, solid=0.005, bevel=0.0016)
    loft("thigh_back.L", tpr, 0, 0, "shell_white", "thigh.L", nu=14, nv=10, cx=X, th0=rad(104), th1=rad(256),
         zb=lambda th: 0.565, zt=zt, solid=0.005, bevel=0.0016)
    # knee actuator
    cylinder("knee.L", (X, 0.004, 0.49), 0.043, 0.088, axis='X', segs=26, bone="shin.L", bevel=0.005)
    for s in (-1, 1):
        cylinder(f"knee_cap{s}.L", (X + s*0.046, 0.004, 0.49), 0.032, 0.007, axis='X', segs=14, bone="shin.L",
                 mat="metal_dark", bevel=0.0015)
    cylinder("shin_core.L", (X, 0.0, 0.29), 0.033, 0.40, segs=18, bone="shin.L")
    srx = hermite_keys([(0.12, 0.032), (0.18, 0.035), (0.28, 0.044), (0.38, 0.051), (0.455, 0.051)])
    sryf = hermite_keys([(0.12, 0.034), (0.20, 0.037), (0.35, 0.045), (0.455, 0.048)])
    sryb = hermite_keys([(0.12, 0.034), (0.18, 0.041), (0.28, 0.060), (0.37, 0.069), (0.455, 0.054)])
    spr = section(srx, sryf, sryb, lambda z: 2.3)
    loft("shin_front.L", spr, 0.12, 0.448, "shell_white", "shin.L", nu=18, nv=10, cx=X, th0=-rad(96), th1=rad(96),
         solid=0.005, bevel=0.0016)
    loft("calf.L", spr, 0.13, 0.452, "shell_white", "shin.L", nu=14, nv=10, cx=X, th0=rad(101), th1=rad(259),
         solid=0.005, bevel=0.0016)
    # ankle
    cylinder("ankle.L", (X, 0.0, 0.08), 0.031, 0.072, axis='X', segs=22, bone="foot.L", bevel=0.004)
    build_foot_L(X)

def build_foot_L(X):
    Y0, Y1 = 0.068, -0.188
    W = hermite_keys([(0.0, 0.036), (0.15, 0.043), (0.45, 0.047), (0.70, 0.050), (0.90, 0.046), (1.0, 0.038)])
    TOP = hermite_keys([(0.0, 0.070), (0.12, 0.092), (0.30, 0.100), (0.48, 0.080), (0.66, 0.055), (0.85, 0.045), (1.0, 0.036)])
    BOT = 0.017
    def fn_range(v0, v1, endshape):
        def fn(u, v):
            vv = v0 + (v1 - v0) * v
            y = Y0 + (Y1 - Y0) * vv
            e = endshape(v)
            a = 2 * math.pi * u
            hh = (TOP(vv) - BOT) / 2
            w = W(vv) * e
            x = w * spow(math.cos(a), 2/3.0)
            z = BOT + hh + hh * e * spow(math.sin(a), 2/3.0)
            if z < BOT: z = BOT
            return (X + x, y, z)
        return fn
    ends = lambda v: max(0.0, 1 - (2*v - 1) ** 10) ** 0.5
    ref = lambda c: Vector((X, c.y, 0.05))
    # heel / midfoot and toe as separate panels with a small seam
    vf = fn_range(0.0, 0.66, lambda v: max(0.0, 1 - (1 - v) ** 10 * 1.0) ** 0.5 if v > 0 else 0.0)
    verts, faces = surf(lambda u, v: vf(u, v), 22, 14, True, False, True)
    part("foot_main.L", verts, faces, "joint_graphite", "foot.L", ref=ref, bevel=0.002)
    vt = fn_range(0.675, 1.0, lambda v: max(0.0, 1 - v ** 6) ** 0.5)
    verts, faces = surf(vt, 22, 8, True, True, False)
    part("foot_toe.L", verts, faces, "joint_graphite", "foot.L", ref=ref, bevel=0.002)
    # sole
    def sole(u, v):
        y = Y0 + 0.006 + (Y1 - Y0 - 0.012) * v
        vv = v
        e = max(0.0, 1 - (2*v - 1) ** 12) ** 0.5
        a = 2 * math.pi * u
        w = (W(vv) + 0.004) * e
        x = w * spow(math.cos(a), 2/6.0)
        z = 0.009 + 0.009 * spow(math.sin(a), 2/6.0)
        return (X + x, y, z)
    verts, faces = surf(sole, 24, 18, True, False, False)
    part("sole.L", verts, faces, "rubber_black", "foot.L", ref=lambda c: Vector((X, c.y, 0.009)))

def build_robot():
    make_materials()
    build_head(); build_neck(); build_torso()
    n0 = len(PARTS)
    build_arm_L(); build_leg_L()
    left = PARTS[n0:]
    for obj, bone in list(left):
        mirror_part(obj, bone.replace(".L", ".R"))
    return PARTS
