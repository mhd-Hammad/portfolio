"""contact sheet: sheet.py out.png cols img1 img2 ... (all same size)"""
import sys, bpy, numpy as np
HALF = "--half" in sys.argv
argv = [x for x in sys.argv[1:] if not x.startswith("--")]
out, cols, files = argv[0], int(argv[1]), argv[2:]
imgs = []
for f in files:
    im = bpy.data.images.load(f)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    if "--half" in sys.argv[0:0] or HALF: a = a[::2, ::2]
    imgs.append(a)
h, w = imgs[0].shape[:2]
rows = (len(imgs) + cols - 1) // cols
pad = 8
S = np.ones((rows * h + (rows + 1) * pad, cols * w + (cols + 1) * pad, 4), np.float32)
S[..., :3] = 0.85
for i, a in enumerate(imgs):
    r, c = divmod(i, cols)
    y0 = S.shape[0] - (pad + (r + 1) * (h + pad)) + pad
    x0 = pad + c * (w + pad)
    S[y0:y0 + h, x0:x0 + w] = a
max_w = int(sys.argv[sys.argv.index("--maxw") + 1]) if "--maxw" in sys.argv else 0
out_im = bpy.data.images.new("sheet", S.shape[1], S.shape[0], alpha=True)
out_im.pixels[:] = S.ravel()
out_im.filepath_raw = out
out_im.file_format = 'PNG'
out_im.save()
print("sheet", out, S.shape)
