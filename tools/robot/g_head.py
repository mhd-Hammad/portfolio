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

