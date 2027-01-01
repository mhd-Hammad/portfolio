import sys,os; sys.path.insert(0,os.getcwd())
import bpy, geo, build
build.reset(); parts=geo.build_robot()
for o,b in parts:
    if o.name in ("helmet","visor_glass"):
        vs=[v.co for v in o.data.vertices]
        print(o.name,[round(max(v[i] for v in vs)-min(v[i] for v in vs),4) for i in range(3)],"zmin",round(min(v.z for v in vs),4),"zmax",round(max(v.z for v in vs),4),"ymin",round(min(v.y for v in vs),4))
