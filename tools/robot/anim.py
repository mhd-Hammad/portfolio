"""Animation definitions. Poses are authored as pose specs (see rig.Solver) on smooth
clamped-Hermite tracks with per-channel time lags (overlap), plus procedural layers."""
import math, random
from mathutils import Vector

FPS = 30
TAU = 2 * math.pi

# --------------------------------------------------------------- tracks
class Track:
    def __init__(self, keys, period=None):
        self.k = sorted(keys, key=lambda k: k[0])
        self.period = period
        self.n = len(self.k[0][1])

    def __call__(self, t):
        k = self.k
        if self.period:
            t = t % self.period
        if len(k) == 1 or t <= k[0][0]:
            return list(k[0][1])
        if t >= k[-1][0]:
            return list(k[-1][1])
        for i in range(len(k) - 1):
            if k[i][0] <= t <= k[i+1][0]:
                break
        t0, p0 = k[i]; t1, p1 = k[i+1]
        h = t1 - t0; s = (t - t0) / h
        out = []
        for c in range(self.n):
            m0 = self.tan(i, c); m1 = self.tan(i + 1, c)
            h00 = 2*s**3 - 3*s**2 + 1; h10 = s**3 - 2*s**2 + s
            h01 = -2*s**3 + 3*s**2; h11 = s**3 - s**2
            out.append(h00*p0[c] + h10*h*m0 + h01*p1[c] + h11*h*m1)
        return out

    def tan(self, i, c):
        k = self.k
        if i == 0 or i == len(k) - 1:
            return 0.0                     # ease in / ease out at the ends
        a, b, d = k[i-1][1][c], k[i][1][c], k[i+1][1][c]
        if (b - a) * (d - b) <= 0:
            return 0.0                     # extremum -> settle (auto-clamped)
        m = (d - a) / (k[i+1][0] - k[i-1][0])
        # limit to avoid overshoot (Fritsch-Carlson style)
        m0 = (b - a) / (k[i][0] - k[i-1][0]); m1 = (d - b) / (k[i+1][0] - k[i][0])
        lim = 3 * min(abs(m0), abs(m1))
        return max(-lim, min(lim, m))

def lerp(a, b, s):
    return [x + (y - x) * s for x, y in zip(a, b)]

def smooth(s):
    s = max(0.0, min(1.0, s))
    return s * s * (3 - 2 * s)

def mir_arm(v):
    """mirror an arm IK vector (wrist, pole, fingerdir, palm normal) to the other side"""
    v = list(v)
    for i in (0, 3, 6, 9):
        v[i] = -v[i]
    return v

def arm(w, p, f, n):
    return list(w) + list(p) + list(f) + list(n)

# --------------------------------------------------------------- presets
def fingers(thumb, index, middle, ring, pinky):
    return list(thumb) + list(index) + list(middle) + list(ring) + list(pinky)

RELAX = fingers((16, 14, 12, 16), (18, 27, 16, -1.5), (22, 31, 18, 0), (27, 34, 20, 1.5), (32, 37, 22, 3))
OPEN = fingers((-4, 2, 2, -6), (2, 3, 2, 5), (2, 3, 2, 0), (3, 3, 2, 4), (4, 4, 2, 9))
PALM = fingers((2, 4, 4, -2), (5, 8, 5, 3), (8, 11, 6, 0), (11, 13, 8, 3), (14, 15, 9, 6))
POINT = fingers((30, 28, 20, 38), (0, 2, 0, 0), (70, 92, 55, -2), (78, 95, 55, 2), (82, 95, 55, 4))
GRASP = fingers((30, 30, 25, 42), (55, 58, 40, 0), (60, 64, 42, 0), (64, 68, 42, 1), (68, 70, 42, 2))
TYPE = fingers((14, 10, 6, 16), (22, 28, 14, 2), (24, 30, 15, 0), (26, 30, 15, 2), (28, 32, 16, 4))
CHIN = fingers((18, 15, 12, 30), (30, 40, 25, 0), (48, 58, 35, 0), (56, 66, 38, 0), (62, 72, 40, 0))
WAVE = fingers((-6, 2, 0, -10), (0, 2, 1, 7), (0, 2, 1, 0), (1, 2, 1, 6), (2, 3, 1, 12))

ARM_L = arm((0.226, -0.012, 0.878), (0.3, 1.0, -0.1), (0.06, -0.15, -1.0), (-1.0, 0.3, 0.05))
ARM_R = mir_arm(ARM_L)

STAND = {
    "root": [0, 0, 0, 0],
    "hips": [0, 0, -0.005, 0, 0, 0],
    "spine": [0.8, 0, 0], "chest": [-1.0, 0, 0], "head": [1.5, 0, 0],
    "shoulder.L": [0, 0], "shoulder.R": [0, 0],
    "arm.L": ARM_L, "arm.R": ARM_R,
    "hand_add.L": [0, 0, 0], "hand_add.R": [0, 0, 0],
    "fingers.L": RELAX, "fingers.R": RELAX,
    "foot.L": [0.10, 0.0, 0.08, 5, 0], "foot.R": [-0.10, 0.0, 0.08, -5, 0],
}

LAGS = {"head": -0.07, "chest": 0.0, "spine": 0.03, "hips": 0.04, "shoulder": 0.05,
        "arm": 0.075, "hand_add": 0.11, "fingers": 0.13, "root": 0.0, "foot": 0.0}

def lag_of(name):
    return LAGS.get(name.split(".")[0], 0.0)

def finalize(S):
    h = S.pop("head")
    S["neck"] = [0.38 * x for x in h]
    S["head"] = [0.62 * x for x in h]
    return S

def copy_stand():
    return {k: list(v) for k, v in STAND.items()}

def breathing(S, t, period, amp=1.0):
    b = math.sin(TAU * t / period)
    S["chest"][0] -= 0.8 * amp * b
    S["spine"][0] -= 0.3 * amp * b
    S["shoulder.L"][0] += 0.9 * amp * math.sin(TAU * t / period - 0.5)
    S["shoulder.R"][0] += 0.9 * amp * math.sin(TAU * t / period - 0.5)
    S["head"][0] += 0.5 * amp * math.sin(TAU * t / period - 0.9)

class Keyed:
    """one-shot action from key tracks + optional procedural layer"""
    def __init__(self, name, dur, tracks, arm_space="chest", extra=None, breath=3.2, feet_space="root", loop=False):
        self.name, self.dur, self.arm_space, self.extra = name, dur, arm_space, extra
        self.feet_space, self.breath, self.loop = feet_space, breath, loop
        self.tracks = {k: Track(v, dur if loop else None) for k, v in tracks.items()}

    def spec(self, t):
        S = copy_stand()
        for k, tr in self.tracks.items():
            tt = t - lag_of(k)
            if not self.loop:
                tt = max(0.0, min(self.dur, tt))
            S[k] = tr(tt)
        if self.breath:
            breathing(S, t, self.breath)
        if self.extra:
            self.extra(S, t)
        S["arm_space"] = self.arm_space
        S["feet_space"] = self.feet_space
        return finalize(S)

def A(*pairs):
    return list(pairs)

# ============================================================ actions
def act_idle():
    P = 4.0
    def spec(t):
        S = copy_stand()
        w = TAU * t / P
        breathing(S, t, P, 1.1)
        sh = math.sin(w)                 # weight shift L/R once per loop
        S["hips"] = [0.012 * sh, 0.002 * math.sin(2*w), -0.006 - 0.002 * (1 - math.cos(2*w)) / 2,
                     0.4 * math.sin(2*w + 0.5), -1.6 * sh, 1.2 * math.sin(w - 0.6)]
        S["spine"][1] += 0.9 * math.sin(w - 0.35)
        S["chest"][1] += 0.6 * math.sin(w - 0.6)
        S["chest"][2] -= 0.8 * math.sin(w - 0.8)
        S["head"] = [1.5 + 1.2 * math.sin(2*w + 2.0) + 0.5 * math.sin(3*w),
                     0.9 * math.sin(w + 0.5) - 0.4 * math.sin(2*w),
                     2.4 * math.sin(w + 1.3) + 0.9 * math.sin(2*w + 0.4)]
        for s, sg in (("L", 1), ("R", -1)):
            a = list(STAND[f"arm.{s}"])
            a[1] += 0.008 * math.sin(w - 1.1 + (0.3 if s == "R" else 0))
            a[0] += sg * 0.004 * math.sin(w - 1.4)
            a[2] += 0.004 * math.sin(2*w - 1.0)
            S[f"arm.{s}"] = a
            S[f"hand_add.{s}"] = [3 * math.sin(w - 1.6 + (0.7 if s == "R" else 0)), 1.5 * math.sin(2*w), 0]
            S[f"fingers.{s}"] = [v * (1 + 0.12 * math.sin(w - 1.9 + 0.2 * i + (1.0 if s == "R" else 0)))
                                 for i, v in enumerate(RELAX)]
        S["arm_space"] = "chest"; S["feet_space"] = "root"
        return finalize(S)
    return "idle", 4.0, spec

def act_talk():
    def L(w, f, n, p=(0.75, 0.4, -0.55)):
        return arm(w, p, f, n)
    up_l = (-0.3, -0.05, 1.0)
    tr = {
        "arm.L": A((0, ARM_L), (0.30, arm((0.218, 0.005, 0.872), (0.3, 1, -0.1), (0.06, -0.1, -1), (-1, 0.3, 0.05))),
                   (0.78, L((0.19, -0.27, 1.025), (0.25, -1, 0.12), up_l)),
                   (1.18, L((0.145, -0.31, 1.06), (0.05, -1, 0.2), (-0.5, 0.0, 1.0))),
                   (1.58, L((0.235, -0.25, 1.00), (0.4, -1, 0.05), (-0.2, -0.1, 1.0))),
                   (1.98, L((0.165, -0.30, 1.05), (0.15, -1, 0.15), (-0.4, 0.0, 1.0))),
                   (2.36, L((0.20, -0.25, 1.01), (0.25, -1, 0.1), up_l)),
                   (3.0, ARM_L)),
        "arm.R": A((0, ARM_R), (0.34, mir_arm(arm((0.218, 0.005, 0.872), (0.3, 1, -0.1), (0.06, -0.1, -1), (-1, 0.3, 0.05)))),
                   (0.84, mir_arm(L((0.20, -0.26, 1.005), (0.3, -1, 0.1), up_l))),
                   (1.24, mir_arm(L((0.135, -0.32, 1.08), (0.0, -1, 0.25), (-0.55, 0.0, 1.0)))),
                   (1.66, mir_arm(L((0.27, -0.24, 1.035), (0.45, -1, 0.1), (-0.15, -0.1, 1.0)))),
                   (2.04, mir_arm(L((0.16, -0.29, 1.02), (0.15, -1, 0.1), (-0.4, 0.0, 1.0)))),
                   (2.42, mir_arm(L((0.21, -0.23, 0.995), (0.3, -1, 0.1), up_l))),
                   (3.0, ARM_R)),
        "fingers.L": A((0, RELAX), (0.55, PALM), (1.6, OPEN), (2.4, PALM), (3.0, RELAX)),
        "fingers.R": A((0, RELAX), (0.6, PALM), (1.7, OPEN), (2.45, PALM), (3.0, RELAX)),
        "hand_add.L": A((0, [0, 0, 0]), (0.8, [-8, 0, 0]), (1.2, [-14, 0, 0]), (1.6, [-6, 0, 0]), (2.0, [-12, 0, 0]), (3.0, [0, 0, 0])),
        "hand_add.R": A((0, [0, 0, 0]), (0.85, [-8, 0, 0]), (1.25, [-15, 0, 0]), (1.7, [-5, 0, 0]), (2.05, [-12, 0, 0]), (3.0, [0, 0, 0])),
        "head": A((0, [1.5, 0, 0]), (0.6, [-1, 2, 3]), (1.1, [4, 0, -2]), (1.5, [0, -3, 4]), (1.9, [3.5, 1, -3]), (2.4, [1, 2, 2]), (3.0, [1.5, 0, 0])),
        "chest": A((0, [-1, 0, 0]), (0.7, [1.5, 0, 1.5]), (1.2, [3, -1, -2]), (1.6, [1, 1, 3]), (2.0, [3, 0, -2]), (2.5, [0.5, 0, 0]), (3.0, [-1, 0, 0])),
        "hips": A((0, STAND["hips"]), (1.0, [0.010, 0, -0.007, 0, -1.2, 1.2]), (2.0, [-0.007, 0, -0.006, 0, 0.9, -1.2]), (3.0, STAND["hips"])),
        "shoulder.L": A((0, [0, 0]), (0.8, [2, 2]), (2.4, [2, 2]), (3.0, [0, 0])),
        "shoulder.R": A((0, [0, 0]), (0.85, [2, 2]), (2.45, [2, 2]), (3.0, [0, 0])),
    }
    return Keyed("talk_gesture", 3.0, tr)

def act_point():
    S0 = Vector((-0.188, 0.0, 1.395))
    tgt = Vector((-1.0, -2.2, 1.85))
    d = (tgt - S0).normalized()
    W = S0 + d * 0.50
    Wo = S0 + d * 0.515 + Vector((0, 0, 0.012))
    pointR = mir_arm(arm((-W.x, W.y, W.z), (0.6, 0.3, -1.0), (-d.x, d.y, d.z), (-0.25, 0.0, -1.0)))
    pointRo = mir_arm(arm((-Wo.x, Wo.y, Wo.z), (0.6, 0.3, -1.0), (-d.x, d.y, d.z), (-0.25, 0.0, -1.0)))
    antic = mir_arm(arm((0.242, 0.025, 0.90), (0.3, 1, -0.1), (0.06, -0.1, -1), (-1, 0.3, 0.05)))
    tr = {
        "arm.R": A((0, ARM_R), (0.32, antic), (0.66, pointRo), (0.92, pointR), (2.5, pointR)),
        "fingers.R": A((0, RELAX), (0.38, RELAX), (0.66, POINT), (2.5, POINT)),
        "hand_add.R": A((0, [0, 0, 0]), (0.6, [0, 0, 0]), (0.75, [-6, 0, 0]), (1.0, [0, 0, 0]), (2.5, [0, 0, 0])),
        "arm.L": A((0, ARM_L), (0.9, arm((0.229, -0.04, 0.885), (0.3, 1, -0.1), (0.0, -0.2, -1), (-1, 0.2, 0.05))), (2.5, arm((0.231, -0.035, 0.882), (0.3, 1, -0.1), (0.0, -0.2, -1), (-1, 0.2, 0.05)))),
        "head": A((0, [1.5, 0, 0]), (0.18, [0, 0, -4]), (0.5, [-6, -2, -22]), (0.85, [-8, -3, -27]), (1.3, [-7, -2.5, -25]), (2.5, [-7, -2, -25.5])),
        "chest": A((0, [-1, 0, 0]), (0.3, [-0.5, 0, -1]), (0.65, [0.5, 0.5, -7]), (1.0, [1.5, 1, -10]), (2.5, [1.3, 1, -9.5])),
        "spine": A((0, [0.8, 0, 0]), (1.0, [1.0, 0.5, -3]), (2.5, [1.0, 0.5, -3])),
        "hips": A((0, STAND["hips"]), (0.45, [0.004, 0, -0.006, 0, -0.4, 0]), (1.1, [-0.011, -0.006, -0.008, 0, 1.2, -3]), (2.5, [-0.010, -0.005, -0.008, 0, 1.0, -3])),
        "shoulder.R": A((0, [0, 0]), (0.7, [4, 5]), (1.0, [3, 4]), (2.5, [3, 4])),
    }
    return Keyed("point", 2.5, tr)

def act_reach():
    def R(w, f, n, p=(0.7, 0.3, -0.7)):
        return mir_arm(arm((-w[0], w[1], w[2]), p, (-f[0], f[1], f[2]), (-n[0], n[1], n[2])))
    antic = R((-0.232, 0.02, 0.895), (-0.06, -0.1, -1), (1, 0.3, 0.05), (-0.3, 1, -0.1))
    reach1 = R((-0.12, -0.47, 1.225), (0.08, -1, 0.06), (0.75, 0.0, -0.65))
    grab = R((-0.125, -0.445, 1.215), (0.08, -1, 0.04), (0.75, 0.0, -0.65))
    side1 = R((-0.26, -0.43, 1.205), (-0.25, -1, 0.02), (0.7, -0.1, -0.7))
    side2 = R((-0.405, -0.355, 1.18), (-0.55, -0.85, 0.0), (0.6, -0.25, -0.75))
    side3 = R((-0.40, -0.35, 1.19), (-0.55, -0.85, 0.05), (0.6, -0.25, -0.75))
    ready = R((-0.27, -0.20, 1.02), (-0.2, -0.9, -0.4), (0.9, 0.2, -0.3))
    tr = {
        "arm.R": A((0, ARM_R), (0.25, antic), (0.85, reach1), (1.08, grab), (1.45, side1), (1.95, side2), (2.3, side3), (2.65, ready), (3.0, ARM_R)),
        "fingers.R": A((0, RELAX), (0.45, RELAX), (0.82, OPEN), (1.02, OPEN), (1.2, GRASP), (2.18, GRASP), (2.4, OPEN), (2.75, PALM), (3.0, RELAX)),
        "hand_add.R": A((0, [0, 0, 0]), (0.9, [-6, 0, 0]), (1.15, [4, 0, 0]), (2.0, [2, -4, 0]), (2.4, [-8, 0, 0]), (3.0, [0, 0, 0])),
        "arm.L": A((0, ARM_L), (0.9, arm((0.232, -0.07, 0.935), (0.3, 1, -0.2), (0.1, -0.3, -1), (-1, 0.2, 0.1))),
                   (2.0, arm((0.236, -0.05, 0.93), (0.3, 1, -0.2), (0.1, -0.3, -1), (-1, 0.2, 0.1))), (3.0, ARM_L)),
        "head": A((0, [1.5, 0, 0]), (0.25, [4, 0, -2]), (0.7, [11, -1, -7]), (1.1, [10, -1, -6]), (1.6, [9, -2, -16]), (1.95, [8, -3, -22]), (2.4, [7, -2, -20]), (3.0, [1.5, 0, 0])),
        "chest": A((0, [-1, 0, 0]), (0.3, [-1.5, 0, 1]), (0.85, [6, 0, -5]), (1.15, [6, 0, -5]), (1.95, [4, 1, -13]), (2.35, [4, 1, -12]), (3.0, [-1, 0, 0])),
        "spine": A((0, [0.8, 0, 0]), (0.9, [3, 0, -2]), (2.0, [2.5, 0.5, -5]), (3.0, [0.8, 0, 0])),
        "hips": A((0, STAND["hips"]), (0.9, [0.0, -0.014, -0.009, 2, 0, -2]), (2.0, [-0.011, -0.008, -0.009, 1, 1.2, -5]), (3.0, STAND["hips"])),
        "shoulder.R": A((0, [0, 0]), (0.85, [2, 9]), (1.2, [2, 8]), (2.0, [3, 4]), (3.0, [0, 0])),
    }
    return Keyed("reach", 3.0, tr, arm_space="root")

def act_present():
    S0 = Vector((-0.188, 0.0, 1.395))
    d = Vector((-0.75, -0.45, -0.50)).normalized()
    W = S0 + d * 0.49
    Wo = S0 + d * 0.505 + Vector((0, 0, 0.012))
    def R(w, f, n, p=(0.3, 0.6, -1.0)):
        return mir_arm(arm((-w[0], w[1], w[2]), p, (-f[0], f[1], f[2]), (-n[0], n[1], n[2])))
    antic = R((-0.205, -0.09, 0.93), (0.25, -0.3, -1), (1, 0.2, 0.2), (-0.1, 0.6, -1))
    fin = R(tuple(W), (-0.75, -0.6, 0.18), (0.12, -0.12, 1.0))
    fino = R(tuple(Wo), (-0.78, -0.55, 0.22), (0.12, -0.12, 1.0))
    fin2 = R(tuple(W + Vector((0.005, 0.004, -0.004))), (-0.75, -0.6, 0.16), (0.12, -0.12, 1.0))
    tr = {
        "arm.R": A((0, ARM_R), (0.28, antic), (0.92, fino), (1.25, fin), (2.5, fin2)),
        "fingers.R": A((0, RELAX), (0.45, RELAX), (0.92, OPEN), (1.5, PALM), (2.5, PALM)),
        "hand_add.R": A((0, [0, 0, 0]), (0.85, [-10, 0, 0]), (1.25, [-4, 0, 0]), (2.5, [-5, 0, 0])),
        "arm.L": A((0, ARM_L), (1.0, arm((0.212, -0.05, 0.89), (0.3, 1, -0.1), (-0.05, -0.25, -1), (-1, 0.15, 0.05))), (2.5, arm((0.213, -0.045, 0.888), (0.3, 1, -0.1), (-0.05, -0.25, -1), (-1, 0.15, 0.05)))),
        "head": A((0, [1.5, 0, 0]), (0.2, [1, 0, -8]), (0.75, [3, -3, -28]), (1.5, [2, -2.5, -26]), (2.1, [0.5, 2, -7]), (2.5, [0.5, 2.5, -4])),
        "chest": A((0, [-1, 0, 0]), (0.3, [-0.5, 0, 2]), (0.95, [-2, 0, -9]), (2.5, [-1.5, 0, -7])),
        "spine": A((0, [0.8, 0, 0]), (1.0, [0.5, 0, -3]), (2.5, [0.5, 0, -2.5])),
        "hips": A((0, STAND["hips"]), (1.0, [0.009, 0, -0.007, 0, -1.2, -2]), (2.5, [0.008, 0, -0.007, 0, -1.0, -2])),
        "shoulder.R": A((0, [0, 0]), (0.9, [3, -3]), (2.5, [2, -2])),
    }
    return Keyed("present", 2.5, tr)

def act_type():
    P = 3.0
    base_l = arm((0.14, -0.285, 1.02), (0.85, 0.35, -0.5), (-0.12, -1.0, -0.32), (0.12, 0.05, -1.0))
    base_r = mir_arm(base_l)
    rnd = random.Random(7)
    taps = {}
    for s in ("L", "R"):
        for fi in range(5):
            n = 1 if fi == 0 else 3 + (fi < 3)
            taps[(s, fi)] = sorted(rnd.uniform(0, P) for _ in range(n))
    def tap(t, times, w=0.06):
        v = 0.0
        for t0 in times:
            dt = ((t - t0 + P / 2) % P) - P / 2
            v += math.exp(-(dt / w) ** 2)
        return v
    def spec(t):
        S = copy_stand()
        w = TAU * t / P
        breathing(S, t, P, 0.8)
        S["head"] = [14 + 1.0 * math.sin(2*w + 0.3), 0.8 * math.sin(w + 1.0), 4.0 * math.sin(w - 0.4) + 1.0 * math.sin(3*w)]
        S["chest"] = [3.5 - 0.5 * math.sin(w), 0.3 * math.sin(w), 1.6 * math.sin(w - 0.7)]
        S["spine"] = [2.0, 0, 0.6 * math.sin(w - 0.9)]
        S["hips"] = [0.004 * math.sin(w - 1.0), 0, -0.007, 0, -0.5 * math.sin(w - 1.0), 0.6 * math.sin(w - 1.2)]
        for s, base, ph in (("L", base_l, 0.0), ("R", base_r, 1.7)):
            a = list(base)
            sg = 1 if s == "L" else -1
            a[0] += sg * (0.016 * math.sin(w + ph) + 0.007 * math.sin(2*w + 0.5 + ph))
            a[1] += 0.010 * math.sin(2*w + ph + 1.0)
            ft = [tap(t, taps[(s, fi)]) for fi in range(5)]
            a[2] += 0.004 * math.sin(3*w + ph) - 0.003 * sum(ft)
            S[f"arm.{s}"] = a
            S[f"hand_add.{s}"] = [-4 + 2.0 * math.sin(w + ph) + 2.5 * sum(ft[1:]), 3 * math.sin(w + ph + 0.4), 0]
            fv = list(TYPE)
            for fi in range(5):
                fv[4*fi] += 22 * ft[fi]
                fv[4*fi + 1] += 12 * ft[fi]
                fv[4*fi + 2] += 6 * ft[fi]
                fv[4*fi] -= 4 * (sum(ft) - ft[fi]) * 0.5   # neighbours lift a touch
            S[f"fingers.{s}"] = fv
        S["arm_space"] = "root"; S["feet_space"] = "root"
        return finalize(S)
    return "type", 3.0, spec

def act_think():
    def R(w, f, n, p):
        return mir_arm(arm((-w[0], w[1], w[2]), p, (-f[0], f[1], f[2]), (-n[0], n[1], n[2])))
    chinR = R((-0.022, -0.196, 1.404), (0.15, 0.45, 0.88), (0.85, 0.3, -0.2), (0.0, -0.25, -1.0))
    chinR2 = R((-0.018, -0.194, 1.406), (0.16, 0.45, 0.88), (0.85, 0.3, -0.2), (0.0, -0.25, -1.0))
    midR = R((-0.12, -0.18, 1.18), (0.4, -0.3, 0.85), (0.8, 0.3, -0.2), (0.0, -0.2, -1.0))
    antR = R((-0.25, -0.02, 0.90), (-0.06, -0.1, -1), (1, 0.3, 0.05), (-0.3, 1, -0.1))
    supL = arm((0.005, -0.165, 1.125), (0.6, 0.35, -0.8), (-1.0, -0.3, 0.1), (0.0, 0.1, 1.0))
    supL2 = arm((0.01, -0.163, 1.128), (0.6, 0.35, -0.8), (-1.0, -0.3, 0.12), (0.0, 0.1, 1.0))
    tr = {
        "arm.R": A((0, ARM_R), (0.3, antR), (0.72, midR), (1.05, chinR), (3.0, chinR2)),
        "fingers.R": A((0, RELAX), (0.5, RELAX), (1.0, CHIN), (3.0, CHIN)),
        "hand_add.R": A((0, [0, 0, 0]), (1.0, [0, 0, 0]), (1.85, [0, 0, 0]), (2.0, [5, 0, 0]), (2.15, [0, 0, 0]), (2.45, [5, 0, 0]), (2.6, [0, 0, 0]), (3.0, [0, 0, 0])),
        "arm.L": A((0, ARM_L), (0.5, arm((0.20, -0.08, 0.95), (0.5, 0.6, -0.8), (-0.3, -0.4, -0.8), (-0.6, 0.0, 0.6))), (1.15, supL), (3.0, supL2)),
        "fingers.L": A((0, RELAX), (1.1, PALM), (3.0, PALM)),
        "head": A((0, [1.5, 0, 0]), (0.25, [3, -2, 2]), (0.9, [8, -8, -4]), (1.6, [9, -10, -5]), (2.4, [8, -11, -3]), (3.0, [8.5, -11, -4])),
        "chest": A((0, [-1, 0, 0]), (1.0, [3, -2, -3]), (3.0, [3, -2.5, -3.5])),
        "spine": A((0, [0.8, 0, 0]), (1.0, [1.5, -1, -1]), (3.0, [1.5, -1, -1])),
        "hips": A((0, STAND["hips"]), (1.1, [0.011, 0, -0.007, 0, -1.4, 2]), (3.0, [0.012, 0, -0.007, 0, -1.6, 2])),
        "shoulder.R": A((0, [0, 0]), (1.0, [3, 4]), (3.0, [3, 4])),
        "shoulder.L": A((0, [0, 0]), (1.1, [1, 5]), (3.0, [1, 5])),
    }
    return Keyed("think", 3.0, tr)

def act_wave():
    def R(w, f, n, p):
        return mir_arm(arm((-w[0], w[1], w[2]), p, (-f[0], f[1], f[2]), (-n[0], n[1], n[2])))
    up = R((-0.355, -0.10, 1.615), (-0.12, -0.12, 1.0), (0.1, -1.0, 0.1), (-0.8, 0.1, -1.0))
    upo = R((-0.36, -0.105, 1.64), (-0.12, -0.12, 1.0), (0.1, -1.0, 0.1), (-0.8, 0.1, -1.0))
    antic = R((-0.245, 0.02, 0.89), (-0.06, -0.1, -1), (1, 0.3, 0.05), (-0.3, 1, -0.1))
    mid = R((-0.30, -0.12, 1.20), (-0.2, -0.4, 0.8), (0.3, -1.0, 0.2), (0.8, 0.3, -1.0))
    tr = {
        "arm.R": A((0, ARM_R), (0.18, antic), (0.45, mid), (0.68, upo), (0.85, up), (1.95, up), (2.2, mid), (2.5, ARM_R)),
        "fingers.R": A((0, RELAX), (0.4, RELAX), (0.7, WAVE), (1.95, WAVE), (2.3, RELAX), (2.5, RELAX)),
        "head": A((0, [1.5, 0, 0]), (0.15, [-2, 0, 0]), (0.55, [-3, 4, -3]), (0.9, [2, 6, -2]), (1.5, [0, 5, -3]), (2.0, [1, 4, -2]), (2.5, [1.5, 0, 0])),
        "chest": A((0, [-1, 0, 0]), (0.7, [-1.5, 1.5, -3]), (2.0, [-1.5, 1.2, -3]), (2.5, [-1, 0, 0])),
        "hips": A((0, STAND["hips"]), (0.9, [0.009, 0, -0.007, 0, -1.2, -1]), (2.0, [0.008, 0, -0.007, 0, -1.0, -1]), (2.5, STAND["hips"])),
        "shoulder.R": A((0, [0, 0]), (0.7, [6, 0]), (2.0, [6, 0]), (2.5, [0, 0])),
        "arm.L": A((0, ARM_L), (1.0, arm((0.225, -0.02, 0.884), (0.3, 1, -0.1), (0.03, -0.2, -1), (-1, 0.25, 0.05))), (2.5, ARM_L)),
    }
    k = Keyed("wave", 2.5, tr)
    def extra(S, t):
        env = smooth((t - 0.75) / 0.25) * (1 - smooth((t - 1.75) / 0.3))
        f = 2.3
        ph = TAU * f * (t - 0.8)
        a = S["arm.R"]
        a[0] += -0.03 * env * math.sin(ph - 0.6)           # forearm sway (lags the hand)
        a[6] += -0.25 * env * math.sin(ph - 0.6)
        S["hand_add.R"] = [0, 0, 0]
        S["hand_add.R"][1] = 22 * env * math.sin(ph)          # wrist side-to-side
        S["hand_add.R"][0] = -4 * env
        S["head"][1] += 1.0 * env * math.sin(ph * 0.5)
    k.extra = extra
    return k

def act_turn():
    Wh = Track(A((0, [90]), (0.1, [89.5]), (0.75, [14]), (1.05, [1.5]), (1.4, [-1]), (2.5, [0])))
    Wc = Track(A((0, [90]), (0.28, [87]), (1.2, [24]), (1.7, [2]), (2.1, [-0.5]), (2.5, [0])))
    Wr = Track(A((0, [90]), (0.42, [87.5]), (1.4, [36]), (1.95, [-1.8]), (2.3, [0]), (2.5, [0])))
    def fstep(t, t0, t1, a, b):
        s = smooth((t - t0) / (t1 - t0))
        p = lerp(a, b, s)
        u = max(0.0, min(1.0, (t - t0) / (t1 - t0)))
        p[2] += 0.05 * math.sin(math.pi * u) ** 1.3
        p[4] = 8 * math.sin(math.pi * u) * (1 - u) - 4 * math.sin(math.pi * u) * u
        return p
    def rotf(p, deg):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        return [p[0]*c - p[1]*s, p[0]*s + p[1]*c, p[2], p[3] + deg, p[4]]
    fl0, fr0 = rotf(STAND["foot.L"], 90), rotf(STAND["foot.R"], 90)
    flm = rotf(STAND["foot.L"], 40)
    def spec(t):
        S = copy_stand()
        breathing(S, t, 3.2)
        wh, wc, wr = Wh(t)[0], Wc(t)[0], Wr(t)[0]
        S["root"] = [0, 0, 0, wr]
        dc = wc - wr
        S["chest"][2] += 0.6 * dc; S["spine"][2] += 0.4 * dc
        S["head"][2] += wh - wc
        S["head"][0] += -2.0 * math.sin(math.pi * smooth(t / 1.1))
        S["head"][1] += -2.5 * math.sin(math.pi * smooth((t - 0.1) / 1.2))
        # steps: right foot first (turning to the right), then left, small settle of right
        S["foot.R"] = fstep(t, 0.5, 0.95, fr0, list(STAND["foot.R"]))
        if t < 1.25:
            S["foot.L"] = fstep(t, 0.9, 1.25, fl0, flm) if t > 0.9 else fl0
        else:
            S["foot.L"] = fstep(t, 1.25, 1.65, flm, list(STAND["foot.L"]))
        wR = smooth((t - 0.3) / 0.25) * (1 - smooth((t - 0.85) / 0.2))
        wL = smooth((t - 0.8) / 0.2) * (1 - smooth((t - 1.55) / 0.25))
        sway = 0.022 * wR - 0.020 * wL
        S["hips"] = [sway, 0, -0.006 - 0.006 * max(wR, wL), 0, -2.5 * wR + 2.3 * wL, 0]
        # arms trail the chest rotation slightly
        dt = 1 / 60
        om = math.radians(Wc(t + dt)[0] - Wc(t - dt)[0]) / (2 * dt)
        for s, sg in (("L", 1), ("R", -1)):
            a = list(STAND[f"arm.{s}"])
            a[1] += -0.10 * 0.22 * sg * om
            a[0] += sg * 0.035 * max(wR, wL)          # hands clear the thighs while stepping
            S[f"arm.{s}"] = a
            S[f"hand_add.{s}"] = [2 * om, 0, 0]
        S["arm_space"] = "chest"; S["feet_space"] = "world"
        return finalize(S)
    return "turn_to_camera", 2.5, spec

def act_walk():
    P = 1.2
    SL = 0.22
    def foot(ph, side):
        sx = 0.10 if side == "L" else -0.10
        yaw = 5 if side == "L" else -5
        ph %= 1.0
        if ph < 0.6:
            s = ph / 0.6
            y = -SL + 2 * SL * s
            z = 0.08
            pitch = 12 * (1 - smooth(s / 0.18))
            if s > 0.72:
                k = smooth((s - 0.72) / 0.28)
                pitch = -22 * k
                z += 0.12 * math.sin(math.radians(22 * k)) * 0.9
        else:
            s = (ph - 0.6) / 0.4
            e = 0.5 - 0.5 * math.cos(math.pi * s)
            y = SL - 2 * SL * e
            z = 0.08 + 0.026 + 0.055 * math.sin(math.pi * min(1, s * 1.05)) ** 1.2 * (1 - 0.35 * s)
            z = 0.08 + (0.026 * (1 - s)) + 0.058 * math.sin(math.pi * s) ** 1.1
            pitch = -22 + 34 * smooth(s * 1.1)
        return [sx, y, z, yaw, pitch]
    def spec(t):
        S = copy_stand()
        ph = t / P
        w = TAU * ph
        S["foot.L"] = foot(ph, "L")
        S["foot.R"] = foot(ph + 0.5, "R")
        S["hips"] = [0.016 * math.sin(w), -0.01, -0.026 - 0.011 * math.cos(2 * w - 0.5), 3.0,
                     -2.2 * math.sin(w), -5.0 * math.cos(w)]
        S["spine"] = [2.5, 1.2 * math.sin(w), 2.2 * math.cos(w - 0.2)]
        S["chest"] = [0.5 + 0.8 * math.cos(2 * w - 0.9), 0.6 * math.sin(w), 3.0 * math.cos(w - 0.3)]
        S["head"] = [-2.5 + 0.8 * math.cos(2 * w - 1.4), 0.8 * math.sin(w - 0.5), -0.8 * math.cos(w - 0.5)]
        for s, sg, off in (("L", 1, 0.0), ("R", -1, 0.5)):
            q = TAU * (ph + off) - 0.35       # arm swing opposite to same-side leg, lagging
            sw = math.cos(q)
            a = list(STAND[f"arm.{s}"])
            a[1] = 0.0 - 0.02 + 0.12 * sw      # +y back when this-side leg forward
            a[2] = 0.885 + 0.035 * (1 - sw) / 2 + 0.01 * (1 - sw) ** 2
            a[0] += sg * (0.006 + 0.008 * (1 - sw) / 2)
            a[7] = -0.15 - 0.35 * (1 - sw) / 2
            S[f"arm.{s}"] = a
            S[f"hand_add.{s}"] = [4 * math.sin(q - 0.5), 0, 0]
            S[f"fingers.{s}"] = [v * (1 + 0.1 * math.sin(q - 1.0)) for v in RELAX]
        S["arm_space"] = "chest"; S["feet_space"] = "root"
        return finalize(S)
    return "walk", 1.2, spec

def all_actions():
    out = []
    for f in (act_idle, act_talk, act_point, act_reach, act_present, act_type, act_think, act_wave, act_turn, act_walk):
        r = f()
        if isinstance(r, Keyed):
            out.append((r.name, r.dur, r.spec))
        else:
            out.append(r)
    return out
