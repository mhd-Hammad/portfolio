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

