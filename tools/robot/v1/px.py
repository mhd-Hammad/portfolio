import bpy, sys, numpy as np
for f in [a for a in sys.argv[1:] if a.endswith('.png')]:
    im=bpy.data.images.load(f); w,h=im.size
    a=np.array(im.pixels[:]).reshape(h,w,4)
    for (x,y) in [(0.1,0.9),(0.5,0.95),(0.9,0.6),(0.5,0.15),(0.1,0.05)]:
        print(f.split('/')[-1],x,y,(a[int(y*h),int(x*w),:3]*255).astype(int))
