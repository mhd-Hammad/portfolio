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

def principled(name, base, rough, metal=0.0, coat=0.0, coat_rough=0.05, emit=None, emit_strength=0.0, spec=0.5,
               spec_tint=None):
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
    if spec_tint is not None:
        b.inputs["Specular Tint"].default_value = (*spec_tint, 1.0)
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
    # deep glossy black: near-zero base, low dielectric specular with a cool dark tint so the warm
    # floor reflects as a faint grey instead of brown; sharp highlights stay from the low roughness
    # metallic with a very dark cool base: reflections are scaled down to ~3% and tinted blue-grey,
    # so the warm floor no longer shows as brown; light highlights stay crisp (low roughness)
    principled("visor_glass", (0.007, 0.009, 0.016), 0.06, metal=1.0, spec_tint=(0.03, 0.036, 0.05))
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
         subsurf=0, ref=None, closed=False, sharp=38, wn=True, solid_offset=-1.0, drop_inner=False, even=True):
    me = mesh_from(name, verts, faces)
    if ref is not None:
        orient(me, ref)
    elif closed:
        recalc(me)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if solid:
        m = obj.modifiers.new("solid", 'SOLIDIFY')
        m.thickness = solid; m.offset = solid_offset; m.use_even_offset = even; m.use_rim = True
        if drop_inner and ref is not None:
            # the inner wall of a shell that sits over a core is never visible: drop it (saves tris)
            bake(obj)
            bm = bmesh.new(); bm.from_mesh(obj.data)
            kill = [f for f in bm.faces
                    if f.normal.dot((f.calc_center_median() - ref(f.calc_center_median())).normalized()) < -0.35]
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(obj.data); bm.free()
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

VOLS = []   # (name, bone, prof, z0, z1, cx, cy) solid volumes for the clipping checker

def loft(name, prof, z0, z1, mat, bone, nu=32, nv=16, th0=None, th1=None, zb=None, zt=None,
         solid=0.0, bevel=0.0, cx=0.0, cy=0.0, cap0=False, cap1=False, solid_offset=-1.0, vol=None,
         drop_inner=False, even=True, sharp=38, wn=True):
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
    if vol:
        VOLS.append((name, bone, prof, vol[0], vol[1], cx, cy))
    return part(name, verts, faces, mat, bone, solid=solid, bevel=bevel, ref=ref, solid_offset=solid_offset,
                drop_inner=drop_inner, even=even, sharp=sharp, wn=wn)

def section(rx, ryf, ryb, n):
    """superellipse cross-section function factory."""
    def p(z, th):
        e = 2.0 / n(z)
        s, c = math.sin(th), math.cos(th)
        ry = ryf(z) if c > 0 else ryb(z)
        return rx(z) * spow(s, e), -ry * spow(c, e)
    return p

# =================================================================== ROBOT
def sig(x):
    return 1.0 / (1.0 + math.exp(-max(-40.0, min(40.0, x))))

def radial(x, y, b):
    L = math.hypot(x, y) + 1e-9
    return x + b * x / L, y + b * y / L

# ----------------------------------------------------------------- head (v2)
HEAD_C = Vector((0, 0.002, 1.616))
HEAD_R = dict(x=0.081, yf=0.098, yb=0.113, zu=0.112, zd=0.116)

def head_pt(d, s=1.0):
    """unit direction -> point on the sleek head surface (scaled by s about HEAD_C)."""
    x, y, z = d.x, d.y, d.z
    rxy = math.hypot(x, y)
    if rxy > 1e-9:  # slightly squarer plan view
        k = (abs(x / rxy) ** 2.5 + abs(y / rxy) ** 2.5) ** (-1 / 2.5)
        x *= k ** 0.8; y *= k ** 0.8
    rz = math.hypot(math.hypot(x, y), z)
    if rz > 1e-9:  # rounder, less egg-pointed crown (superellipse in the vertical plane)
        h = math.hypot(x, y) / rz; v = abs(z) / rz
        k = (h ** 2.4 + v ** 2.4) ** (-1 / 2.4)
        if z > 0:
            x *= k ** 0.7; y *= k ** 0.7; z *= k ** 0.7
    R = HEAD_R
    px = x * R["x"]
    py = y * (R["yf"] if y < 0 else R["yb"])
    pz = z * (R["zu"] if z > 0 else R["zd"])
    t = max(0.0, -d.z)
    px *= 1 - 0.22 * t ** 1.6                    # narrower jaw
    if d.y < 0:
        py *= 1 + 0.04 * t * (1 - t) * 4 - 0.06 * t ** 4   # defined chin/jaw front
        py *= 1 - 0.07 * max(0.0, d.z) ** 2      # forehead slopes back
    else:
        pz *= 1 - 0.42 * d.y ** 1.2 * t ** 0.8   # back underside rises (neck room)
    return HEAD_C + Vector((px, py, pz)) * s

def dirv(az, el):
    return Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))

def slerp(a, b, t):
    a = a.normalized(); b = b.normalized()
    om = math.acos(max(-1, min(1, a.dot(b))))
    if om < 1e-6: return a
    return (a * math.sin((1 - t) * om) + b * math.sin(t * om)) / math.sin(om)

# mask outline in (azimuth, elevation): wraps ~100deg round the sides and under the chin
MASK_AZ, MASK_EL0, MASK_BU, MASK_BD, MASK_E = 1.70, -0.30, 0.70, 0.95, 2.6

def mask_outline(phi):
    c, s = math.cos(phi), math.sin(phi)
    az = MASK_AZ * spow(c, 2 / MASK_E)
    el = MASK_EL0 + (MASK_BU * spow(s, 2 / 2.1) if s >= 0 else MASK_BD * spow(s, 2 / MASK_E))
    return az, el

def build_head():
    C = HEAD_C
    NP = 60
    back = Vector((0, 1, 0.25)).normalized()
    NT = 18
    verts = []
    for j in range(NT):
        t = (j / (NT - 1)) ** 1.1 * 0.985
        for i in range(NP):
            az, el = mask_outline(2 * math.pi * i / NP)
            verts.append(head_pt(slerp(dirv(az, el), back, t)))
    pole = len(verts); verts.append(head_pt(back))
    faces = grid_faces(NP, NT, True)
    base = (NT - 1) * NP
    for i in range(NP):
        faces.append((base + i, base + (i + 1) % NP, pole))
    part("helmet", verts, faces, "shell_white", "head", solid=0.005, bevel=0.0014, ref=lambda c: C, drop_inner=True)

    # glossy black face mask, continuous over front, sides and chin
    NS = 13
    cen = dirv(0, -0.12)
    verts = [head_pt(cen, 0.996)]
    for j in range(1, NS + 1):
        s = (j / NS) ** 0.9 * 0.988
        for i in range(NP):
            az, el = mask_outline(2 * math.pi * i / NP)
            verts.append(head_pt(slerp(cen, dirv(az, el), s), 0.996))
    faces = [(0, 1 + i, 1 + (i + 1) % NP) for i in range(NP)]
    for j in range(NS - 1):
        for i in range(NP):
            a = 1 + j * NP + i; b = 1 + j * NP + (i + 1) % NP
            faces.append((a, a + NP, b + NP, b))
    part("visor_glass", verts, faces, "visor_glass", "head", ref=lambda c: C)

    # thin light line at eye level, just proud of the mask
    NL = 44
    verts = []
    for de in (-0.0058, 0.0058):
        for i in range(NL):
            u = i / (NL - 1)
            az = (u - 0.5) * 1.15
            taper = math.sin(math.pi * u) ** 0.35
            el = 0.01 + de * taper
            verts.append(head_pt(dirv(az, el), 0.9978))
    part("visor_line", verts, grid_faces(NL, 2, False), "visor", "head", ref=lambda c: C, wn=False)

# ----------------------------------------------------------------- torso (v2)
TORSO_RX = hermite_keys([(1.19, 0.116), (1.24, 0.126), (1.30, 0.137), (1.36, 0.147), (1.39, 0.149),
                         (1.415, 0.143), (1.44, 0.126), (1.458, 0.100), (1.47, 0.068), (1.476, 0.042)])
TORSO_RYF = hermite_keys([(1.19, 0.078), (1.26, 0.088), (1.34, 0.094), (1.40, 0.086), (1.44, 0.069),
                          (1.468, 0.050), (1.475, 0.035)])
TORSO_RYB = hermite_keys([(1.19, 0.080), (1.28, 0.088), (1.36, 0.092), (1.42, 0.086), (1.455, 0.072),
                          (1.468, 0.055), (1.475, 0.040)])
TORSO_N = lambda z: 2.35

def pec(z, th):
    """sculpted pectoral plane: crisp lower edge rising toward the armpit, soft upper blend."""
    a = abs(th)
    ze = 1.292 + 0.04 * min(1.0, a / 1.35) ** 1.6
    lower = sig((z - ze) / 0.006)
    upper = 1 - sig((z - 1.418) / 0.024)
    lat = gauss((a - 0.60) / 0.44) + 0.30 * gauss(a / 0.25)
    rib = 0.006 * gauss((z - 1.255) / 0.03) * gauss((a - 0.55) / 0.35)      # soft lower ribcage plane
    return 0.030 * lower * upper * min(1.0, lat) + rib

def torso_prof(off=0.0, use_pec=True):
    base = section(TORSO_RX, TORSO_RYF, TORSO_RYB, TORSO_N)
    def p(z, th):
        x, y = base(z, th)
        c = math.cos(th)
        b = off
        if use_pec and c > 0:
            b += pec(z, th) * c
        return radial(x, y, b)
    return p

def build_torso():
    core = torso_prof(-0.007, use_pec=False)
    loft("chest_core", core, 1.20, 1.474, "joint_graphite", "chest", nu=32, nv=12, cap1=True)
    pr = torso_prof(0.0)
    zb = lambda th: 1.205 + 0.05 * max(0.0, math.cos(th)) ** 2
    zt = lambda th: 1.455 - 0.02 * math.sin(th) ** 2
    G = 0.009
    loft("chest_front.L", pr, 0, 0, "shell_white", "chest", nu=18, nv=26, th0=G, th1=rad(86),
         zb=zb, zt=zt, solid=0.005, bevel=0.0016, vol=(1.22, 1.45), drop_inner=True)
    loft("chest_front.R", pr, 0, 0, "shell_white", "chest", nu=18, nv=26, th0=-rad(86), th1=-G,
         zb=zb, zt=zt, solid=0.005, bevel=0.0016, drop_inner=True)
    loft("chest_back.L", pr, 0, 0, "shell_white", "chest", nu=13, nv=10, th0=rad(92), th1=math.pi - G,
         zb=lambda th: 1.215, zt=lambda th: 1.462, solid=0.005, bevel=0.0016, drop_inner=True)
    loft("chest_back.R", pr, 0, 0, "shell_white", "chest", nu=13, nv=10, th0=math.pi + G, th1=2*math.pi - rad(92),
         zb=lambda th: 1.215, zt=lambda th: 1.462, solid=0.005, bevel=0.0016, drop_inner=True)

    # black abdomen: three broad flat bands with narrow grooves (spine bone)
    rx = hermite_keys([(1.04, 0.102), (1.10, 0.090), (1.16, 0.094), (1.245, 0.117)])
    ry = hermite_keys([(1.04, 0.072), (1.10, 0.064), (1.16, 0.067), (1.245, 0.075)])
    def abd(z, th):
        u = ((z - 1.078) / 0.042) % 1.0
        k = 0.95 + 0.05 * min(1.0, 2.2 * math.sin(math.pi * u))
        if z > 1.204 or z < 1.078: k = 0.95
        e = 2 / 2.6
        return rx(z) * k * spow(math.sin(th), e), -ry(z) * k * spow(math.cos(th), e)
    loft("abdomen", abd, 1.04, 1.245, "joint_graphite", "spine", nu=32, nv=34, cap0=True, cap1=True, vol=(1.045, 1.24))
    cylinder("waist_rod", (0, 0.068, 1.15), 0.008, 0.13, segs=10, bone="spine", mat="metal_dark", bevel=0.001)

    # pelvis (hips bone): streamlined shell, narrower at the crotch, V-cut leg openings
    prx = hermite_keys([(0.855, 0.045), (0.88, 0.088), (0.92, 0.124), (0.97, 0.139), (1.02, 0.134),
                        (1.06, 0.121), (1.09, 0.112)])
    pryf = hermite_keys([(0.855, 0.048), (0.90, 0.080), (0.96, 0.092), (1.03, 0.089), (1.09, 0.080)])
    pryb = hermite_keys([(0.855, 0.052), (0.90, 0.090), (0.95, 0.103), (1.02, 0.097), (1.09, 0.082)])
    ppb = section(prx, pryf, pryb, lambda z: 2.6)
    def ppr(z, th):   # soft lower-belly plane at the front
        x, y = ppb(z, th)
        return radial(x, y, 0.004 * gauss((z - 0.99) / 0.05) * gauss(th / 0.7))
    core = lambda z, th: tuple(c * 0.93 for c in ppr(z, th))
    loft("pelvis_core", core, 0.855, 1.07, "joint_graphite", "hips", nu=28, nv=10, cap0=True, cap1=True)
    zbf = lambda th: 0.872 + 0.094 * abs(math.sin(th)) ** 1.45
    loft("pelvis_front", ppr, 0, 0, "shell_white", "hips", nu=30, nv=15, th0=-rad(87), th1=rad(87),
         zb=zbf, zt=lambda th: 1.085, solid=0.005, bevel=0.0016, vol=(0.87, 1.08), drop_inner=True)
    loft("pelvis_back", ppr, 0, 0, "shell_white", "hips", nu=24, nv=12, th0=rad(93), th1=rad(267),
         zb=lambda th: 0.900 + 0.066 * abs(math.sin(th)) ** 1.6, zt=lambda th: 1.085, solid=0.005, bevel=0.0016,
         drop_inner=True)

SHX = 0.188

def section4(rxo, rxi, ryf, ryb, n):
    """superellipse section with separate outer (+X) / inner (-X) half-widths and front/back depths."""
    def p(z, th):
        e = 2.0 / n(z)
        s, c = math.sin(th), math.cos(th)
        rx = rxo(z) if s > 0 else rxi(z)
        ry = ryf(z) if c > 0 else ryb(z)
        return rx * spow(s, e), -ry * spow(c, e)
    return p

def dome(z, a, b, k, top=True):
    """radius factor that rounds a shell end inward over the last (b - a) of its length."""
    s = (z - a) / (b - a) if top else (b - z) / (b - a)
    s = max(0.0, min(1.0, s))
    return 1.0 - k * s * s

def shaped(base, bumps, ends):
    """base section + radial muscle bumps + end rounding. bumps(z, th) -> metres; ends(z, th) -> factor."""
    def p(z, th):
        x, y = base(z, th)
        x, y = radial(x, y, bumps(z, th))
        f = ends(z, th)
        return x * f, y * f
    return p

# ------------------------------------------------------------------- arm (v2)
def build_arm_L():
    X = SHX
    cylinder("shoulder_ball.L", (X - 0.004, 0, 1.392), 0.036, 0.052, axis='X', segs=20, bone="upper_arm.L", bevel=0.007)
    # armoured shoulder cap: squarish, leaning in toward the neck so its top runs into the chest line
    crx = hermite_keys([(1.30, 0.053), (1.35, 0.058), (1.40, 0.059), (1.428, 0.055), (1.446, 0.044), (1.456, 0.028), (1.461, 0.008)])
    cryf = hermite_keys([(1.30, 0.055), (1.35, 0.063), (1.40, 0.065), (1.428, 0.060), (1.446, 0.047), (1.456, 0.030), (1.461, 0.008)])
    cbase = section(crx, cryf, lambda z: cryf(z) * 0.97, lambda z: 2.9)
    CZ0, CZ1 = 1.418, 1.462
    def cap(z, th):
        if z > CZ0:   # elliptical dome over the top: smooth crown, no cusp
            x, y = cbase(CZ0, th)
            f = math.sqrt(max(0.0, 1 - ((z - CZ0) / (CZ1 - CZ0)) ** 2))
            x *= f; y *= f
        else:
            x, y = cbase(z, th)
        x -= 0.22 * (z - 1.30)
        x += 0.003 * gauss((z - 1.385) / 0.03) * max(0.0, math.sin(th))   # subtle outer ridge
        return x, y
    loft("deltoid.L", cap, 0, 0, "shell_white", "upper_arm.L", nu=22, nv=15, cx=X + 0.006, sharp=85, wn=False,
         zb=lambda th: 1.30 + 0.025 * (1 - math.sin(th)) + 0.012 * math.cos(th) ** 2,
         zt=lambda th: 1.4615, cap1=True, solid=0.004, bevel=0.0, even=False)
    # upper arm: deltoid insertion -> bicep (front) / tricep (back) -> narrow, rounded above the elbow.
    # inner side kept flatter so the arm clears the ribcage when it swings or crosses the body
    urxo = hermite_keys([(1.17, 0.033), (1.21, 0.039), (1.27, 0.045), (1.338, 0.046)])
    urxi = hermite_keys([(1.17, 0.031), (1.21, 0.035), (1.27, 0.038), (1.338, 0.039)])
    uryf = hermite_keys([(1.17, 0.032), (1.20, 0.039), (1.24, 0.048), (1.285, 0.047), (1.338, 0.043)])
    uryb = hermite_keys([(1.17, 0.036), (1.215, 0.046), (1.265, 0.050), (1.30, 0.048), (1.338, 0.045)])
    ub = section4(urxo, urxi, uryf, uryb, lambda z: 2.3)
    ubz = lambda th: 1.172 + 0.046 * max(0.0, math.cos(th)) ** 1.6     # front cut back for elbow flexion
    upr = shaped(ub, lambda z, th: 0.004 * gauss((z - 1.245) / 0.035) * gauss(th / 0.6),
                 lambda z, th: dome(z, ubz(th) + 0.032, ubz(th), 0.16, top=False))
    loft("bicep.L", upr, 0, 0, "shell_white", "upper_arm.L", nu=22, nv=14, cx=X,
         zb=ubz, zt=lambda th: 1.338, solid=0.004, bevel=0.0014, vol=(1.226, 1.335))
    cylinder("upper_arm_core.L", (X, 0, 1.25), 0.030, 0.22, segs=16, bone="upper_arm.L")
    cylinder("elbow.L", (X, 0.0, 1.115), 0.031, 0.062, axis='X', segs=22, bone="forearm.L", bevel=0.004)
    for s in (-1, 1):
        cylinder(f"elbow_cap{s}.L", (X + s*0.033, 0.0, 1.115), 0.024, 0.006, axis='X', segs=14,
                 bone="forearm.L", mat="metal_dark", bevel=0.0015)
    # forearm: full just below the elbow, tapering to a slim wrist; front top chamfered for flexion
    frx = hermite_keys([(0.895, 0.025), (0.93, 0.028), (0.975, 0.034), (1.02, 0.041), (1.055, 0.044), (1.086, 0.042)])
    fb = section4(frx, lambda z: frx(z) * 0.94, lambda z: frx(z) * 1.04, lambda z: frx(z) * 1.10, lambda z: 2.4)
    fzt = lambda th: 1.084 - 0.056 * max(0.0, math.cos(th)) ** 1.6
    fpr = shaped(fb, lambda z, th: 0.005 * gauss((z - 1.030) / 0.035) * gauss((th - 1.9) / 0.55),   # brachioradialis
                 lambda z, th: dome(z, fzt(th) - 0.030, fzt(th), 0.17) * dome(z, 0.915, 0.896, 0.06, top=False))
    loft("forearm_out.L", fpr, 0, 0, "shell_white", "forearm.L", nu=14, nv=12, cx=X,
         th0=rad(4), th1=rad(176), zb=lambda th: 0.896, zt=fzt, solid=0.004, bevel=0.0013, vol=(0.90, 1.026))
    loft("forearm_in.L", fpr, 0, 0, "shell_white", "forearm.L", nu=14, nv=12, cx=X,
         th0=rad(184), th1=rad(356), zb=lambda th: 0.896, zt=fzt, solid=0.004, bevel=0.0013)
    cylinder("forearm_core.L", (X, 0, 0.99), 0.024, 0.23, segs=14, bone="forearm.L")
    cylinder("wrist_ring.L", (X, 0, 0.884), 0.027, 0.016, segs=18, bone="forearm.L", mat="metal_dark", bevel=0.003)
    build_hand_L(X)

# ------------------------------------------------------------------ hand (v2)
FINGERS = {  # name: (y, width, thickness, [segment lengths])
    "index":  (-0.0246, 0.0144, 0.0152, [0.042, 0.026, 0.021]),
    "middle": (-0.0082, 0.0150, 0.0158, [0.046, 0.028, 0.022]),
    "ring":   (0.0082, 0.0144, 0.0152, [0.043, 0.026, 0.021]),
    "pinky":  (0.0238, 0.0128, 0.0138, [0.034, 0.021, 0.018]),
}
FINGER_BASE_Z = 0.757
THUMB_BASE = Vector((0.188 - 0.004, -0.031, 0.840))
THUMB_DIR = Vector((-0.22, -0.50, -0.84)).normalized()
THUMB_SEGS = [0.037, 0.029, 0.023]

def phalanx(name, top, length, w, th, bone, tip=False, rot=None, nu=10, nv=8):
    """rounded, slightly tapered finger segment hanging down (-Z) from `top`; x = thickness, y = width."""
    top = Vector(top)
    def fn(u, v):
        a = 2 * math.pi * u
        e0 = (1 - max(0.0, 1 - 2 * v) ** 4) ** 0.35
        e1 = (1 - max(0.0, 2 * v - 1) ** (2.0 if tip else 4)) ** (0.5 if tip else 0.35)
        e = max(0.32 if not tip else 0.18, e0 * e1)
        tap = 1 - 0.10 * v
        x = th / 2 * tap * e * spow(math.cos(a), 2 / 2.4)
        y = w / 2 * tap * e * spow(math.sin(a), 2 / 2.4)
        if tip:  # nail side (back of finger, +X) slightly flatter
            x *= 1 - 0.12 * max(0.0, math.cos(a)) * v
        p = Vector((x, y, -v * length))
        if rot is not None:
            p = rot @ p
        return top + p
    verts, faces = surf(fn, nu, nv, True, True, True)
    ax = (rot @ Vector((0, 0, -1))) if rot is not None else Vector((0, 0, -1))
    ref = lambda c: top + ax * (c - top).dot(ax)
    return part(name, verts, faces, "joint_graphite", bone, ref=ref, sharp=70)

def build_hand_L(X):
    # palm: slim tapered block, narrow at the wrist and widest across the knuckles, slightly domed back
    Z0, Z1 = FINGER_BASE_Z + 0.002, 0.864
    ph = hermite_keys([(Z0, 0.0108), (0.79, 0.0118), (0.83, 0.0122), (Z1, 0.0112)])      # half thickness
    pw = hermite_keys([(Z0, 0.0345), (0.78, 0.0348), (0.83, 0.0318), (Z1, 0.0265)])      # half width
    pb = section(ph, pw, pw, lambda z: 3.2)
    pend = lambda z, th: dome(z, Z0 + 0.008, Z0, 0.10, top=False) * dome(z, Z1 - 0.010, Z1, 0.12)
    palm = shaped(pb, lambda z, th: 0.0022 * max(0.0, math.sin(th)) ** 2, pend)
    loft("palm.L", palm, Z0, Z1, "joint_graphite", "hand.L", nu=24, nv=9, cx=X, cy=-0.002, cap0=True, cap1=True)
    plate = shaped(pb, lambda z, th: 0.0022 * max(0.0, math.sin(th)) ** 2 + 0.0008, pend)
    loft("hand_plate.L", plate, 0, 0, "shell_white", "hand.L", nu=12, nv=8, cx=X, cy=-0.002,
         th0=rad(38), th1=rad(142), zb=lambda th: 0.772, zt=lambda th: 0.852, solid=0.0026, solid_offset=1.0,
         bevel=0.0009)
    ellipsoid("wrist_ball.L", (X, 0, 0.866), (0.021, 0.021, 0.019), "joint_graphite", "hand.L", nu=14, nv=8)
    for fname, (y, w, th, segs) in FINGERS.items():
        z = FINGER_BASE_Z
        for k, L in enumerate(segs):
            bone = f"{fname}_0{k+1}.L"
            tip = k == 2
            cylinder(f"{fname}_k{k}.L", (X, y, z), th * 0.40, w * 0.80, axis='Y', segs=8, bone=bone,
                     bevel=0.0, rings=2)
            phalanx(f"{fname}_s{k}.L", (X, y, z + 0.0015), L - 0.0010 + (0.002 if tip else 0),
                    w * (1 - 0.04 * k), th * (1 - 0.05 * k), bone, tip=tip)
            z -= L
    rot = Vector((0, 0, -1)).rotation_difference(THUMB_DIR).to_matrix()
    p = THUMB_BASE.copy()
    for k, L in enumerate(THUMB_SEGS):
        bone = f"thumb_0{k+1}.L"
        ellipsoid(f"thumb_k{k}.L", p, (0.008, 0.008, 0.008), "joint_graphite", bone, nu=8, nv=6)
        t = 0.0172 - 0.0014 * k
        phalanx(f"thumb_s{k}.L", p - THUMB_DIR * 0.0015, L + (0.002 if k == 2 else 0.0005), t * 1.04, t, bone,
                tip=(k == 2), rot=rot)
        p = p + THUMB_DIR * L

# ------------------------------------------------------------------- leg (v2)
def build_leg_L():
    X = 0.095
    ellipsoid("hip_ball.L", (X, 0, 0.925), (0.055, 0.057, 0.057), "joint_graphite", "thigh.L", nu=20, nv=12)
    cylinder("thigh_core.L", (X, 0, 0.72), 0.045, 0.36, segs=18, bone="thigh.L")
    # thigh: broad under the hip, quad mass at the front, teardrop above the inner knee, tapering to the knee;
    # the top edge rises to the outside and rounds inward so it tucks under the pelvis when the leg swings
    trxo = hermite_keys([(0.555, 0.048), (0.62, 0.055), (0.70, 0.063), (0.78, 0.069), (0.86, 0.071), (0.93, 0.069)])
    trxi = hermite_keys([(0.555, 0.044), (0.62, 0.051), (0.70, 0.058), (0.78, 0.063), (0.86, 0.064), (0.93, 0.061)])
    tryf = hermite_keys([(0.555, 0.046), (0.64, 0.054), (0.74, 0.063), (0.82, 0.068), (0.93, 0.066)])
    tryb = hermite_keys([(0.555, 0.047), (0.66, 0.055), (0.78, 0.067), (0.86, 0.071), (0.93, 0.069)])
    tb = section4(trxo, trxi, tryf, tryb, lambda z: 2.25)
    def tbump(z, th):
        return (0.011 * gauss((z - 0.755) / 0.085) * gauss(th / 0.52)                       # rectus femoris
                + 0.012 * gauss((z - 0.620) / 0.048) * gauss((th + 0.85) / 0.40)             # vastus medialis
                + 0.006 * gauss((z - 0.715) / 0.080) * gauss((th - 1.25) / 0.45)             # vastus lateralis
                + 0.005 * gauss((z - 0.745) / 0.090) * (gauss((th - 2.75) / 0.4) + gauss((th - 3.55) / 0.4)))
    tzt = lambda th: 0.868 + 0.040 * math.sin(th) - 0.018 * max(0.0, -math.cos(th)) ** 2
    tpr = shaped(tb, tbump, lambda z, th: dome(z, tzt(th) - 0.055, tzt(th), 0.24)
                 * dome(z, 0.585, 0.556, 0.08, top=False))
    loft("thigh_front.L", tpr, 0, 0, "shell_white", "thigh.L", nu=24, nv=16, cx=X, th0=-rad(100), th1=rad(100),
         zb=lambda th: 0.556 - 0.006*math.cos(th), zt=tzt, solid=0.005, bevel=0.0016, vol=(0.56, 0.86))
    loft("thigh_back.L", tpr, 0, 0, "shell_white", "thigh.L", nu=14, nv=16, cx=X, th0=rad(104), th1=rad(256),
         zb=lambda th: 0.565, zt=tzt, solid=0.005, bevel=0.0016)
    cylinder("knee.L", (X, 0.004, 0.49), 0.041, 0.084, axis='X', segs=24, bone="shin.L", bevel=0.005)
    for s in (-1, 1):
        cylinder(f"knee_cap{s}.L", (X + s*0.044, 0.004, 0.49), 0.030, 0.007, axis='X', segs=14, bone="shin.L",
                 mat="metal_dark", bevel=0.0015)
    cylinder("shin_core.L", (X, 0.0, 0.29), 0.030, 0.40, segs=16, bone="shin.L")
    # shin: narrow crest at the front, strong two-headed calf curve at the back, slim above the ankle
    srxo = hermite_keys([(0.12, 0.026), (0.20, 0.032), (0.30, 0.042), (0.38, 0.046), (0.45, 0.045)])
    srxi = lambda z: srxo(z) * 0.95
    sryf = hermite_keys([(0.12, 0.030), (0.25, 0.036), (0.38, 0.043), (0.45, 0.045)])
    sryb = hermite_keys([(0.12, 0.030), (0.17, 0.034), (0.24, 0.049), (0.31, 0.065), (0.37, 0.069),
                         (0.42, 0.063), (0.45, 0.052)])
    sb = section4(srxo, srxi, sryf, sryb, lambda z: 2.3)
    def sbump(z, th):
        return (0.008 * gauss((z - 0.345) / 0.055) * (gauss((th - 2.62) / 0.36) + gauss((th - 3.66) / 0.36))
                + 0.003 * gauss(th / 0.22) * gauss((z - 0.30) / 0.14)
                + 0.006 * gauss((z - 0.36) / 0.06) * gauss((th - 0.75) / 0.35))          # tibialis (outer front)
    spr = shaped(sb, sbump, lambda z, th: dome(z, 0.42, 0.452, 0.10) * dome(z, 0.145, 0.12, 0.06, top=False))
    loft("shin_front.L", spr, 0.12, 0.448, "shell_white", "shin.L", nu=18, nv=15, cx=X, th0=-rad(96), th1=rad(96),
         solid=0.005, bevel=0.0016, vol=(0.125, 0.445))
    loft("calf.L", spr, 0.13, 0.452, "shell_white", "shin.L", nu=15, nv=15, cx=X, th0=rad(101), th1=rad(259),
         solid=0.005, bevel=0.0016)
    cylinder("ankle.L", (X, 0.0, 0.08), 0.031, 0.072, axis='X', segs=20, bone="foot.L", bevel=0.004)
    build_foot_L(X)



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
    verts, faces = surf(sole, 20, 12, True, False, False)
    part("sole.L", verts, faces, "rubber_black", "foot.L", ref=lambda c: Vector((X, c.y, 0.009)))


def build_robot():
    make_materials()
    build_head(); build_neck(); build_torso()
    n0 = len(PARTS)
    build_arm_L(); build_leg_L()
    left = PARTS[n0:]
    for obj, bone in list(left):
        mirror_part(obj, bone.replace(".L", ".R"))
    for name, bone, prof, z0, z1, cx, cy in list(VOLS):
        if bone.endswith(".L"):
            pr = (lambda p: (lambda z, th: (-p(z, -th)[0], p(z, -th)[1])))(prof)
            VOLS.append((name.replace(".L", ".R"), bone.replace(".L", ".R"), pr, z0, z1, -cx, cy))
    return PARTS
