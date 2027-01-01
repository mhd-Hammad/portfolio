import sys,os; sys.path.insert(0,os.getcwd())
import bpy, geo, build, collections
build.reset(); parts=geo.build_robot()
c=collections.Counter()
for o,b in parts:
    k=o.name.split('.')[0].rstrip('0123456789-').split('_k')[0].split('_s')[0]
    c[k]+=sum(len(p.vertices)-2 for p in o.data.polygons)
for k,v in c.most_common(40): print(k,v)
print(sum(c.values()))
