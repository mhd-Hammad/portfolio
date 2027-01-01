import bpy, os, json, struct
HERE = os.path.dirname(os.path.abspath(__file__))
glb = os.path.join(HERE, "robot.glb")
print("glb size MB", round(os.path.getsize(glb) / 1e6, 3))
# raw glTF json: animation names + durations
with open(glb, "rb") as f:
    f.read(12); ln, typ = struct.unpack("<II", f.read(8)); js = json.loads(f.read(ln))
acc = js["accessors"]
for a in js.get("animations", []):
    tmax = max(acc[s["input"]]["max"][0] for s in a["samplers"])
    print(f"anim {a['name']:16s} {tmax:.3f}s channels={len(a['channels'])}")
print("extensions", js.get("extensionsUsed"))
print("materials", [m["name"] for m in js["materials"]])
print("nodes", len(js["nodes"]), "meshes", len(js["meshes"]), "skins", len(js["skins"]))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = list(bpy.context.scene.objects)
print("objects", [(o.name, o.type) for o in objs])
arm = [o for o in objs if o.type == 'ARMATURE'][0]
print("bones", len(arm.data.bones), [b.name for b in arm.data.bones])
print("actions", [(a.name, tuple(a.frame_range)) for a in bpy.data.actions])
arm.data.pose_position = "REST"; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
tris = 0; zs = []
for o in objs:
    if o.type == 'MESH' and o.name == 'RobotBody':
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles(); tris += len(me.loop_triangles)
        zs += [(o.matrix_world @ v.co) for v in me.vertices]
print("tris", tris)
print("bbox min", [round(min(v[i] for v in zs), 4) for i in range(3)], "max", [round(max(v[i] for v in zs), 4) for i in range(3)])
