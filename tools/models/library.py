"""Create and pack original prop meshes in Blender. Run via npm run models.
Mesh coordinates are converted from Blender Z-up to Three.js Y-up at export.
All dimensions are metres. +Z in the game is the front of a piece of furniture.
"""

import bpy, os, math, random, sys, struct, gzip, hashlib, json
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin, cos, pi
from contextlib import contextmanager

root = Path(__file__).resolve().parents[2]
dest = root / "public" / "geometry"
dest.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
# Material slots match src/engine/models.ts, including a tintable finish.
(
    INK,
    RUBBER,
    BLACK,
    IVORY,
    WHITE,
    GREY,
    CHROME,
    STEEL,
    BRASS,
    WOOD,
    WALNUT,
    OAK,
    PLY,
    RED,
    TEAL,
    NAVY,
    AMBER,
    OLIVE,
    TAN,
    LEATHER,
    CLOTH,
    BLUE,
    GREEN,
    SAGE,
    LEAF,
    SOIL,
    CLAY,
    CARD,
    FOAM,
    LABEL,
    GLASS,
    SCREEN,
    LED,
    TUBE,
    STOP,
    RUST,
    TINT,
    MATTE,
    LINEN,
    SKY,
    ORANGE,
    DUST,
    EMERALD,
    ASPHALT,
    GLINT,
) = range(45)
PAINT = [TEAL, RED, AMBER, OLIVE, NAVY, BLUE, IVORY, GREY]
FAB = [CLOTH, LEATHER, LINEN, RED, TEAL, NAVY, TAN, OLIVE]
WOODS = [WOOD, WALNUT, OAK, PLY]
METALS = [INK, BLACK, STEEL, CHROME, GREY]
R = random.Random()


def pick(a):
    return R.choice(a)


def span(a, b):
    return R.uniform(a, b)


def v(x, y, z):
    return Vector((x, y, z))


def xyz(p):
    return Vector(p)


def unit(p):
    return p.normalized()


def trans(p):
    return Matrix.Translation(p)


def rx(t):
    return Matrix.Rotation(t, 4, "X")


def ry(t):
    return Matrix.Rotation(t, 4, "Y")


def rz(t):
    return Matrix.Rotation(t, 4, "Z")


def scale(a, b, c):
    return Matrix.Diagonal((a, b, c, 1))


def add(p):
    q = T @ Vector(p)
    verts.append((q.x, -q.z, q.y))
    return len(verts) - 1


def face(ids, m, smooth=False):
    faces.append(ids)
    materials.append(m)
    smoothing.append(smooth)


@contextmanager
def local(transform):
    global T
    old = T
    T = T @ transform
    yield
    T = old


def box(x, y, z, w, h, d, m, b=0):
    # Horizontal edges can have a chamfer. The slim vertical band catches reflections.
    w = w * 0.5
    h = h * 0.5
    d = d * 0.5
    b = 0 if compact else min(b, w * 0.76, h * 0.76, d * 0.76)
    rings = [(-h, 0), (h, 0)] if b < 0.0001 else [(-h, b), (-h + b, 0), (h - b, 0), (h, b)]
    prev = []
    for t, k in rings:
        a = w - k
        c = d - k
        ids = [add((x + sx * a, y + t, z + sz * c)) for sx, sz in [(-1, -1), (-1, 1), (1, 1), (1, -1)]]
        if not prev:
            face(ids[::-1], m)
        else:
            for i in range(4):
                face([prev[i - 1], prev[i], ids[i], ids[i - 1]], m)
        prev = ids
    face(prev, m)


def pipe(start, end, r, m, n=8, r1=None, caps=True):
    if compact:
        n = min(n, max(4, n // 2))
        if r < 0.031:
            caps = False
    a = xyz(start)
    b = xyz(end)
    axis = unit(b - a)
    tangent = unit(axis.cross(v(0, 1, 0) if abs(axis.y) < 0.9 else v(0, 0, 1)))
    normal = axis.cross(tangent)
    loops = []
    for p, rad in [(a, r), (b, r if r1 == None else r1)]:
        loops.append(
            [add(p + (tangent * cos(i * 2 * pi / n) + normal * sin(i * 2 * pi / n)) * rad) for i in range(n)]
        )
    low, high = loops
    for i in range(n):
        face([low[i - 1], low[i], high[i], high[i - 1]], m, True)
    if caps:
        face(low[::-1], m)
        face(high, m)


def spindle(x, y, z, r, h, m, n=12, r2=None):
    pipe((x, y, z), (x, y + h, z), r, m, n, r2)


def cable(pts, r, m, n=7):
    for a, b in zip(pts, pts[1:]):
        pipe(a, b, r, m, n, caps=False)


def ring(x, y, z, r, minor, m, n=16, sides=6):
    if compact:
        n, sides = max(7, n // 2), max(3, sides // 2)
    loops = []
    for i in range(n):
        u = i * 2 * pi / n
        loops.append(
            [
                add(
                    (
                        x + cos(u) * (r + minor * cos(2 * pi * j / sides)),
                        y + minor * sin(2 * pi * j / sides),
                        z + sin(u) * (r + minor * cos(2 * pi * j / sides)),
                    )
                )
                for j in range(sides)
            ]
        )
    for i in range(n):
        for j in range(sides):
            face([loops[i - 1][j - 1], loops[i - 1][j], loops[i][j], loops[i][j - 1]], m, True)


def oval(x, y, z, w, h, d, m, n=10, rings=5, power=1):
    if compact:
        n, rings = max(5, n // 2), max(3, rings // 2)

    def f(t):
        return math.copysign(abs(t) ** power, t)

    rows = []
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        k = f(cos(a))
        rows.append(
            [
                add(
                    (
                        x + w * k * f(cos(i * 2 * pi / n)),
                        y + h * f(sin(a)),
                        z + d * k * f(sin(i * 2 * pi / n)),
                    )
                )
                for i in range(n)
            ]
        )
    for j in range(rings):
        for i in range(n):
            ids = [rows[j][i - 1], rows[j + 1][i - 1], rows[j + 1][i], rows[j][i]]
            if j == 0:
                ids.pop()
            if j == rings - 1:
                ids.pop(1)
            face(ids, m, True)


def roller(x, y, z, r=0.045, w=0.04, mat=RUBBER):
    pipe((x - w * 0.5, y, z), (x + w * 0.5, y, z), r, mat, 10)
    if compact:
        return
    pipe((x - w * 0.56, y, z), (x + w * 0.56, y, z), r * 0.41, STEEL, 8)


def keepLegs(w, d, h, m, slant=0.02, thick=0.018, round=True):
    for sx in (-1, 1):
        for sz in (-1, 1):
            x = w * 0.5 * sx
            z = d * 0.5 * sz
            if round:
                p = (x + sx * slant, 0, z + sz * slant)
                pipe(p, (x, h, z), thick, m)
                spindle(*p, thick * 1.22, 0.035, RUBBER, 7)
            else:
                box(x, h * 0.5, z, thick * 2, h, thick * 2, m)


def handle(x, y, z, w=0.132, m=CHROME):
    for s in [-1, 1]:
        pipe((x + s * w * 0.44, y, z), (x + s * w * 0.44, y, z + 0.035), 0.007, m, 6)
    pipe((x - w * 0.52, y, z + 0.035), (x + w * 0.52, y, z + 0.035), 0.009, m, 7)


def labels(x, y, z, w=0.117, h=0.04):
    box(x, y, z, w + 0.014, h + 0.014, 0.008, BRASS)
    box(x, y, z + 0.007, w, h, 0.004, LABEL)
    for i in range(2):
        box(x, y + h * (0.14 - i * 0.27), z + 0.01, w * span(0.43, 0.81), 0.002, 0.002, INK)


def slats(x, y, z, w, n=4, dy=0.014):
    for i in range(n):
        box(x, y + i * dy, z, w, dy * 0.38, 0.004, INK)


def spines(x, y, z, w, h, d, amt):
    step = w / amt
    for i in range(amt):
        if R.random() < 0.11:
            continue
        ww = span(0.73, 0.97) * step
        hh = h * span(0.66, 1.03)
        xx = x + (i - (amt - 1) * 0.5) * step
        col = pick(PAINT + [TAN, TAN, BLACK, LINEN])
        box(xx, y + hh / 2, z, ww, hh, d, col)
        if not compact:
            box(xx, y + hh * 0.74, z + d * 0.503, ww * 0.84, hh * 0.14, 0.003, IVORY if col != IVORY else INK)
        if R.random() < 0.3 and not compact:
            box(xx, y + hh * 0.2, z + d * 0.503, ww * 0.92, 0.006, 0.003, BRASS)


def chair(k):
    w = span(0.388, 0.468)
    d = span(0.37, 0.443)
    h = span(0.421, 0.474)
    m = pick(WOODS if k < 32 else WOODS + PAINT)
    tube = pick([INK, INK, CHROME, STEEL])
    if k < 8:
        m = pick([WOOD, OAK, PLY])
        tube = INK

    # A bent plywood shell with a convex front lip and curved backrest.
    def strip(w, d, thick, m, curve, bend):
        rows = []
        for i in range(7):
            t = (i - 3) / 3
            x = t * w / 2
            half = d * (0.5 - 0.054 * abs(t) ** 6)
            rows.append(
                [
                    add((x, dy * thick + curve * t * t + bend * sz, sz * half))
                    for dy, sz in [(0, -1), (0, 1), (1, 1), (1, -1)]
                ]
            )
        for i in range(1, 7):
            for j in range(4):
                face([rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]], m, True)
        face(rows[0][::-1], m)
        face(rows[-1], m)

    with local(trans((0, h, 0))):
        strip(w, d, 0.02, m, 0.017, -0.006)
    if k < 39 or k % 3:
        sl = span(0.016, 0.047)
        keepLegs(w * 0.81, d * 0.79, h + 0.004, tube, sl, 0.012)
        for s in [-1, 1]:
            pipe((s * w * 0.403, h - 0.026, -d * 0.43), (s * w * 0.403, h - 0.026, d * 0.41), 0.013, tube)
        pipe((-w * 0.41, h - 0.06, -d * 0.28), (w * 0.41, h - 0.06, -d * 0.28), 0.011, tube)
    else:
        for s in [-1, 1]:
            x = s * w * 0.415
            cable([(x, h, -0.16), (x, h, 0.139), (x, 0.03, 0.193), (x, 0.014, -0.21)], 0.016, tube)
        pipe((-w * 0.415, 0.014, -0.21), (w * 0.415, 0.014, -0.21), 0.016, tube)
    ht = span(0.333, 0.46)
    incl = span(0.092, 0.203)
    for s in [-1, 1]:
        xx = s * w * 0.36
        pipe((xx, h - 0.03, -d * 0.29), (xx, h + ht - 0.024, -d * 0.48 - incl * 0.29), 0.012, tube)
    if k >= 38 and k % 4 == 1:
        for i in range(3):
            box(0, h + 0.15 + 0.09 * i, -d * 0.49, w, 0.053, 0.021, m, 0.006)
    else:
        with local(trans((0, h + ht * 0.705, -d * 0.49)) @ rx(-pi / 2 - incl)):
            strip(w, ht * 0.52, 0.019, m, -0.033, 0)
        for s in [-1, 1]:
            for j in [-1, 1]:
                pipe(
                    (s * w * 0.36, h + ht * (0.7 + j * 0.12), -d * 0.41),
                    (s * w * 0.36, h + ht * (0.7 + j * 0.12), -d * 0.36),
                    0.0065,
                    CHROME,
                    6,
                )
    if k >= 48:
        oval(0, h + 0.035, 0, w * 0.47, 0.036, d * 0.47, pick(FAB), 12, 6, 0.46)
        if k % 2:
            for s in [-1, 1]:
                pipe((s * w * 0.51, h, 0.12), (s * w * 0.51, h + 0.181, 0.11), 0.014, tube)
                box(s * w * 0.51, h + 0.186, -0.009, 0.049, 0.034, 0.29, m, 0.009)


def officechair(k):
    m = pick(FAB)
    base = pick([BLACK, STEEL, INK])
    h = span(0.414, 0.497)
    for j in range(5):
        with local(ry(2 * pi * j / 5)):
            pipe((0, 0.154, 0), (0, 0.074, 0.286), 0.028, base, 7, 0.016)
            roller(0, 0.037, 0.283, 0.035, 0.06)
    spindle(0, 0.101, 0, 0.046, h - 0.11, base, 10, 0.029)
    spindle(0, 0.253, 0, 0.022, h - 0.19, CHROME)
    box(0, h - 0.037, 0, 0.454, 0.059, 0.452, base, 0.021)
    oval(0, h + 0.016, 0.018, 0.274, 0.064, 0.262, m, 14, 6, 0.45)
    b = span(0.35, 0.72)
    with local(trans((0, h, -0.229)) @ rx(-span(0.04, 0.21))):
        box(0, b * 0.41, -0.02, 0.068, b * 0.87, 0.043, base, 0.013)
        oval(0, b * 0.62, 0.026, 0.237, b * 0.45, 0.068, m, 14, 8, 0.55)
        for j in range(k % 4):
            box(0, b * (0.45 + 0.1 * j), 0.093, 0.342, 0.007, 0.004, base)
    if k % 4:
        for s in [-1, 1]:
            x = s * 0.282
            pipe((x * 0.81, h - 0.04, -0.055), (x, h + 0.197, -0.082), 0.022, base)
            box(x, h + 0.21, -0.02, 0.061, 0.046, 0.283, base, 0.015)
    pipe((0.03, h - 0.07, 0), (0.32, h - 0.105, 0.02), 0.008, CHROME)
    box(0.334, h - 0.108, 0.02, 0.059, 0.02, 0.03, base)


def seat(k, bed=False):
    w = span(1.74, 1.96)
    d = span(0.73, 0.86) if not bed else 2.04
    m = pick(FAB)
    frame = pick(WOODS)
    n = 2 + k % 2
    keepLegs(w - 0.23, d - 0.2, 0.17, frame, 0, 0.041, False)
    box(0, 0.245, 0, w, 0.282, d, frame if bed else m, 0.037)
    if bed:
        box(0, 0.634, -1, w + 0.03, 1.04, 0.104, frame, 0.034)
        box(0, 0.477, 0, w, 0.201, d * 0.968, LINEN, 0.057)
        for x in [-0.425, 0.425]:
            oval(x, 0.647, -0.691, 0.392, 0.091, 0.204, IVORY, 14, 6, 0.55)
        box(0, 0.58, 0.283, w + 0.032, 0.125, 1.36, m, 0.037)
        box(0, 0.664, -0.343, w - 0.09, 0.05, 0.16, TAN, 0.013)
        for i in range(k % 7):
            box(0, 0.646, 0.47 + i * 0.054, w - 0.015, 0.005, 0.023, IVORY)
        return
    for s in [-1, 1]:
        oval(s * (w / 2 - 0.09), 0.442, 0, 0.107, 0.231, d * 0.497, m, 12, 6, 0.43)
    width = (w - 0.37) / n
    for j in range(n):
        x = (j - (n - 1) * 0.5) * width
        oval(x, 0.433, 0.064, width * 0.489, 0.098, d * 0.442, m, 12, 6, 0.45)
        with local(trans((x, 0.637, -d * 0.325)) @ rx(-0.153)):
            oval(0, 0, 0, width * 0.507, 0.319, 0.127, m, 12, 8, 0.47)
            for s in [-1, 1]:
                oval(s * width * 0.224, 0.037, 0.126, 0.016, 0.016, 0.009, frame, 6, 3)
    if k % 3:
        with local(trans((-0.51, 0.63, 0.067)) @ rx(-0.28) @ rz(span(-0.45, 0.45))):
            oval(0, 0, 0, 0.188, 0.183, 0.066, pick(FAB), 12, 6, 0.47)


def bench(k):
    w = span(1.73, 2.06)
    m = pick(WOODS + PAINT)
    n = 3 + k % 4
    keepLegs(w * 0.7, 0.366, 0.427, pick(METALS), 0.016, 0.023, False)
    for i in range(n):
        box(0, 0.438, (i - (n - 1) * 0.5) * 0.46 / n, w, 0.049, 0.42 / n, m, 0.007)
    for s in [-1, 1]:
        pipe((s * w * 0.353, 0.32, -0.14), (s * w * 0.353, 0.85, -0.27), 0.02, INK)
    if k % 5:
        for j in range(3):
            box(0, 0.592 + 0.093 * j, -0.197 - 0.025 * j, w, 0.081, 0.036, m, 0.01)


def table(k, desk=False):
    w = span(1.34, 1.62) if desk else span(1.13, 1.33)
    m = pick(WOODS + [IVORY, TEAL])
    metal = pick(METALS)
    d = 0.733 if desk else 0.828
    h = 0.77 if desk else 0.74
    if not desk and k % 4 == 0:
        spindle(0, h - 0.055, 0, 0.58, 0.055, m, 24)
        spindle(0, 0.015, 0, 0.31, 0.076, metal, 14, 0.055)
        spindle(0, 0.025, 0, 0.052, h - 0.031, metal, 12)
        return
    box(0, h - 0.029, 0, w, 0.058, d, m, 0.009)
    box(0, h - 0.11, -d * 0.386, w * 0.91, 0.143, 0.037, metal)
    keepLegs(w - 0.118, d - 0.125, h - 0.044, metal, 0.009, 0.023, k % 3 == 1)
    if desk:
        side = 1 if k % 2 else -1
        x = side * (w * 0.5 - 0.318)
        box(x, 0.411, 0, 0.424, 0.616, d - 0.099, metal)
        for j in range(3):
            box(x, 0.212 + 0.193 * j, d / 2 - 0.04, 0.407, 0.183, 0.034, m, 0.011)
            handle(x, 0.236 + 0.193 * j, d / 2 - 0.023)
        if k % 3:
            box(0, 0.56, -d * 0.388, w * 0.89, 0.295, 0.027, m)


def cabinet(k, kind):
    w, h, d = {
        "file": (0.53, 1.43, 0.62),
        "locker": (0.56, 1.94, 0.54),
        "cabinet": (1.41, 0.96, 0.54),
        "tvstand": (1.2, 0.56, 0.57),
    }[kind]
    m = pick([GREY, TEAL, OLIVE, NAVY, TAN, IVORY]) if kind in ["file", "locker"] else pick(WOODS)
    trim = pick([STEEL, INK, BRASS])
    box(0, h * 0.49, 0, w * 0.992, h * 0.98, d - 0.057, m, 0.013)
    box(0, h - 0.018, 0, w, 0.036, d, m, 0.006)
    box(0, 0.038, 0, w * 0.95, 0.071, d * 0.91, trim)
    n = (k % 3) + 3 if kind == "file" else (k % 2) + 2 if kind == "cabinet" else 1
    for j in range(n):
        if kind == "file":
            hh = (h - 0.13) / n
            y = 0.076 + hh * (j + 0.5)
            z = d / 2 + (span(0.05, 0.198) if j == n - 2 and k % 3 == 2 else 0)
            if z > d / 2:
                box(0, y - 0.037, z - 0.17, w - 0.094, hh - 0.116, 0.32, INK)
            box(0, y, z - 0.013, w - 0.029, hh - 0.012, 0.036, m, 0.008)
            handle(0, y - 0.038, z + 0.007, 0.193, trim)
            labels(0, y + 0.045, z + 0.007)
        elif kind == "locker":
            box(0, h * 0.5, d / 2 - 0.015, w - 0.034, h - 0.128, 0.037, m, 0.005)
            for y in [0.17, h - 0.282]:
                slats(0, y, d / 2 + 0.007, w * 0.64, 6, 0.026)
            box(w * 0.316, 0.98, d * 0.5 + 0.019, 0.068, 0.169, 0.033, trim, 0.008)
            handle(w * 0.31, 1.01, d * 0.5 + 0.042, 0.034)
            labels(0, h - 0.402, d * 0.5 + 0.011)
        elif kind == "tvstand":
            box(0, h * 0.51, d * 0.5 - 0.019, w - 0.105, h * 0.645, 0.034, INK)
            box(0, h * 0.49, d * 0.5, w - 0.079, 0.031, 0.046, m)
            spines(-0.322, 0.115, d * 0.5 - 0.048, 0.391, 0.146, 0.162, 9)
            box(0.214, 0.36, d * 0.5, 0.451, 0.078, 0.093, BLACK)
            slats(0.2, 0.35, d * 0.5 + 0.05, 0.235, 2)
        else:
            ww = (w - 0.048) / n
            x = (j - (n - 1) * 0.5) * ww
            box(x, h * 0.51, d / 2 - 0.011, ww - 0.009, h - 0.16, 0.035, m, 0.008)
            handle(x, h - 0.204, d / 2 + 0.009, 0.149, trim)


def shelf(k, books=False):
    w = span(1.14, 1.28) if books else span(1.58, 1.79)
    d = 0.43 if books else 0.671
    h = 1.88 if books else 1.96
    m = pick(WOODS) if books else pick([STEEL, OLIVE, NAVY, RUST])
    n = 5 if books else 3 + k % 2
    if books:
        box(0, h * 0.5, -d * 0.47, w, h, 0.041, m)
    for s in (-1, 1):
        if books:
            box(s * w / 2, h * 0.5, 0, 0.048, h, d, m)
        else:
            for t in (-1, 1):
                box(s * w / 2, h * 0.5, t * d * 0.47, 0.033, h, 0.035, m)
    for j in range(n + 1):
        y = 0.08 + j * (h - 0.145) / n
        box(0, y, 0, w, 0.044, d, m)
        if j >= n:
            continue
        if books:
            if R.random() > 0.23:
                spines(0, y + 0.023, 0, w - 0.088, 0.293, 0.256, R.randint(10, 17))
        else:
            for i in range(3):
                if R.random() < 0.31:
                    continue
                with local(
                    trans(((i - 1) * w * 0.304, y + 0.025, 0.013))
                    @ ry(span(-0.09, 0.09))
                    @ scale(0.83, 0.91, 1)
                ):
                    carton(R.randrange(64))


def carton(k):
    w = span(0.49, 0.57)
    d = span(0.41, 0.49)
    h = 0.39
    m = pick([TAN, CARD, CARD, CLAY])
    box(0, h * 0.5, 0, w, h, d, m, 0.005)
    box(0, h + 0.001, 0, w * 0.157, 0.004, d + 0.008, DUST)
    for z in [d * 0.5, -d * 0.5]:
        box(0, h - 0.038, z, 0.156 * w, 0.079, 0.006, DUST)
    if k % 3:
        box(0.057, h * 0.42, d * 0.5 + 0.002, 0.198, 0.115, 0.005, LABEL)
        for i in range(8):
            box(0.017 + i * 0.012, h * 0.419, d * 0.5 + 0.006, span(0.001, 0.008), 0.047, 0.003, INK)
    if k % 4 == 0:
        box(0, h - 0.046, 0, w + 0.021, 0.09, d + 0.024, m)


def stool(k):
    m = pick(WOODS + FAB)
    base = pick(METALS)
    keepLegs(0.206, 0.206, 0.61, base, 0.054, 0.016, k % 2 == 0)
    spindle(0, 0.596, 0, 0.19, 0.068, m, 16, 0.185)
    if k % 3:
        ring(0, 0.237, 0, 0.18, 0.012, base, 12, 5)


def crt(k):
    m = pick([INK, BLACK, GREY, IVORY]) if k >= 7 else [BLACK, INK, GREY, BLACK, INK, BLACK, BLACK][k]
    w = span(0.523, 0.603)
    d = span(0.404, 0.502)
    h = span(0.433, 0.52)
    box(0, h * 0.51, -0.041, w * 0.804, h * 0.855, d * 0.877, m, 0.046)
    box(0, h * 0.5, 0.12, w, h, d * 0.43, m, 0.018)
    box(0, h * 0.545, 0.215, w * 0.888, h * 0.784, 0.059, BLACK, 0.016)
    oval(
        -w * 0.023,
        h * 0.55,
        0.237,
        w * 0.392,
        h * 0.346,
        0.035,
        SCREEN if k % 7 != 6 else GLASS,
        16,
        10,
        0.38,
    )
    for j in range(6):
        box(w * 0.403, 0.046 + j * 0.012, 0.227, 0.048, 0.004, 0.013, GREY)
    for j in range(4):
        box(0.067 + j * 0.026, 0.034, 0.233, 0.021, 0.014, 0.017, STEEL)
    box(-0.182, 0.034, 0.233, 0.017, 0.009, 0.017, LED)
    box(0, 0.017, -0.093, w * 0.808, 0.034, d * 0.641, BLACK)
    if k % 4 == 0:
        for s in [-1, 1]:
            pipe((0, h - 0.051, -0.05), (s * 0.193, h + 0.21, -0.13), 0.004, CHROME, 5)


def vcr(k):
    m = pick([BLACK, INK, GREY, STEEL])
    box(0, 0.052, 0, 0.43, 0.104, 0.314, m, 0.006)
    box(-0.064, 0.062, 0.16, 0.226, 0.042, 0.009, BLACK)
    box(-0.075, 0.06, 0.166, 0.184, 0.006, 0.002, GREY)
    box(0.119, 0.062, 0.161, 0.113, 0.043, 0.011, GLASS)
    for i in range(5):
        box(0.085 + 0.015 * i, 0.059, 0.168, 0.006, 0.019, 0.003, LED)
    for i in range(6):
        box(-0.03 + i * 0.031, 0.019, 0.162, 0.026, 0.012, 0.012, STEEL)
    for i in range(7):
        box(-0.071, 0.105, -0.104 + 0.015 * i, 0.233, 0.003, 0.0065, BLACK)
    if k % 3 == 2:
        box(-0.034, 0.119, 0, 0.187, 0.03, 0.114, BLACK)


def register(k):
    m = pick([IVORY, GREY, TAN, BLACK])
    box(0, 0.081, 0, 0.517, 0.161, 0.451, m, 0.014)
    box(0, 0.087, -0.223, 0.448, 0.103, 0.025, INK)
    box(0, 0.17, 0.083, 0.469, 0.164, 0.196, m, 0.014)
    box(0.116, 0.271, 0.136, 0.218, 0.056, 0.098, LINEN, 0.009)
    with local(trans((0, 0.182, -0.086)) @ rx(-0.46)):
        box(0, 0, 0, 0.438, 0.053, 0.206, BLACK)
        for i in range(9):
            for j in range(4):
                box((i - 4) * 0.044, 0.034, (j - 1.5) * 0.044, 0.038, 0.024, 0.036, RED if i == 1 else IVORY)
    spindle(-0.139, 0.213, 0.131, 0.022, 0.172, STEEL)
    box(-0.139, 0.413, 0.133, 0.204, 0.101, 0.071, m, 0.008)
    box(-0.139, 0.413, 0.17, 0.173, 0.064, 0.01, GLASS)
    for i in range(6):
        box(-0.185 + i * 0.021, 0.412, 0.179, 0.006, 0.022, 0.006, LED)


def phone(k):
    m = pick([INK, BLACK, RED, IVORY, TEAL])
    box(0, 0.04, 0, 0.216, 0.08, 0.226, m, 0.012)
    for i in range(12):
        box(
            0.021 + (i % 3) * 0.028,
            0.085,
            (i // 3 - 1.5) * 0.026,
            0.022,
            0.014,
            0.02,
            IVORY if m != IVORY else INK,
        )
    box(-0.058, 0.131, 0, 0.038, 0.036, 0.201, m, 0.011)
    for s in [-1, 1]:
        oval(-0.058, 0.112, 0.086 * s, 0.041, 0.044, 0.037, m, 9, 5, 0.58)
    cable(
        [
            (-0.079, 0.1, 0.091),
            (-0.123, 0.046, 0.121),
            (-0.164, 0.008, 0.113),
            (-0.148, 0.009, -0.111),
            (-0.076, 0.038, -0.098),
        ],
        0.006,
        BLACK,
        5,
    )


def mug(k):
    m = pick(PAINT)
    h = span(0.084, 0.128)
    r = span(0.035, 0.049)
    spindle(0, 0.002, 0, r * 0.88, h, m, 12, r)
    spindle(0, h + 0.002, 0, r * 0.899, 0.001, WALNUT)
    ring(0, h + 0.003, 0, r * 0.962, 0.003, m, 12, 5)
    with local(trans((r * 0.98, h * 0.55, 0)) @ rx(pi / 2)):
        ring(0, 0, 0, r * 0.68, 0.006, m, 10, 5)


def clock(k):
    m = pick(PAINT + [INK])
    pipe((0, 0, -0.05), (0, 0, 0), 0.188, m, 24)
    pipe((0, 0, 0), (0, 0, 0.009), 0.165, IVORY, 24)
    for i in range(12):
        with local(rz(i * pi / 6)):
            box(0, 0.139, 0.011, 0.007, 0.021, 0.003, INK)
    for i in range(2):
        with local(rz(span(0, pi * 2))):
            box(0, 0.05 - i * 0.015, 0.016 + 0.005 * i, 0.011, 0.114 - 0.027 * i, 0.004, BLACK)
    with local(rz(span(-2, 2))):
        box(0, 0.06, 0.023, 0.005, 0.142, 0.003, RED)


def lamp(k):
    base = pick([CHROME, BRASS, STEEL, WOOD, INK])
    m = pick([LINEN, TAN, CLOTH, RED, OLIVE])
    h = span(1.29, 1.54)
    spindle(0, 0, 0, 0.192, 0.039, base, 14, 0.157)
    spindle(0, 0.027, 0, 0.023, h, base, 10, 0.014)
    for i in range(k % 5):
        spindle(0, h * 0.67 + i * 0.037, 0, 0.032, 0.016, base)
    spindle(0, h, 0, 0.277, 0.291, m, 16, 0.13 if k % 3 else 0.243)
    spindle(0, h - 0.006, 0, 0.248, 0.007, TUBE)
    spindle(0, h + 0.289, 0, 0.019, 0.046, base)
    pipe((0.085, h + 0.03, 0), (0.085, h - 0.188, 0), 0.003, BRASS, 5)


def plant(k):
    m = pick([CLAY, IVORY, OLIVE, INK, TAN])
    h = span(0.287, 0.407)
    spindle(0, 0, 0, 0.154, h, m, 14, 0.224)
    spindle(0, h - 0.049, 0, 0.232, 0.048, m, 14)
    spindle(0, h, 0, 0.211, 0.005, SOIL, 12)
    for j in range(11 + k % 7):
        with local(ry(j * 2.39 + span(-0.3, 0.3))):
            l = span(0.26, 0.611)
            a = span(0.215, 0.971)
            p = (0, h + a, l * 0.395)
            pipe((0, h, 0.041), p, 0.009, OLIVE, 5, 0.004)
            col = pick([GREEN, SAGE, LEAF, OLIVE])
            rows = []
            for i in range(6):
                t = i / 5
                w = (sin(t * pi) * 0.071 + 0.004) * (1.33 if k % 2 else 0.8)
                z = l * (0.79 * t + 0.24)
                y = h + a * (0.77 + 0.39 * t) - 0.364 * t * t + 0.12 * sin(t * pi)
                rows.append([add((s * w, y - 0.022 * abs(s), z)) for s in [-1, 0, 1]])
            for i in range(1, 6):
                for b in (0, 1):
                    ids = [rows[i - 1][b], rows[i][b], rows[i][b + 1], rows[i - 1][b + 1]]
                    face(ids, col, True)


def binprop(k):
    m = pick([INK, GREY, NAVY, TEAL, STEEL])
    r = span(0.17, 0.232)
    h = span(0.47, 0.69)
    spindle(0, 0, 0, r * 0.783, h, m, 12, r)
    spindle(0, h - 0.047, 0, r + 0.008, 0.056, RUBBER, 12)
    spindle(0, h + 0.009, 0, r * 0.937, 0.004, BLACK)
    for i in range(k % 5):
        oval(
            span(-0.11, 0.1),
            h + 0.013,
            span(-0.09, 0.08),
            0.068,
            0.048,
            0.079,
            pick([LABEL, IVORY, TAN]),
            7,
            4,
        )


def vendor(k):
    m = pick(PAINT)
    box(0, 0.966, 0, 0.932, 1.914, 0.864, m, 0.027)
    box(-0.089, 1.18, 0.435, 0.704, 1.281, 0.041, BLACK)
    for j in range(4):
        box(-0.088, 0.64 + j * 0.29, 0.459, 0.674, 0.038, 0.064, STEEL)
        for i in range(5):
            x = -0.35 + i * 0.131
            h = span(0.152, 0.231)
            if R.random() > 0.18:
                box(x, 0.655 + j * 0.29 + h * 0.5, 0.471, 0.105, h, 0.066, pick(PAINT), 0.009)
                box(x, 0.708 + j * 0.29, 0.506, 0.089, 0.049, 0.005, LABEL)
    box(0.342, 1.18, 0.443, 0.161, 0.667, 0.074, INK)
    for i in range(12):
        box(0.298 + i % 3 * 0.044, 1.28 - i // 3 * 0.049, 0.485, 0.034, 0.03, 0.015, GREY)
    box(0.342, 1.39, 0.484, 0.113, 0.059, 0.012, LED)
    box(-0.085, 0.321, 0.439, 0.533, 0.191, 0.06, RUBBER)
    box(-0.085, 0.393, 0.476, 0.543, 0.026, 0.023, STEEL)
    box(-0.074, 1.792, 0.486, 0.658, 0.033, 0.063, TUBE)


def fan(k):
    m = pick([IVORY, TEAL, INK, GREY, STEEL])
    h = span(1.09, 1.339)
    spindle(0, 0, 0, 0.229, 0.047, m, 14, 0.19)
    spindle(0, 0.025, 0, 0.023, h, STEEL)
    pipe((0, h, -0.132), (0, h, 0.015), 0.087, m)
    for i in range(3 + k % 3):
        with local(trans((0, h, 0)) @ rz(i * 2 * pi / (3 + k % 3)) @ ry(0.13)):
            oval(0, 0.126, 0.019, 0.075, 0.109, 0.015, m, 8, 4)
    for i in range(12):
        with local(trans((0, h, 0.02)) @ rz(pi * i / 6)):
            pipe((0, 0, 0.067), (0, 0.263, 0), 0.004, STEEL, 5)
    with local(trans((0, h, 0.03)) @ rx(pi / 2)):
        for i in range(4):
            ring(0, 0.052 - i * 0.014, 0, 0.073 + i * 0.061, 0.004, STEEL, 16, 4)
    pipe((0, h, 0.077), (0, h, 0.102), 0.067, m, 12)


def rack(k):
    spindle(0, 0.02, 0, 0.312, 0.035, STEEL)
    spindle(0, 0, 0, 0.03, 1.42, CHROME)
    for j in range(4):
        with local(ry(j * pi / 2)):
            box(0, 0.795, -0.172, 0.358, 1.162, 0.04, INK)
            for i in range(4):
                y = 0.246 + i * 0.292
                box(0, y, -0.213, 0.419, 0.025, 0.151, STEEL)
                for s in [-1, 1]:
                    box(s * 0.091, y + 0.129, -0.219, 0.166, 0.232, 0.037, pick(PAINT))
                    box(s * 0.091, y + 0.17, -0.244, 0.128, 0.018, 0.01, IVORY)


def barrel(k, boiler=False):
    m = pick([RUST, RED, NAVY, TEAL, TAN, STEEL, INK])
    rad = 0.481 if boiler else 0.303
    h = span(1.81, 2.1) if boiler else span(0.857, 0.98)
    spindle(0, 0.016, 0, rad, h, m, 18)
    for t in [0.013, 0.296, 0.713, 0.99]:
        spindle(0, h * t, 0, rad + 0.012, 0.026, STEEL if k % 3 else m, 18)
    spindle(rad * 0.58, h + 0.024, 0, 0.042, 0.016, INK)
    box(0, h * 0.525, rad, 0.23, 0.177, 0.009, LABEL)
    slats(0, h * 0.501, rad + 0.007, 0.158)
    if boiler:
        for s in [-1, 1]:
            spindle(s * rad * 0.45, h, 0, 0.05, 0.28, STEEL, 9)
            pipe((s * rad * 0.45, h + 0.23, 0), (s * rad * 0.45, h + 0.23, -0.54), 0.052, STEEL)
        pipe((0, h * 0.862, rad - 0.027), (0, h * 0.862, rad + 0.061), 0.101, STEEL, 12)
        pipe((0, h * 0.862, rad + 0.059), (0, h * 0.862, rad + 0.064), 0.081, IVORY, 12)
        box(0.023, h * 0.879, rad + 0.069, 0.008, 0.064, 0.009, RED)
        with local(trans((0, 0.288, rad + 0.11)) @ rx(pi / 2)):
            ring(0, 0, 0, 0.109, 0.012, RED, 12, 5)
        pipe((0, 0.288, rad - 0.02), (0, 0.288, rad + 0.138), 0.019, BRASS)


def pallet(k):
    m = pick(WOODS)
    n = 5 + k % 4
    for x in [-0.559, 0, 0.559]:
        box(x, 0.076, 0, 0.096, 0.107, 1.061, m)
    for i in range(n):
        z = (i - (n - 1) / 2) * 1.05 / n
        box(0, 0.137, z, span(1.237, 1.304), 0.032, 0.867 / n, pick(WOODS))
        if i % 2:
            box(0, 0.014, z, 1.26, 0.027, 0.96 / n, m)


def cone(k):
    m = pick([ORANGE, AMBER, RED])
    h = span(0.59, 0.789)
    box(0, 0.029, 0, 0.451, 0.058, 0.451, RUBBER, 0.011)
    spindle(0, 0.057, 0, 0.18, h - 0.057, m, 12, 0.032)
    for i in range(1 + k % 2):
        t = 0.36 + 0.265 * i
        spindle(0, 0.058 + t * (h - 0.057), 0, 0.186 - 0.148 * t, h * 0.125, IVORY, 12, 0.164 - 0.148 * t)
    spindle(0, h, 0, 0.027, 0.002, INK)


def dolly(k):
    m = pick(PAINT)
    box(0, 0.026, 0.075, 0.552, 0.052, 0.414, m)
    for s in [-1, 1]:
        pipe((s * 0.19, 0.071, -0.081), (s * 0.19, 1.174, -0.17), 0.024, m)
        pipe((s * 0.19, 1.171, -0.17), (s * 0.19, 1.192, -0.34), 0.026, INK)
        roller(s * 0.237, 0.121, -0.158, 0.119, 0.074)
    for i in range(5):
        pipe(
            (-0.19, 0.094 + i * 0.243, -0.085 - 0.019 * i),
            (0.19, 0.094 + i * 0.243, -0.085 - 0.019 * i),
            0.017,
            m,
        )
    if k % 3:
        for i in range(1 + k % 2):
            with local(trans((0, 0.052 + 0.391 * i, 0.146))):
                carton(k)


def cart(k, gurney=False):
    m = pick([STEEL, GREY, TEAL, CHROME, IVORY])
    w = 1.839 if gurney else 1.02
    d = 0.68 if gurney else 0.59
    for s in [-1, 1]:
        for t in [-1, 1]:
            x = s * w * 0.41
            z = t * d * 0.407
            roller(x, 0.062, z, 0.062, 0.052)
            spindle(x, 0.065, z, 0.019, 0.892, m, 7)
        pipe((s * w * 0.41, 0.948, -d * 0.407), (s * w * 0.41, 0.948, d * 0.407), 0.021, m)
    box(0, 0.235, 0, w * 0.91, 0.05, d * 0.91, m)
    if gurney:
        box(0, 0.719, 0, w, 0.077, d, m, 0.017)
        box(0, 0.813, 0, w, 0.137, d, LINEN, 0.027)
        oval(-0.61, 0.909, 0, 0.198, 0.056, 0.302, IVORY, 10, 6, 0.54)
        spindle(0.71, 0.762, -0.318, 0.012, 0.908, CHROME)
        box(0.71, 1.652, -0.318, 0.193, 0.021, 0.024, STEEL)
    else:
        box(0, 0.677, 0, w, 0.527, d, m, 0.023)
        box(0, 0.924, 0, w - 0.059, 0.067, d - 0.059, BLACK)
        for i in range(3):
            oval(-0.244 + 0.245 * i, 0.967, 0, 0.176, span(0.091, 0.192), 0.251, pick(FAB), 8, 4)


def washer(k):
    m = pick([IVORY, WHITE, TEAL, GREY, LINEN])
    box(0, 0.508, 0, 0.74, 1.012, 0.74, m, 0.023)
    box(0, 0.896, 0.379, 0.69, 0.159, 0.029, GREY)
    for i in range(3):
        pipe((0.079 + i * 0.091, 0.911, 0.393), (0.079 + i * 0.091, 0.911, 0.416), 0.032, INK, 8)
    box(-0.184, 0.9, 0.402, 0.192, 0.084, 0.024, INK)
    pipe((0, 0.478, 0.368), (0, 0.478, 0.424), 0.257, STEEL, 20)
    pipe((0, 0.478, 0.423), (0, 0.478, 0.429), 0.204, INK, 20)
    oval(0, 0.478, 0.424, 0.178, 0.178, 0.032, GLASS, 14, 8)
    box(0.215, 0.478, 0.458, 0.036, 0.191, 0.058, RUBBER, 0.012)


def piano(k):
    m = pick([INK, WALNUT, WOOD, BLACK])
    h = span(1.146, 1.357)
    box(0, h * 0.5, -0.106, 1.538, h, 0.394, m, 0.018)
    box(0, h + 0.012, -0.106, 1.58, 0.043, 0.455, m, 0.009)
    box(0, 0.71, 0.126, 1.568, 0.131, 0.409, m)
    for s in [-1, 1]:
        box(s * 0.71, 0.36, 0.255, 0.078, 0.711, 0.082, m)
        box(s * 0.73, 0.828, 0.162, 0.081, 0.136, 0.33, m)
    for i in range(44):
        box(-0.651 + i * 0.03, 0.789, 0.212, 0.029, 0.029, 0.19, IVORY)
        if i % 7 not in (2, 6):
            box(-0.639 + i * 0.03, 0.817, 0.159, 0.018, 0.024, 0.114, BLACK)
    for i in range(3):
        box((i - 1) * 0.088, 0.056, 0.169, 0.052, 0.03, 0.209, BRASS, 0.009)


def arcade(k):
    m = pick(PAINT)
    h = span(1.73, 1.91)
    box(0, h * 0.5, -0.088, 0.801, h, 0.669, m, 0.02)
    box(0, 0.437, 0.25, 0.756, 0.862, 0.29, INK)
    box(0, 0.916, 0.245, 0.796, 0.14, 0.41, m, 0.012)
    box(0, h - 0.125, 0.227, 0.804, 0.267, 0.32, INK)
    box(0, h - 0.12, 0.391, 0.74, 0.194, 0.008, TUBE)
    oval(0, 1.266, 0.265, 0.313, 0.246, 0.077, SCREEN, 14, 8, 0.43)
    spindle(-0.213, 0.98, 0.316, 0.014, 0.106, CHROME)
    oval(-0.213, 1.103, 0.316, 0.047, 0.047, 0.047, RED)
    for i in range(4):
        spindle(0.021 + i * 0.077, 0.979, 0.33, 0.025, 0.016, pick(PAINT), 8)
    box(0, 0.563, 0.396, 0.151, 0.214, 0.022, STEEL)
    box(0, 0.608, 0.413, 0.086, 0.023, 0.016, STOP)


def tree(k):
    # Split trunk, secondary branches, twig fans and crumpled leaf clusters.
    # Canopy cards use the cutout leaf material in the forward shader.
    h = span(2.52, 3.78)
    bend = (span(-0.17, 0.17), h * 0.53, span(-0.14, 0.14))
    pipe((0, 0, 0), bend, 0.167, WALNUT, 8, 0.104)
    pipe(bend, (0, h, 0), 0.112, WALNUT, 7, 0.048)
    for i in range(8):
        a = i * 2.399
        u = span(0.67, 1.43)
        x = cos(a) * u
        z = sin(a) * u
        y = h + span(-0.51, 1.26)
        crotch = (x * 0.713, y - 0.836, z * 0.693)
        pipe(bend, crotch, 0.068, WALNUT, 5, 0.035)
        pipe(crotch, (x, y, z), 0.033, WOOD, 5, 0.012)
        for j in range(3):
            b = a + j * 2.15 + span(-0.66, 0.66)
            base = (x + 0.56 * cos(b), y + span(-0.39, 0.62), z + 0.56 * sin(b))
            if not compact:
                pipe(crotch, base, 0.021, WALNUT, 4, 0.004)
            for q in range(4):
                with local(trans(base) @ ry(b + q * 1.72) @ rx(span(-0.8, 0.95)) @ rz(span(-0.88, 0.74))):
                    w = span(0.39, 0.68)
                    depth = span(0.34, 0.791)
                    c = add((0, 0.043, 0))
                    ring = []
                    for z0 in range(7):
                        t = z0 * pi * 2 / 7
                        ring.append(
                            add(
                                (
                                    cos(t) * w * span(0.61, 1.35),
                                    span(-0.412, 0.226),
                                    sin(t) * depth * span(0.68, 1.36),
                                )
                            )
                        )
                    m = pick([45, 46, 47, 48])
                    if not compact or q < 2:
                        for z0 in range(7):
                            face([c, ring[z0], ring[z0 - 1]], m, compact)


# Painted steel, protective glass, ridged lenses and enamel number plates.
# These indices follow the three conifer tint groups in engine/models.ts.
GLAZING, LENS, REFLECTOR, FLASHER, NUMBER = range(80,85)


def car(k):
    # Four different roof lines on bodies built from a run of transverse
    # sections. The arches are cut into the sides above each tire.
    family=k%4
    body=72+R.randrange(8)
    length=span(1.996,2.201) - (0.092 if family==2 else 0)
    half=span(.842,.889)
    high=span(1.344,1.439) + [-.043,0,.059,.106][family]
    rear,front,back,wind=[
        (-.662,.532,-.307,.164),
        (-.643,.529,-.402,.203),
        (-.829,.493,-.614,.137),
        (-.856,.512,-.754,.193),
    ][family]
    rear,front,back,wind=[(n+span(-.027,.027))*length for n in (rear,front,back,wind)]
    waist=span(.846,.886)
    arch=span(.352,.376)
    r=arch-.042
    wheel=length*span(.596,.634)
    chrome=pick([STEEL, CHROME, INK])
    hub=pick([GREY,STEEL,IVORY])
    spokes=R.choice([4,5,6,8])
    belt=pick([RUBBER,body,INK])
    single=family in (0,2) and k%3!=0

    def edge(z):
        t=abs(z)/length
        return half-.021*t*t-.091*max(0,(t-.861)/.139)**2

    def deck(z):
        if z>front:
            return waist-.092*((z-front)/(length-front))**1.28
        if z<rear:
            return waist-.048*((z-rear)/(length+rear))**2
        return waist

    def lip(z):
        t=abs(z)-wheel
        return r+math.sqrt(max(0,arch*arch-t*t)) if abs(t)<=arch+.00001 else .241

    # Keep both mesh levels on the same profile, with extra edges around
    # the wheel wells, hood, rear quarters and roof on the full model.
    ribs=[-length,-.974*length,0,.974*length,length]
    steps=6 if compact else 12
    for s in (-1,1):
        ribs.extend([s*(wheel+arch+.035),s*(wheel-arch-.035)])
        ribs.extend([s*wheel+arch*cos(pi*i/steps) for i in range(steps+1)])
        if not compact:ribs.extend([s*length*.89,s*length*.94,s*.422])
    previous=None
    for z in sorted(set(round(z,4) for z in ribs)):
        if abs(z)>length+.0004: continue
        x=edge(z)
        y=deck(z)
        low=lip(z)
        crown=.042
        section=[(x-.021,low),(x+.003,low+.028),(x,y-.073),(x-.061,y),(0,y+crown)]
        if not compact:
            section=[section[0],section[1],(x+.009,(y+low)*.5),section[2],
                     (x-.014,y-.026),section[3],(x-.11,y+.013),(x*.55,y+.034),section[-1]]
        row=[add((-a,b,z)) for a,b in section]+[add((a,b,z)) for a,b in section[-2::-1]]
        if previous is None:
            face(row,body)
        else:
            for j in range(len(row)-1):
                face([previous[j],row[j],row[j+1],previous[j+1]],body,True)
        previous=row
    face(previous[::-1],body)
    box(0,.249,0,1.52,.148,2*length-.16,INK,.021)

    # Shared rails keep the glazing in the quarter lights continuous with
    # the two angled windscreens even on the longer wagon.
    def corner(side,end,t):
        start=rear if end<0 else front
        finish=back if end<0 else wind
        return v(side*(half-.074-.091*t),waist-.027+(high-waist-.032)*t,start+(finish-start)*t)

    def sidepanel(s,u,t):
        return corner(s,-1,t).lerp(corner(s,1,t),u)+v(s*.016*sin(t*pi),0,0)

    def pane(end,u,t):
        return corner(-1,end,t).lerp(corner(1,end,t),u)+v(0,.024*sin(u*pi),end*.072*sin(u*pi))

    def surface(point,us,ts,mat,reverse=False):
        prev=None
        for t in ts:
            row=[add(point(u,t)) for u in us]
            if prev:
                for j in range(len(row)-1):
                    ids=[prev[j],prev[j+1],row[j+1],row[j]]
                    face(ids[::-1] if reverse else ids,mat,True)
            prev=row

    def roof(u,t):
        a,b=pane(-1,u,1),pane(1,u,1)
        return a.lerp(b,t)+v(0,.044*sin(pi*t),0)

    rails=[0,.48,1] if compact else [0,.055,.232,.5,.768,.945,1]
    surface(roof,rails,[0,.226,.76,1],body,True)
    for s in (-1,1):
        surface(lambda u,t:pane(s,u,t),rails,[0,1],GLAZING,s<0)
        # Hood and trunk lips cover the seam at the foot of each windscreen.
        for b in (0,1):
            edgepath=[pane(s,u,b) for u in rails]
            cable(edgepath,.023 if b else .032,body if b else RUBBER,6)
        if not compact:
            for x in (.116,.482):
                if s<0 and (family<2 or x>.4):continue
                cable([pane(s,x,.027)+v(0,.006,s*.009),pane(s,x+.161,.124)+v(0,.008,s*.012),
                       pane(s,x+.392,.179)+v(0,.008,s*.009)],.008,RUBBER,4)
                cable([pane(s,x+.096,.143)+v(0,.002,s*.014),pane(s,x+.487,.199)+v(0,.008,s*.014)],.01,INK,5)
            if s<0 and family in (0,1):
                for j in range(1,9):
                    cable([pane(s,u,.09*j+.061)+v(0,0,s*.0015) for u in (.045,.249,.5,.751,.955)],.0016,LEATHER,3)
        split=.389 if single else .532
        posts=[0,.051,split-.021,split+.021,.969,1]
        rungs=[0,1] if compact else [0,.13,.88,1]
        for j,material in enumerate([body,GLAZING,INK,GLAZING,body]):
            surface(lambda u,t:sidepanel(s,u,t),posts[j:j+2],rungs,material,s>0)
        for t in (.034,.979):
            cable([sidepanel(s,u,t) for u in (0,.47,1)],.027,chrome if t<.5 else body,6)
        for u in (0,1):
            cable([sidepanel(s,u,t) for t in rungs],.037,body,6)
        for u in ([] if single else [.098])+[split+.052]:
            z=sidepanel(s,u,0).z
            box(s*(half+.008),waist-.113,z,.018,.042,.169,RUBBER)
            box(s*(half+.022),waist-.102,z,.027,.019,.114,chrome)
        for u in ([split,.947] if single else [.093,split,.947]):
            z=sidepanel(s,u,0).z
            cable([(s*(edge(z)-.023),waist-.027,z),(s*(edge(z)+.001),waist-.101,z),
                   (s*(edge(z)+.011),max(.288,lip(z)+.011),z)],.006,INK,4)
        # Thin rubber moldings between the fenders.
        box(s*(half+.009),.501,0,.025,.065,2*(wheel-arch-.03),belt,.009)
        box(s*(half-.026),.234,0,.051,.074,2*(wheel-arch-.03),body)
        # A pair of folded mirrors just ahead of the front windows.
        arm=sidepanel(s,.904,.133)
        pipe(arm,arm+v(.142*s,.021,-.07),.024,INK,7)
        oval(arm.x+.171*s,arm.y+.065,arm.z-.064,.103,.058,.074,body,9,5,.55)
        if not compact:oval(arm.x+.168*s,arm.y+.061,arm.z-.124,.081,.046,.011,GLASS,8,4,.61)

        for end in (-1,1):
            z=wheel*end
            # Tire, rim lip, stamped wheel cover and five lug nuts.
            with local(trans((s*(half-.079),r,z)) @ rz(-s*pi/2)):
                spindle(0,-.143,0,r,.231,RUBBER,20 if compact else 28)
                spindle(0,.088,0,r*.736,.019,hub,18,.618*r)
                spindle(0,.104,0,r*.534,.012,INK,14)
                spindle(0,.114,0,.084,.018,hub,10,.066)
                if not compact:
                    ring(0,.067,0,r-.045,.044,RUBBER,21,6)
                    ring(0,.109,0,r*.667,.011,chrome,19,5)
                    for j in range(spokes):
                        with local(ry(2*pi*j/spokes+.32)):
                            with local(rz(-.087)):
                                box(.129,.132,0,.137,.019,.058,hub)
                    for j in range(5):
                        a=j*2*pi/5
                        spindle(.051*cos(a),.13,.051*sin(a),.009,.01,STEEL,5)
            if not compact:
                path=[]
                for i in range(steps+1):
                    q=z+arch*cos(i*pi/steps)
                    path.append((s*edge(q),r+.021+arch*sin(i*pi/steps),q))
                cable(path,.018,belt,5)
        # Nose and tail share the bumper envelope. Recess the number plate.
        z=length*s
        box(0,.412,z,half*1.864,.209,.166,belt,.04)
        box(0,.297,z,.921,.086,.119,INK,.017)
        box(0,.462,z+s*.068,half*1.714,.019,.052,chrome)
        box(0,.421,z+s*.097,.439,.171,.021,INK)
        box(0,.421,z+s*.111,.404,.148,.016,NUMBER)
        if s>0:
            box(0,.632,z+.017,.654,.201,.031,INK,.009)
            for j in range(3 if compact else 6):
                box(0,.551+j*.032,z+.042,.631,.009,.026,chrome)
            oval(0,.638,z+.061,.043,.043,.017,STEEL,9,4)
            if not compact:
                for sign in (-1,1):
                    cable([(sign*(edge(q)-.149),deck(q)+.02,q) for q in (front+.027,1.34,1.661, length-.098)],.005,INK,4)
                    box(.492*sign,.355,z+.087,.161,.065,.026,LENS,.01)
        else:
            box(0,.59,z-.024,1.072,.103,.025,INK)
            box(0,.788,z-.019,.148,.048,.02,chrome)
            if family>=2:
                box(0,high-.058,back-.062,.286,.036,.051,REFLECTOR)
        for side in (-1,1):
            x=side*half*.636
            box(x,.655,z+s*.014,.397,.182,.046,INK,.017)
            box(x-side*.031,.659,z+s*.042,.289,.137,.056,LENS if s>0 else REFLECTOR,.013)
            box(x+side*.153,.659,z+s*.038,.067,.137,.044,FLASHER,.014)
            if not compact:
                box(x,.557,z+s*.031,.369,.009,.029,chrome)
                if s<0:box(x-side*.12,.661,z-.074,.057,.102,.011,LENS)
    if family==3:
        for s in (-1,1):
            x=s*half*.615
            cable([(x,high-.021,back+.109),(x,high+.069,back+.198),
                   (x,high+.069,wind-.204),(x,high-.008,wind-.107)],.021,INK,6)
        if not compact:
            for z in (back+.327,wind-.303):
                box(0,high+.071,z,half*1.28,.022,.073,STEEL)


def hydrant(k):
    m = pick([RED, AMBER, RUST, ORANGE])
    spindle(0, 0, 0, 0.158, 0.725, m)
    for y in [0.03, 0.363, 0.677]:
        spindle(0, y, 0, 0.191, 0.041, INK if k % 4 == 0 else m)
    oval(0, 0.707, 0, 0.167, 0.145, 0.167, m)
    pipe((-0.294, 0.491, 0), (0.294, 0.491, 0), 0.103, m, 10)
    for s in [-1, 1]:
        pipe((s * 0.267, 0.491, 0), (s * 0.312, 0.491, 0), 0.12, STEEL, 8)
    spindle(0, 0.813, 0, 0.053, 0.078, BRASS, 6)


def pram(k):
    # Pressed steel carriage with a folding, empty canvas hood.
    finish = pick([TEAL, RED, IVORY, NAVY, LEATHER, EMERALD, BLUE, OLIVE])
    trim = pick([BRASS, CHROME, STEEL])
    lining = pick([LINEN, IVORY, FOAM])
    wheel = span(0.124, 0.163)
    w = span(0.53, 0.616)
    h = span(0.585, 0.636)
    for side in [-1, 1]:
        for end in [-1, 1]:
            q = end * 0.263
            with local(trans((q, wheel, side * 0.29)) @ rx(pi * 0.5)):
                ring(0, 0, 0, wheel - 0.023, 0.023, RUBBER, 20)
                ring(0, 0, 0, wheel - 0.047, 0.009, trim, 16, 5)
                spindle(0, -0.041, 0, 0.032, 0.082, trim, 10)
                for i in range(6):
                    a = pi * i / 3 + k * 0.19
                    pipe((0, 0, 0), ((wheel - 0.045) * cos(a), 0, (wheel - 0.045) * sin(a)), 0.004, STEEL, 5)
            pipe((q, wheel, side * 0.26), (-q, h - 0.07, side * 0.27), 0.017, trim)
            pipe((q, wheel, -0.266), (q, wheel, 0.266), 0.014, STEEL)
        x = span(-0.465, -0.431)
        cable(
            [(-0.144, h - 0.041, side * 0.266), (x, 0.798, side * 0.261), (-0.566, 0.93, side * 0.233)],
            0.019,
            trim,
        )
    pipe((-0.566, 0.93, -0.254), (-0.566, 0.93, 0.254), 0.026, LEATHER)
    box(0, h - 0.088, 0, 0.853, 0.169, w, finish, 0.057)
    box(0, h - 0.018, 0, 0.884, 0.068, w + 0.015, trim, 0.023)
    box(0, h + 0.025, 0, 0.87, 0.137, w, finish, 0.041)
    box(0, h + 0.1, 0, 0.784, 0.052, w - 0.079, lining, 0.022)
    box(0.215, h + 0.146, 0, 0.248, 0.061, w - 0.092, lining, 0.026)
    for side in [-1, 1]:
        pipe((-0.408, h + 0.111, side * w * 0.47), (0.401, h + 0.111, side * w * 0.47), 0.019, trim, 8)
    rad = span(0.29, 0.371)
    opening = span(1.04, 1.85)
    prev = []
    for j in range(10):
        t = opening * j / 9
        row = []
        for i in range(9):
            a = (i / 8 - 0.5) * pi
            r = rad + 0.104 * cos(a)
            row.append(add((0.107 + r * cos(t), h + 0.1 + r * sin(t), 0.5 * w * sin(a))))
            if i and prev:
                face([prev[i - 1], prev[i], row[i], row[i - 1]], finish, True)
        prev = row
        if j % 3 == 0:
            cable(
                [
                    (
                        0.107 + (rad + 0.107 * cos(a)) * cos(t),
                        h + 0.1 + (rad + 0.107 * cos(a)) * sin(t),
                        0.5 * w * sin(a),
                    )
                    for a in [(i / 6 - 0.5) * pi for i in range(7)]
                ],
                0.008,
                trim,
                5,
            )
    for s in [-1, 1]:
        o = add((0.107, h + 0.1, s * w * 0.5))
        row = [
            add((0.107 + rad * cos(j * opening / 9), h + 0.1 + rad * sin(j * opening / 9), s * w * 0.5))
            for j in range(10)
        ]
        for j in range(9):
            face([o, row[j], row[j + 1]], finish)
        pipe((0.107, h + 0.1, s * (w * 0.5 - 0.01)), (0.107, h + 0.1, s * (w * 0.5 + 0.022)), 0.036, trim, 10)


# The wilderness just outside the recorded spaces. Rocks use irregular strata.
# The firs and crop plants have overlapping branch fans, with a denser crown
# at the centre so the silhouettes hold up from above and from below.
SHALE, NEEDLE, FROST, STRAW, SEDGE, HERB, PINE, ALGAE = range(49, 57)


def rock(k):
    sides = R.randint(7, 11)
    tilt = span(-0.17, 0.17)
    ridge = span(0.42, 0.87)
    scale_x = span(0.83, 1.18)
    scale_z = span(0.75, 1.08)
    uv = [
        (i * 2 * pi / sides + span(-0.07, 0.07), span(0.84, 1.13), span(-0.086, 0.086)) for i in range(sides)
    ]
    rows = []
    for j, (y, width) in enumerate(
        ((-0.177, 0.98), (0.23, 1.0), (ridge, span(0.73, 0.95)), (1, span(0.27, 0.61)))
    ):
        row = []
        for a, q, lift in uv:
            r = width * q * span(0.89, 1.12)
            x = cos(a) * r * scale_x + tilt * y
            z = sin(a) * r * scale_z + tilt * y * 1.24
            row.append(add((x, y + lift + tilt * z, z)))
        if j:
            for i in range(sides):
                face([rows[-1][i - 1], row[i - 1], row[i], rows[-1][i]], SHALE)
        rows.append(row)
    face(rows[-1][::-1], SHALE)


# Use four consecutive material slots to encode a bough's UV corners in
# the compact vertex format. Cross each branch at two different rolls so
# observers walking underneath see the needles against the sky.
def bough(center, heading, radius, pitch, roll, width, slot):
    x, y, z = center
    lean = cos(pitch)
    dx, dz = cos(heading), sin(heading)
    along = Vector((dx * lean, sin(pitch), dz * lean))
    side = Vector((-dz, 0, dx))
    wide = side * cos(roll) + side.cross(along) * sin(roll)
    root = Vector((x, y, z))
    tip = root + along * radius
    spread = radius * width
    left = wide * spread
    a, b, c, d = add(root - left), add(root + left), add(tip + left), add(tip - left)
    face([a, b, c, d], {a: slot, b: slot + 1, c: slot + 3, d: slot + 2})


# Windblown snow has a gently sloping back and a curled lip on its lee side.
# Keep each mound below the same collision envelope as the old snowbank.
def drift(k):
    n = 9 if compact else R.randint(15, 19)
    lean = span(-0.25, 0.31)
    phase = span(0.071, 5.55)
    span_z = span(0.89, 1.27)
    ribs = [span(0.91, 1.092) for _ in range(n)]
    rings = [
        (-0.19, 1.43),
        (0.008, 1.22),
        (0.183, 0.97),
        (0.487, 0.776),
        (0.756, 0.56),
        (0.905, 0.417),
        (0.976, 0.216),
    ]
    prev = []
    if compact:
        rings = rings[::2]
    for j, (h, r) in enumerate(rings):
        row = []
        for i in range(n):
            a = i * 2 * pi / n
            w = r * ribs[i] * (1.0 + 0.091 * sin(2 * a + phase + h * 1.4) + 0.062 * cos(3 * a + 2 * phase))
            x = w * cos(a) + lean * h
            z = w * sin(a) * span_z
            y = h + 0.082 * sin(2.77 * z + phase) * h + 0.037 * cos(a * 4 + phase) * r
            row.append(add((x, y, z)))
        if j:
            for i in range(n):
                face([prev[i - 1], row[i - 1], row[i], prev[i]], FROST, True)
        prev = row
    tip = add((lean, 1.013 + 0.082 * sin(phase), 0))
    for i in range(n):
        face([prev[i - 1], tip, prev[i]], FROST, True)


def conifer(k, snow=False):
    h = span(5.02, 7.15)
    side = span(0.146, 0.207)
    start = span(0.148, 0.323)
    lean = span(-0.171, 0.176)
    pipe((0, 0, 0), (lean, h, 0), h * 0.025, WALNUT, 7, 0.021)
    slot = 64 if snow else 60
    tiers = R.randint(10, 12) if compact else R.randint(14, 18)
    for i in range(tiers):
        u = i / tiers
        at = start + (1 - start) * u
        yaw = i * 2.39 + span(-0.073, 0.211)
        n = R.randint(5, 7)
        for j in range(n):
            if R.random() < 0.084 and u < 0.79:
                continue
            angle = yaw + j * 2 * pi / n + span(-0.128, 0.164)
            radius = h * side * (1.07 - 0.819 * u) * span(0.772, 1.204)
            s = span(-0.156, 0.143)
            root = (lean * at, h * at + s * 0.78, 0)
            tilt = span(-0.437, 0.009) + 0.41 * u * u - (0.073 if snow else 0.0)
            main = span(-0.631, 0.371)
            bough(
                root,
                angle,
                radius,
                tilt,
                main + 0.554 if compact else main,
                span(0.468, 0.623) if compact else span(0.342, 0.479),
                slot,
            )
            if not compact:
                bough(
                    root, angle + 0.098, radius * 0.939, tilt + 0.217, main + 1.437, span(0.287, 0.428), slot
                )
            if not compact and i < 4 and j % 2 == 0:
                twig = (
                    root[0] + cos(angle) * radius * 0.567,
                    root[1] + sin(tilt) * radius * 0.567,
                    sin(angle) * radius * 0.567,
                )
                pipe(root, twig, 0.024, WALNUT, 4, 0.011, False)
    for j in range(7):
        bough(
            (lean, h * 0.932, 0), j * 2.398, h * 0.092, span(0.891, 1.543), span(-0.341, 0.622), 0.308, slot
        )


def tuft(k):
    n = R.randint(6, 10) if compact else R.randint(12, 22)
    for i in range(n):
        a = 2 * pi * i / n + span(-0.77, 0.77)
        x = span(-0.12, 0.12)
        z = span(-0.12, 0.12)
        height = span(0.1, 0.49)
        w = span(0.009, 0.037)
        m = pick([STRAW, SEDGE, HERB, SEDGE])
        with local(trans((x, 0, z)) @ ry(a) @ rz(span(-0.54, 0.61))):
            a, b = add((-w, -0.01, 0)), add((w, -0.01, 0))
            c, d = add((-w * 0.74, height * 0.63, 0.033)), add((w * 0.72, height * 0.63, 0.033))
            e = add((0.016, height, span(0.061, 0.192)))
            face([a, b, d, c], m)
            face([c, d, e], m)


def maize(k):
    height = span(1.45, 2.33)
    pipe((0, 0, 0), (0, height, 0), 0.019, SEDGE, 5, 0.008, False)
    for i in range(8):
        with local(trans((0, height * (0.094 + i * 0.109), 0)) @ ry(i * 3.256 + span(-0.14, 0.14))):
            length = span(0.34, 0.74) * (1 - i * 0.056)
            w = span(0.033, 0.051)
            root = add((0, 0, 0))
            left = add((-w, 0.247, length * 0.277))
            right = add((w, 0.261, length * 0.277))
            fold = add((0, 0.31, length * 0.453))
            peak = span(0.25, 0.39)
            a = add((-w * 0.811, peak, length * 0.819))
            b = add((w * 0.701, peak, length * 0.819))
            tip = add((0.036, peak - span(0.05, 0.22), length))
            m = pick([HERB, SEDGE, SEDGE])
            if compact:
                face([root, right, b, a, left], m)
                if i % 2 == 0:
                    face([a, b, tip], m)
            else:
                face([root, right, fold, left], m)
                face([left, fold, a], m)
                face([fold, right, b, a], m)
                face([a, b, tip], m)
    for j in range(5):
        a = j * 2.399
        face(
            [
                add((-0.012, height - 0.114, 0)),
                add((0.017, height - 0.114, 0.023)),
                add((0.126 * cos(a), height + span(0.071, 0.24), 0.126 * sin(a))),
            ],
            STRAW,
        )


def suitcase(k):
    w = span(0.53, 0.79)
    h = span(0.34, 0.48)
    depth = span(0.16, 0.29)
    skin = pick(FAB + WOODS)
    strap = pick([LEATHER, WALNUT, BLACK])
    box(0, h * 0.5 + 0.011, 0, w, h, depth, skin, 0.027)
    box(0, h * 0.5 + 0.011, 0, w + 0.008, h + 0.011, 0.014, strap, 0.004)
    for s in [-1, 1]:
        x = s * w * 0.314
        box(x, h * 0.5 + 0.012, 0, 0.033, h + 0.013, depth + 0.008, strap, 0.007)
        box(x, h * 0.78, 0.5 * depth + 0.011, 0.056, 0.052, 0.01, BRASS, 0.003)
        box(x, h * 0.78, 0.5 * depth + 0.018, 0.033, 0.026, 0.009, strap)
        for d in [-1, 1]:
            box(s * (w * 0.5 - 0.024), 0.034, d * (depth * 0.5 - 0.021), 0.055, 0.056, 0.057, strap, 0.009)
            box(
                s * (w * 0.5 - 0.024), h - 0.013, d * (depth * 0.5 - 0.021), 0.055, 0.056, 0.057, strap, 0.009
            )
        spindle(0.087 * s, h, 0, 0.011, 0.073, BRASS)
    pipe((-0.088, h + 0.076, 0), (0.088, h + 0.076, 0), 0.017, strap)
    with local(trans((-0.045, h * 0.42, depth * 0.5 + 0.006)) @ rz(span(-0.33, 0.22))):
        box(0, 0, 0, 0.134, 0.089, 0.006, IVORY)
        for i in range(3):
            box(0, 0.016 - i * 0.018, 0.004, span(0.052, 0.112), 0.004, 0.005, INK)


def cycle(k):
    paint = pick(PAINT)
    r = span(0.297, 0.357)
    length = span(0.912, 1.165)
    w = length * 0.5
    axle = (-0.095, r * 0.911, 0)
    seat = (-0.256, span(0.77, 0.945), 0)
    head = (w - 0.132, span(0.72, 0.838), 0)
    for x in [-w, w]:
        with local(trans((x, r, 0)) @ rx(pi * 0.5)):
            ring(0, 0, 0, r, 0.026, RUBBER, 20, 5)
            ring(0, 0, 0, r - 0.028, 0.011, CHROME, 20, 4)
            for j in range(10):
                a = j * pi / 5
                pipe((0, 0, 0), ((r - 0.028) * cos(a), 0, (r - 0.028) * sin(a)), 0.0029, STEEL, 3, caps=False)
        pipe((x, r, -0.082), (x, r, 0.082), 0.021, STEEL, 7)
    for s in [-1, 1]:
        pipe((-w, r, s * 0.076), seat, 0.011, paint)
        pipe((-w, r, s * 0.076), axle, 0.013, paint)
        pipe((w, r, s * 0.069), head, 0.015, paint)
        pipe((head[0] - 0.094, 1, s * 0.151), (head[0] - 0.094, 1, s * 0.273), 0.018, RUBBER)
        pipe(axle, (-0.095 + 0.139 * s, r * 0.91, s * 0.103), 0.012, STEEL)
        box(-0.095 + 0.139 * s, r * 0.91, s * 0.141, 0.067, 0.033, 0.109, RUBBER, 0.011)
    pipe(axle, seat, 0.016, paint)
    pipe(axle, head, 0.022, paint)
    pipe((seat[0] + 0.027, seat[1] - span(0.144, 0.351), 0), head, 0.017, paint)
    pipe(head, (head[0] - 0.081, 1, 0), 0.015, CHROME)
    pipe((head[0] - 0.094, 1, -0.212), (head[0] - 0.094, 1, 0.212), 0.013, CHROME)
    oval(*seat, 0.121, 0.048, 0.083, LEATHER, 9, 4, 0.73)
    pipe((-0.095, r * 0.911, -0.061), (-0.095, r * 0.911, -0.045), 0.091, STEEL, 14)
    cable(
        [
            (-w, r + 0.033, -0.065),
            (-0.095, r * 0.911 + 0.081, -0.065),
            (-0.095, r * 0.911 - 0.081, -0.065),
            (-w, r - 0.031, -0.065),
        ],
        0.008,
        INK,
        4,
    )


def skiff(k):
    length = span(3.533, 4.672)
    w = span(0.854, 1.176)
    bands = 11
    hull = pick([TINT, IVORY, WHITE, BLUE, RED])
    for side in [-1, 1]:
        prev = []
        for i in range(bands + 1):
            u = i / bands
            z = (u - 0.5) * length
            q = sin(pi * (0.154 + u * 0.846)) ** 0.63
            r = q * w
            base = (u - 0.44) ** 2
            row = [
                add((x * r * side, y + base * lift, z))
                for x, y, lift in [
                    (0, 0, 0.52),
                    (0.75, 0.151, 0.58),
                    (0.926, 0.41, 0.72),
                    (1, 0.553, 0.735),
                    (1, 0.61, 0.77),
                    (0.86, 0.58, 0.77),
                    (0.53, 0.201, 0.7),
                    (0, 0.121, 0.66),
                ]
            ]
            if prev:
                for j, m in enumerate([INK, hull, hull, RED, OAK, WOOD, PLY]):
                    face([prev[j], row[j], row[j + 1], prev[j + 1]], m, True)
            if i == 0:
                face(row, hull)
            if i in (2, 5, 8) and side == 1:
                box(0, 0.427 + base * 0.77, z, 1.61 * r, 0.062, 0.26, OAK, 0.014)
            prev = row
    for side in [-1, 1]:
        with local(trans((0.51 * w * side, 0.633, 0)) @ ry(side * 0.101)):
            pipe((0, 0, -length * 0.31), (0, 0, length * 0.221), 0.022, OAK)
            box(0, 0, length * 0.27, 0.143, 0.046, 0.466, OAK, 0.017)


CRAG, SANDSTONE = 57, 58


def peak(k, mesa=False):
    # A bent ridgeline with radial spurs, narrow gulleys and a broken summit.
    # Mesa profiles trade the peak for inset shelves around a resistant cap.
    rings = (
        [
            (-0.14, 1.11),
            (0, 0.96),
            (0.24, 0.702),
            (0.43, 0.558),
            (0.482, 0.565),
            (0.534, 0.523),
            (0.861, 0.449),
            (0.883, 0.511),
            (0.981, 0.49),
            (1, 0.29),
        ]
        if mesa
        else [
            (-0.167, 1.255),
            (0.013, 1),
            (0.134, 0.932),
            (0.322, 0.728),
            (0.442, 0.641),
            (0.583, 0.521),
            (0.684, 0.368),
            (0.856, 0.215),
            (0.911, 0.165),
            (0.976, 0.079),
        ]
    )
    if compact:
        rings = rings[::2] + [rings[-1]]
    turns = 11 if compact else R.randint(21, 31)
    bend = span(-0.29, 0.29)
    warp = span(-0.193, 0.193)
    shape = []
    phase = span(0.1, 4.0)
    for j in range(turns):
        u = 2 * pi * j / turns
        side = 0.14 * sin(3 * u + phase) + 0.106 * cos(5 * u) + span(-0.213, 0.214) + 0.12 * sin(9 * u + 0.65)
        shape.append((u + span(-0.052, 0.052), side, span(-1.0, 1.0)))
    prev = []
    for i, (y, w) in enumerate(rings):
        row = []
        for j, (a, p, lift) in enumerate(shape):
            r = w * (1 + p + span(-0.052, 0.052))
            phi = a + y * warp + span(-0.018, 0.018)
            h = y + lift * (0.013 if mesa else 0.06) + span(-0.012, 0.012)
            x = r * cos(phi) + bend * y
            z = r * sin(phi) * 0.84 + warp * y
            row.append(add((x, h, z)))
        if i:
            for j in range(turns):
                face([prev[j - 1], row[j - 1], row[j], prev[j]], SANDSTONE if mesa else CRAG, True)
        prev = row
    tip = add((bend, 1 if mesa else 1.076, warp))
    for j in range(turns):
        face([prev[j - 1], tip, prev[j]], SANDSTONE if mesa else CRAG, True)


def firtop(k):
    h = span(5.12, 7.621)
    pipe((0, 0, 0), (0, h * 0.975, 0), 0.127, WALNUT, 4, 0.046, False)
    slot = 68
    for j in range(7 if compact else 10):
        y = 0.126 + j * (0.127 if compact else 0.084)
        count = 3 if compact else 4
        for i in range(count):
            a = 2 * pi * i / count + j * 2.393 + span(-0.192, 0.192)
            dist = h * (1 - (0.122 if compact else 0.085) * j) * 0.264 * span(0.881, 1.165)
            bough((0, h * y, 0), a, dist, span(-0.274, 0.244), span(0.487, 1.536), 0.557, slot)
    for j in range(4):
        bough((0, h * 0.846, 0), j * 2.398, h * 0.188, span(0.682, 1.472), 0.311, 0.413, slot)


HAY = 59


def hay(k):
    r = span(0.621, 0.869)
    w = span(1.11, 1.473)
    with local(rx(pi * 0.5)):
        spindle(0, -w * 0.5, 0, r, w, HAY, 18)
        for d in [-1, 1]:
            ring(0, 0.348 * w * d, 0, r, 0.014, WALNUT, 20, 4)
            for j in range(2):
                spindle(0, d * (w * 0.5 + 0.006 + j * 0.008), 0, r * (0.81 - j * 0.473), 0.011, HAY, 16)
        for i in range(18):
            a = i * pi / 9
            p = add((r * cos(a), span(-0.351, 0.351) * w, r * sin(a)))
            b = add((r * 1.161 * cos(a + 0.08), span(-0.22, 0.21) * w, r * 1.16 * sin(a + 0.08)))
            c = add((r * cos(a + 0.02), span(-0.36, 0.36) * w, r * sin(a + 0.02)))
            face([p, b, c], HAY)


def tractor(k):
    accent = pick([RED, RED, TEAL, GREEN, AMBER, EMERALD, BLUE])
    body = span(0.875, 1.02)
    track = span(1.461, 1.823)
    l = span(2.736, 3.19)
    for s in [-1, 1]:
        r = span(0.65, 0.666)
        for back in (True, False):
            z = (-0.331 if back else 0.373) * l
            rad = r if back else 0.443
            width = 0.354 if back else 0.224
            x = s * track * 0.5
            with local(trans((x, rad, z)) @ rz(pi * 0.5)):
                ring(0, 0, 0, rad - width * 0.44, width * 0.44, RUBBER, 24, 8)
                spindle(0, -width * 0.455, 0, rad - width * 0.7, width * 0.91, STEEL, 18)
                spindle(0, -width * 0.476, 0, rad * 0.527, width * 0.952, accent, 16)
                spindle(0, -width * 0.515, 0, rad * 0.231, width * 1.03, STEEL, 12)
                for i in range(16):
                    a = i * pi / 8
                    with local(ry(a) @ trans((0, 0, rad - 0.008)) @ rz(0.371 if i % 2 else -0.376)):
                        box(0, 0, 0, 0.073, width * 0.948, 0.071, BLACK)
                if back:
                    for j in range(8):
                        spindle(
                            0.195 * cos(j * pi / 4),
                            -s * width * 0.546,
                            0.195 * sin(j * pi / 4),
                            0.019,
                            0.034,
                            CHROME,
                            5,
                        )
        box(s * 0.571, 1.096, -l * 0.31, 0.076, 0.797, 1.354, accent)
        box(s * 0.778, 1.497, -l * 0.312, 0.472, 0.091, 1.472, accent, 0.032)
        box(s * 0.851, 1.532, -l * 0.535, 0.136, 0.122, 0.146, STOP)
        pipe((s * 0.468, 0.543, -l * 0.176), (s * 0.531, 2.454, -l * 0.498), 0.037, BLACK)
        pipe((s * 0.465, 1.202, 0.056), (s * 0.531, 2.447, -l * 0.086), 0.037, BLACK)
        for j in range(3):
            box(s * (0.54 + j * 0.111), 0.746 - j * 0.182, -0.163, 0.25, 0.045, 0.347, STEEL)
    box(0, 0.638, 0.041, body, 0.374, l, INK, 0.061)
    box(0, 1.012, l * 0.248, body, 0.713, l * 0.631, accent, 0.084)
    box(0, 0.967, l * 0.563, 0.761, 0.557, 0.05, INK)
    for i in range(9):
        box(0, 0.756 + i * 0.051, l * 0.577, 0.69, 0.014, 0.038, STEEL)
    box(0, 0.487, l * 0.584, 1.042, 0.237, 0.21, STEEL, 0.032)
    for s in [-1, 1]:
        pipe((s * 0.311, 1.299, l * 0.538), (s * 0.311, 1.299, l * 0.592), 0.096, CHROME, 10)
        pipe((s * 0.311, 1.299, l * 0.589), (s * 0.311, 1.299, l * 0.596), 0.083, TUBE, 10)
        box(s * body * 0.5, 1.213, 0.766, 0.037, 0.097, 1.42, IVORY)
        for i in range(7):
            box(s * (body * 0.5 + 0.011), 0.979, l * 0.386 + i * 0.061, 0.031, 0.223, 0.031, BLACK)
    box(0, 2.471, -l * 0.294, 1.449, 0.166, l * 0.613, accent, 0.067)
    box(0, 2.538, -l * 0.291, 1.363, 0.104, l * 0.519, IVORY, 0.046)
    spindle(0.424, 2.562, -0.87, 0.081, 0.127, ORANGE, 10)
    box(0, 1.041, -0.929, 0.641, 0.173, 0.597, LEATHER, 0.056)
    box(0, 1.319, -1.152, 0.653, 0.718, 0.152, LEATHER, 0.056)
    pipe((0, 0.651, -0.083), (0, 1.282, -0.447), 0.03, STEEL)
    with local(trans((0, 1.292, -0.447)) @ rx(-0.496)):
        ring(0, 0, 0, 0.217, 0.021, RUBBER, 16, 5)
        box(0, 0, 0, 0.416, 0.027, 0.064, BLACK)
    spindle(0.242, 1.357, 0.679, 0.053, 1.188, INK)
    spindle(0.242, 1.611, 0.679, 0.083, 0.693, BLACK)
    pipe((0.242, 2.54, 0.679), (0.242, 2.649, 0.821), 0.054, STEEL)
    spindle(-0.295, 1.312, 0.947, 0.064, 0.49, INK)
    spindle(-0.295, 1.761, 0.947, 0.108, 0.075, RUBBER)


def duck(k):
    # Vinyl bath toy with an offset, rolled bill, two moulded wings
    # and a raised tail. The seam under the belly marks the waterline.
    body = TINT
    edge = pick([RED, ORANGE, ORANGE, AMBER])
    w = span(0.267, 0.332)
    r = span(0.189, 0.224)
    y = span(0.47, 0.504)
    oval(0, 0.205, -0.062, w, 0.216, 0.398, body, 24, 12, 0.876)
    oval(0, 0.248, -0.325, w * 0.753, 0.157, 0.201, body, 16, 8)
    with local(trans((0, 0.296, -0.432)) @ rx(span(0.53, 0.74))):
        oval(0, 0, 0, 0.124, 0.082, 0.182, body, 12, 7)
    with local(trans((0, y, 0.209)) @ ry(span(-0.205, 0.205)) @ rz(span(-0.054, 0.054))):
        oval(0, 0, 0, r, r, r, body, 22, 12)
        oval(0, -0.045, r, 0.131, 0.04, 0.112, edge, 14, 8, 0.83)
        oval(0, -0.082, r, 0.107, 0.027, 0.113, edge, 14, 6, 0.85)
        for s in [-1, 1]:
            with local(ry(s * 0.869)):
                oval(0, 0.037, r * 0.95, 0.027, 0.037, 0.016, BLACK, 10, 6)
                if not compact:
                    oval(0.009, 0.048, r * 0.95 + 0.013, 0.009, 0.009, 0.005, WHITE, 7, 4)
        if k % 3 == 0:
            oval(0, r * 0.963, -0.018, 0.071, 0.042, 0.085, body, 10, 6)
    for s in [-1, 1]:
        with local(trans((s * w * 0.882, 0.227, -0.069)) @ rx(0.22)):
            oval(0, 0, 0, w * 0.256, 0.109, 0.218, body, 14, 7)
            if not compact:
                for i in range(3):
                    oval(0.05 * s, 0.03 - i * 0.032, -0.039 + i * 0.023, 0.024, 0.031, 0.134, body, 9, 5)


def lifering(k):
    # Buoyant cork ring, white canvas straps and a scalloped grab line.
    rad, tube = span(0.314, 0.357), span(0.081, 0.103)
    paint = pick([ORANGE, RED, AMBER])
    count = 4 + (k % 13 == 6)
    n = 6 if compact else 12
    sides = 6 if compact else 12
    prev = []
    for i in range(count * n + 1):
        a = i * 2 * pi / (count * n)
        wrap = (i % n) <= n // 3
        band = tube + (0.003 if wrap else 0)
        row = []
        for j in range(sides):
            u = j * 2 * pi / sides
            r = rad + band * cos(u)
            row.append(add((cos(a) * r, tube + band * sin(u), sin(a) * r)))
        if prev:
            for j in range(sides):
                face(
                    [prev[j - 1], prev[j], row[j], row[j - 1]], IVORY if 0 < i % n <= n // 3 else paint, True
                )
        prev = row
    for j in range(count):
        line = []
        for i in range(n + 1):
            a = (j + 0.162 + i / n) * 2 * pi / count
            r = rad + tube * 0.913 + 0.083 * sin(i * pi / n)
            line.append((cos(a) * r, tube + 0.019 * cos(a * 2), sin(a) * r))
        cable(line, 0.009, IVORY, 5)


def lounger(k):
    # Woven webbing and an adjustable ratchet foot.
    w, n = span(0.29, 0.37), 9 + k % 5
    tape, rails = pick([SKY, TEAL, GREEN, RED, BLUE]), pick([CHROME, WHITE, IVORY])
    incline = span(0.37, 1.182)
    for s in [-1, 1]:
        x = s * w
        for z in [0.758, -0.414]:
            pipe((x, 0.327, z - 0.091), (x, 0.021, z), 0.019, rails)
            pipe((x, 0.02, z), (x, 0.327, z + 0.164), 0.019, rails)
            pipe((x - 0.034, 0.024, z), (x + 0.034, 0.024, z), 0.028, BLACK, 10)
        pipe((x, 0.337, -0.486), (x, 0.337, 1.073), 0.023, rails)
        pipe((x, 0.322, 0.38), (x, 0.528, 0.38), 0.018, rails)
        pipe((x, 0.528, 0.38), (x, 0.528, -0.519), 0.018, rails)
    for z in [-0.464, 1.057]:
        pipe((-w, 0.332, z), (w, 0.332, z), 0.021, rails)
    for i in range(n):
        box(
            0,
            0.336,
            -0.464 + (i + 0.5) * 1.534 / n,
            w * 2,
            0.027,
            1.382 / n,
            IVORY if i % 3 == 0 else tape,
            0.005,
        )
    with local(trans((0, 0.344, -0.482)) @ rx(incline)):
        for s in [-1, 1]:
            pipe((w * s, 0, 0), (w * s, 0, -0.793), 0.023, rails)
        pipe((-w, 0, -0.794), (w, 0, -0.794), 0.021, rails)
        for i in range(7):
            box(0, 0, -0.063 - i * 0.109, 2 * w, 0.023, 0.099, IVORY if i % 3 == 0 else tape, 0.004)
        if k % 2:
            oval(0, 0.053, -0.641, w * 0.74, 0.078, 0.105, LINEN, 14, 6, 0.591)


def projector(k):
    # Two stamped steel spools, supply arm, focus tube, cooling vents.
    side = pick([TEAL, GREY, OLIVE, IVORY, RED])
    size = span(0.153, 0.199)
    box(0, 0.043, 0, 0.659, 0.081, 0.356, INK, 0.014)
    box(0, 0.231, -0.038, 0.586, 0.332, 0.248, side, 0.016)
    box(-0.142, 0.262, 0.094, 0.262, 0.191, 0.029, BLACK, 0.009)
    for i in range(6):
        box(-0.141, 0.185 + i * 0.031, 0.115, 0.235, 0.014, 0.024, STEEL, 0.003)
    for s in [-1, 1]:
        a = span(0.41, 0.71)
        x, y = 0.129 * s + s * 0.387 * sin(a), 0.299 + 0.387 * cos(a)
        pipe((s * 0.129, 0.299, 0), (x, y, 0), 0.036, side)
        pipe((x, y, -0.033), (x, y, 0.139), 0.029, INK)
        pipe((x, y, 0.019), (x, y, 0.085), size * span(0.608, 0.965), RUBBER, 26)
        with local(trans((x, y, 0.084)) @ rx(pi * 0.5)):
            ring(0, 0, 0, size, 0.011, STEEL, 26)
            spindle(0, -0.011, 0, 0.041, 0.026, CHROME)
            for i in range(3 + k % 4):
                t = 2 * pi * i / (3 + k % 4)
                pipe((0, 0, 0), (cos(t) * size, 0, sin(t) * size), 0.012, STEEL, 7)
        pipe((x, y - size, 0.073), (0.137 * s, 0.169, 0.144), 0.006, BLACK)
    pipe((0.223, 0.291, 0.077), (0.435, 0.291, 0.077), 0.076, BLACK, 16)
    for x in [0.313, 0.388, 0.425]:
        pipe((x, 0.291, 0.077), (x + 0.016, 0.291, 0.077), 0.089, CHROME, 18)
    pipe((0.438, 0.291, 0.077), (0.449, 0.291, 0.077), 0.064, TUBE, 18)
    for x in [-0.102, 0.004, 0.12]:
        pipe((x, 0.149, 0.053), (x, 0.149, 0.161), 0.025, STEEL)
    box(0.228, 0.163, 0.105, 0.035, 0.035, 0.035, LED)


def pony(k):
    # A carved carousel jumper in profile. Both front feet tuck up,
    # rear hocks extend, with the bit and reins returning to the saddle.
    body = pick([IVORY, TAN, WALNUT, WOOD, BLACK, WHITE, OAK])
    mane = pick([LEATHER, INK, IVORY, WALNUT])
    saddle = pick([RED, EMERALD, NAVY, BLUE])
    stride = span(0.192, 0.369)
    neck = span(0.14, 0.39)
    oval(0, 0.591, 0, 0.474, 0.195, 0.164, body, 18, 8)
    oval(-0.281, 0.565, 0, 0.204, 0.212, 0.176, body, 14, 8)
    oval(0.279, 0.569, 0, 0.182, 0.197, 0.167, body, 16, 7)
    with local(trans((0.279, 0.631, 0)) @ rz(-neck)):
        pipe((0, 0, 0), (0.044, 0.394, 0), 0.173, body, 16, 0.092)
        oval(0.057, 0.383, 0, 0.139, 0.126, 0.118, body, 14, 8)
        pipe((0.081, 0.392, 0), (0.281, 0.288, 0), 0.113, body, 14, 0.076)
        oval(0.282, 0.287, 0, 0.086, 0.071, 0.082, body, 12, 6)
        with local(trans((0.243, 0.299, 0)) @ rz(1.073)):
            ring(0, 0, 0, 0.091, 0.014, saddle, 16)
        for j in range(4):
            oval(-0.126 + j * 0.027, 0.067 + j * 0.108, 0, 0.076, 0.096, 0.107, mane, 12, 5)
        for s in [-1, 1]:
            pipe((0.023, 0.433, 0.055 * s), (-0.003, 0.571, 0.078 * s), 0.047, body, 9, 0.008)
            oval(0.109, 0.403, 0.103 * s, 0.022, 0.024, 0.017, BLACK, 9, 5)
            oval(0.318, 0.306, 0.057 * s, 0.012, 0.011, 0.008, INK, 8, 4)
            cable(
                [(0.24, 0.295, 0.094 * s), (0.092, 0.076, 0.163 * s), (-0.326, 0.018, 0.208 * s)],
                0.012,
                saddle,
            )
    oval(-0.05, 0.747, 0, 0.203, 0.082, 0.197, saddle, 14, 7, 0.754)
    for s in [-1, 1]:
        oval(-0.051, 0.645, 0.154 * s, 0.172, 0.114, 0.047, saddle, 12, 6, 0.7)
        oval(-0.063, 0.654, 0.195 * s, 0.039, 0.057, 0.011, BRASS)
        for end in [-1, 1]:
            knee = (end * (0.31 + stride * 0.51), 0.298 + 0.055 * s, 0.132 * s)
            toe = (
                end * (0.482 + 0.061 * s) - stride * (0.47 if end > 0 else 0.25),
                0.073 + s * 0.041,
                0.133 * s,
            )
            pipe((end * 0.269, 0.524, 0.114 * s), knee, 0.082, body, 10, 0.054)
            oval(*knee, 0.061, 0.069, 0.059, body, 9, 5)
            pipe(knee, toe, 0.049, body, 10, 0.033)
            oval(*toe, 0.068, 0.051, 0.051, BLACK, 10, 5, 0.788)
    for j in range(3):
        cable(
            [
                (-0.402, 0.649, 0),
                (-0.613, 0.641, 0.035 * j),
                (-0.699, 0.484, 0.043 * j),
                (-0.831, 0.436 + j * 0.071, 0.035 * j),
            ],
            0.043,
            mane,
        )


def booth(k):
    # Automatic photo booth with a slatted curtain and strip chute.
    w = span(1.29, 1.481)
    y = span(2.022, 2.193)
    m = pick([IVORY, TEAL, RED, BLUE, AMBER])
    cloth = pick([RED, BLUE, LEATHER, EMERALD])
    box(0, 0.083, 0, w, 0.166, 0.946, INK, 0.018)
    box(0, y * 0.5, -0.447, w, y, 0.069, m, 0.018)
    box(w / 2 - 0.039, y * 0.5, 0, 0.078, y, 0.914, m, 0.013)
    box(-w / 2 + 0.21, y * 0.5, 0, 0.42, y, 0.957, m, 0.021)
    box(0, y - 0.043, 0, w, 0.183, 1.008, INK, 0.014)
    box(0, y - 0.043, 0.51, w - 0.072, 0.119, 0.026, TUBE, 0.009)
    box(-w / 2 + 0.21, 1.422, 0.486, 0.315, 0.581, 0.031, IVORY)
    for i in range(3):
        box(-w / 2 + 0.21, 1.254 + i * 0.168, 0.508, 0.246, 0.139, 0.021, SKY if i == 1 else GREY)
    box(-w / 2 + 0.21, 0.886, 0.491, 0.316, 0.106, 0.12, INK, 0.012)
    box(-w / 2 + 0.21, 0.868, 0.565, 0.142, 0.026, 0.044, WHITE)
    pipe((-w / 2 + 0.39, y - 0.195, 0.358), (w / 2 - 0.066, y - 0.195, 0.358), 0.016, CHROME)
    n = 7 + k % 5
    for i in range(n):
        x = 0.414 - w / 2 + (i + 0.5) * (w - 0.51) / n
        oval(
            x,
            0.515 + (y - 0.732) * 0.5,
            0.361 + (i % 2) * 0.035,
            (w - 0.47) / n * 0.673,
            (y - 0.732) * 0.5,
            0.044,
            cloth,
            10,
            6,
            0.324,
        )
    spindle(0.141, 0.153, 0, 0.041, 0.484, CHROME)
    spindle(0.141, 0.617, 0, 0.206, 0.074, INK, 18)
    box(-w * 0.5 + 0.291, 1.067, 0.489, 0.029, 0.074, 0.039, LED)


def dish(k):
    # Open parabolic reflector with concentric ribs, LNB and tripod.
    r, depth = span(0.633, 0.87), span(0.211, 0.372)
    m = pick([IVORY, GREY, WHITE, STEEL, SKY])
    n = 14 if compact else 28
    with local(trans((0, r + 0.209, 0)) @ rx(-span(0.19, 0.78))):
        with local(rx(pi * 0.5)):
            rows = []
            for j in range(6):
                u = 0.054 + 0.946 * j / 5
                row = []
                for i in range(n):
                    a = i * 2 * pi / n
                    row.append(add((cos(a) * r * u, depth * u * u, sin(a) * r * u)))
                if j:
                    for i in range(n):
                        face([row[i - 1], rows[-1][i - 1], rows[-1][i], row[i]], m, True)
                        face([row[i], rows[-1][i], rows[-1][i - 1], row[i - 1]], STEEL, True)
                rows.append(row)
            ring(0, depth, 0, r, 0.021, CHROME, 32)
            spindle(0, -0.073, 0, 0.102, 0.206, STEEL)
            spindle(0, r * 0.741, 0, 0.076, 0.107, BLACK)
            spindle(0, r * 0.797, 0, 0.067, 0.062, IVORY)
            for i in range(3):
                a = i * 2 * pi / 3
                pipe((r * sin(a), depth, r * cos(a)), (0, r * 0.827, 0), 0.014, STEEL, 7)
            for i in range(8):
                a = i * pi / 4
                cable(
                    [
                        (sin(a) * r * t, depth * t * t - 0.022, cos(a) * r * t)
                        for t in [0, 0.25, 0.5, 0.75, 1]
                    ],
                    0.02,
                    GREY,
                )
    for i in range(3):
        a = i * 2 * pi / 3
        pipe((0.48 * sin(a), 0, 0.48 * cos(a) - 0.102), (0, r * 0.721, -0.118), 0.029, STEEL)
    spindle(0, r * 0.629, -0.118, 0.051, r * 0.371 + 0.286, STEEL)


def swing(k):
    # Empty playground seat. The top eyes share a pivot at ground + 1.94.
    width, m = span(0.467, 0.625), pick([RUBBER, WOOD, RED, BLUE])
    box(0, 0.033, 0, width, 0.066, 0.251, m, 0.021)
    for s in [-1, 1]:
        x = (width / 2 - 0.041) * s
        cable([(x, 0.044, -0.096), (x, 0.33, 0), (x, 0.044, 0.096)], 0.011, CHROME)
        if compact:
            pipe((x, 0.312, 0), (x, 1.94, 0), 0.011, STEEL)
        else:
            for i in range(21):
                with local(
                    trans((x, 0.335 + 0.078 * i, 0))
                    @ ry(pi * 0.5 * (i % 2))
                    @ rx(pi * 0.5)
                    @ scale(0.426, 1, 1)
                ):
                    ring(0, 0, 0, 0.046, 0.006, STEEL, 10, 4)
        pipe((x - 0.046, 1.94, 0), (x + 0.046, 1.94, 0), 0.026, BRASS, 12)
        if k % 3 == 1:
            spindle(x, 0.328, 0, 0.021, 0.393, AMBER)


def gas(k):
    # Two-hose roadside petrol pump, mechanical number register and cap.
    w, h = span(0.634, 0.761), span(1.643, 1.793)
    m = pick([RED, BLUE, TEAL, AMBER, IVORY, OLIVE])
    box(0, 0.082, 0, w + 0.122, 0.164, 0.571, INK, 0.022)
    box(0, h * 0.5, 0, w, h, 0.523, m, 0.046)
    box(0, h - 0.341, 0, w + 0.018, 0.57, 0.551, IVORY, 0.023)
    box(0, h - 0.32, 0.28, w - 0.086, 0.383, 0.027, INK, 0.008)
    for j in range(5):
        box((j - 2) * 0.085, h - 0.274, 0.302, 0.068, 0.134, 0.019, LABEL)
        box((j - 2) * 0.085, h - 0.274, 0.314, 0.038, 0.009, 0.006, GREY)
    for s in [-1, 1]:
        x = s * (w * 0.5 + 0.044)
        cable(
            [
                (x - s * 0.092, h - 0.194, 0),
                (x + s * 0.074, h - 0.102, 0),
                (x + s * 0.168, h - 0.237, 0),
                (x + s * 0.159, 0.356, 0.016),
                (x + s * 0.116, 0.236, 0.111),
                (x, 0.323, 0.149),
                (x, 0.899, 0.15),
            ],
            0.019,
            BLACK,
        )
        pipe((x, 0.876, 0.15), (x, 1.134, 0.107), 0.046, INK)
        pipe((x, 1.119, 0.107), (x - 0.089 * s, 1.252, 0), 0.027, STEEL)
    spindle(0, h - 0.051, 0, 0.124, 0.143, CHROME, 14)
    oval(0, h + 0.246, 0, 0.199, 0.199, 0.085, TUBE, 20, 9, 0.939)
    with local(trans((0, h + 0.246, 0)) @ rx(pi * 0.5)):
        ring(0, 0, 0, 0.197, 0.017, m, 24)
    box(0, h + 0.246, 0.088, 0.291, 0.059, 0.014, m)


kinds = {
    "pony": pony,
    "booth": booth,
    "dish": dish,
    "swing": swing,
    "gas": gas,
    "duck": duck,
    "lifering": lifering,
    "lounger": lounger,
    "projector": projector,
    "drift": drift,
    "tractor": tractor,
    "hay": hay,
    "peak": peak,
    "mesa": lambda k: peak(k, True),
    "firline": firtop,
    "rock": rock,
    "pine": conifer,
    "spruce": lambda k: conifer(k, True),
    "tuft": tuft,
    "maize": maize,
    "case": suitcase,
    "cycle": cycle,
    "skiff": skiff,
    "pram": pram,
    "chair": chair,
    "officechair": officechair,
    "sofa": seat,
    "bed": lambda k: seat(k, True),
    "bench": bench,
    "table": table,
    "desk": lambda k: table(k, True),
    "shelf": shelf,
    "bookcase": lambda k: shelf(k, True),
    "carton": carton,
    "stool": stool,
    "crt": crt,
    "vcr": vcr,
    "register": register,
    "phone": phone,
    "mug": mug,
    "clock": clock,
    "lamp": lamp,
    "plant": plant,
    "bin": binprop,
    "vendor": vendor,
    "fan": fan,
    "rack": rack,
    "barrel": barrel,
    "boiler": lambda k: barrel(k, True),
    "pallet": pallet,
    "cone": cone,
    "dolly": dolly,
    "cart": cart,
    "gurney": lambda k: cart(k, True),
    "washer": washer,
    "piano": piano,
    "arcade": arcade,
    "tree": tree,
    "car": car,
    "hydrant": hydrant,
}
for kind in ["file", "locker", "cabinet", "tvstand"]:
    kinds[kind] = lambda k, kind=kind: cabinet(k, kind)


def octnormal(n):
    x, z, y = n[0], -n[1], n[2]
    length = abs(x) + abs(y) + abs(z) or 1
    x /= length
    y /= length
    if z < 0:
        x, y = (1 - abs(y)) * (1 if x > 0 else -1), (1 - abs(x)) * (1 if y > 0 else -1)
    return round(127 * x), round(127 * y)


def pack(kind, k):
    global verts, faces, materials, smoothing, T
    R.seed("dead-air-" + kind + "-" + str(k))
    verts = []
    faces = []
    materials = []
    smoothing = []
    T = scale(span(0.964, 1.036), 1, span(0.968, 1.032))
    kinds[kind](k)
    mesh = bpy.data.meshes.new(f"{kind}-{k:02}")
    mesh.from_pydata(verts, [], faces)
    mesh.polygons.foreach_set("use_smooth", smoothing)
    mesh.validate()
    mesh.update()
    mesh.calc_loop_triangles()
    corners = mesh.corner_normals
    coords = [tuple(round(v * 2048) for v in (a.co[0], a.co[2], -a.co[1])) for a in mesh.vertices]
    norms = [octnormal(c.vector) for c in corners]
    vertices = {}
    triangles = []
    for tri in mesh.loop_triangles:
        if tri.area < 0.00000005:
            continue
        surface = materials[tri.polygon_index]
        for vi, li in zip(tri.vertices, tri.loops):
            slot = surface[vi] if isinstance(surface, dict) else surface
            key = (*coords[vi], *norms[li], slot)
            if key not in vertices:
                vertices[key] = len(vertices)
            triangles.append(vertices[key])
    if not compact and os.environ.get("BLEND_SAMPLE") == "1" and k == 0:
        ob = bpy.data.objects.new(kind, mesh)
        bpy.context.collection.objects.link(ob)
        pos = list(kinds.keys()).index(kind)
        ob.location = (pos % 8 * 3.5, pos // 8 * 5, 0)
    else:
        bpy.data.meshes.remove(mesh)
    data = bytearray(struct.pack("<HH", len(vertices), len(triangles)))
    for vals in vertices:
        data += struct.pack("<hhhbbB", *vals)
    data += struct.pack("<%dH" % len(triangles), *triangles)
    return data, len(triangles) // 3


# Compact packets are alternative representations of the same 64 objects.
# They are never added to the unique-asset count.
compact_kinds = json.loads((root / "src/engine/compact-kinds.json").read_text())
only = "--compact" in args
if only:
    args.remove("--compact")
for compact in [True] if only else [False, True]:
    dest = root / "public" / "geometry"
    if compact:
        dest = dest / "compact"
    dest.mkdir(exist_ok=True)
    report = {}
    if (dest / "library.json").exists():
        report = json.loads((dest / "library.json").read_text())
    # Small props travel in one pack. Large or rare props are paged, so a
    # single tractor on the farm doesn't cost a download of 64 tractors.
    pages = json.loads((root / "src/engine/mesh-pages.json").read_text())
    for kind in args or kinds.keys():
        if compact and kind not in compact_kinds:
            continue
        size = pages.get(kind, 64)
        assert size > 0 and 64 % size == 0
        data = []
        records = []
        for k in range(64):
            b, nt = pack(kind, k)
            records.append((hashlib.sha256(b).hexdigest(), nt))
            data.append(b)
        if not compact:
            assert len(set(a for a, n in records)) == 64, kind
        total = 0
        current = set()
        for i in range(0, 64, size):
            name = kind if size == 64 else f"{kind}.{i // size}"
            path = dest / (name + ".mesh.gz")
            batch = b"DA01" + b"".join(data[i : i + size])
            path.write_bytes(gzip.compress(batch, compresslevel=8, mtime=0))
            total += path.stat().st_size
            current.add(path)
        for old in dest.glob(kind + ".*.gz"):
            if old not in current:
                old.unlink()
        report[kind] = {"count": 64, "triangles": sum(n for h, n in records), "bytes": total}
        print(kind, report[kind], flush=True)
    if not compact and os.environ.get("BLEND_SAMPLE") == "1":
        bpy.ops.wm.save_as_mainfile(filepath=str(root / ".work/props.blend"))
    (dest / "library.json").write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
