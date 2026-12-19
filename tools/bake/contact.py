"""Bake local visibility on the exact skinned triangles rendered by Three.js."""
from math import cos, sin, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from struct import iter_unpack, unpack
import sys

COUNT = 192
GOLDEN_ANGLE = 2.399963229728653
# Disk samples lifted onto the cosine-weighted hemisphere.
hemisphere = []
for i in range(COUNT):
    t = (0.5+i)/COUNT
    a = i*GOLDEN_ANGLE
    hemisphere.append((sqrt(t)*cos(a), sqrt(t)*sin(a), sqrt(1-t)))


def visibility(vertices, normals, triangles):
    tree = BVHTree.FromPolygons(vertices, triangles, all_triangles=True)
    # A sleeve should shade its own cuff even when the room changes.
    # Long-range occlusion and light direction come from the live game.
    radius = 0.312
    out = bytearray()
    for point, normal in zip(vertices, normals):
        axis = normal.orthogonal().normalized()
        up = normal.cross(axis)
        origin = point + normal*0.00076
        blocked = 0.0
        for x, y, z in hemisphere:
            ray = axis*x + up*y + normal*z
            distance = tree.ray_cast(origin, ray, radius)[3]
            if distance is not None:
                blocked += (1-distance/radius)**2
        out.append(round(255*(1-blocked/COUNT)))
    return out


src, dst = sys.argv[-2:]
with open(src, 'rb') as incoming, open(dst, 'wb') as outgoing:
    while header := incoming.read(12):
        count, faces, frames = unpack('<3I', header)
        triangles = list(iter_unpack('<3I', incoming.read(faces*12)))
        for pose in range(frames):
            points = list(iter_unpack('<6f', incoming.read(count*24)))
            positions = [Vector(p[:3]) for p in points]
            normals = [Vector(p[3:]) for p in points]
            samples = visibility(positions, normals, triangles)
            print(count, pose, round(sum(samples)/count, 1), flush=True)
            outgoing.write(samples)
