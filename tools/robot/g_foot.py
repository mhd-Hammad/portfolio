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

