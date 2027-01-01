import os, sys, math, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import importlib, geo, rig, anim

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = anim.FPS
    sc.frame_start = 0
    sc.unit_settings.system = 'METRIC'

def bake_actions(arm_obj, solver, only=None):
    ad = arm_obj.animation_data_create()
    made = []
    for name, dur, spec in anim.all_actions():
        if only and name not in only:
            continue
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        ad.action = act
        nfr = int(round(dur * anim.FPS))
        data = {}
        for fr in range(nfr + 1):
            t = fr / anim.FPS
            sol = solver.solve(spec(t))
            for b, (q, loc) in sol.items():
                d = data.setdefault(b, {"q": [], "l": []})
                if d["q"]:
                    p = d["q"][-1]
                    if p.dot(q) < 0:
                        q = -q
                d["q"].append(q.copy())
                if loc is not None:
                    d["l"].append(loc.copy())
        for b, d in data.items():
            path = f'pose.bones["{b}"].rotation_quaternion'
            for i in range(4):
                fc = act.fcurve_ensure_for_datablock(arm_obj, path, index=i, group_name=b)
                fc.keyframe_points.add(nfr + 1)
                co = []
                for fr, q in enumerate(d["q"]):
                    co += [fr, q[i]]
                fc.keyframe_points.foreach_set("co", co)
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
                fc.update()
            if d["l"]:
                path = f'pose.bones["{b}"].location'
                for i in range(3):
                    fc = act.fcurve_ensure_for_datablock(arm_obj, path, index=i, group_name=b)
                    fc.keyframe_points.add(nfr + 1)
                    co = []
                    for fr, l in enumerate(d["l"]):
                        co += [fr, l[i]]
                    fc.keyframe_points.foreach_set("co", co)
                    for kp in fc.keyframe_points:
                        kp.interpolation = 'LINEAR'
                    fc.update()
        act.use_frame_range = True
        act.frame_start = 0; act.frame_end = nfr
        if name in ("idle", "type", "walk"):
            act.use_cyclic = True
        made.append(act)
        print(f"  action {name}: {dur}s {nfr+1} frames")
    # NLA tracks, one per action
    slot = None
    for act in made:
        tr = ad.nla_tracks.new()
        tr.name = act.name
        st = tr.strips.new(act.name, 0, act)
        try:
            if st.action_slot is None and len(act.slots):
                st.action_slot = act.slots[0]
        except Exception as e:
            print("slot warn", e)
        tr.mute = True
    ad.action = None
    return made

def main(out_blend, out_glb, only=None):
    t0 = time.time()
    reset()
    parts = geo.build_robot()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o, b in parts)
    print(f"parts: {len(parts)}, tris: {tris}")
    arm_obj = rig.build_armature()
    body = rig.skin_and_join(arm_obj, parts)
    solver = rig.Solver(arm_obj)
    bake_actions(arm_obj, solver, only)
    # rest pose display = stand
    sol = solver.solve(anim.finalize(dict(anim.copy_stand(), arm_space="chest", feet_space="root")))
    solver.apply(sol)
    bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
    print(f"saved {out_blend} in {time.time()-t0:.1f}s")
    if out_glb:
        export(out_glb)

def export(out_glb):
    arm_obj = bpy.data.objects["Robot"]
    for pb in arm_obj.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    for o in bpy.context.scene.objects:
        o.select_set(o.name in ("Robot", "RobotBody"))
    bpy.ops.export_scene.gltf(
        filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True,
        export_apply=False, export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
        export_anim_single_armature=True, export_reset_pose_bones=True,
        export_def_bones=False, export_skins=True, export_all_influences=False,
        export_normals=True, export_texcoords=False, export_tangents=False,
        export_materials='EXPORT', export_cameras=False, export_lights=False,
        export_extras=False)
    print("exported", out_glb, os.path.getsize(out_glb) / 1e6, "MB")
    import postglb
    postglb.strip(out_glb)
    print("stripped", out_glb, os.path.getsize(out_glb) / 1e6, "MB")

if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
    glb = os.path.join(HERE, "robot.glb") if "--glb" in sys.argv else None
    main(os.path.join(HERE, "robot.blend"), glb, only)
