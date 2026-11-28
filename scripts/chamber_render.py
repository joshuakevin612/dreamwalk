"""Build and render the Dreamwalk ritual chamber in Blender (Cycles).

The camera matches src/components/chamber/geometry.ts: eye 1 unit above the floor, looking
straight down the room (horizon through the image centre row offset below), focal length
F px. App world (X right, Y up, Z depth) maps to Blender (x=X, y=Z, z=Y).
Every light source is rendered to its own plate so the app can add them back together and
animate each one (moon clouds, candle flicker, circle energy, rune breathing):

  base   very dim ambient + the altar and shelf candles
  moon   moonlight through the back-wall lancet window, and the night sky in it
  ring   the floor candle ring around the sorcerer
  green  the spell circle's green light
  runes  the carved wall/floor runes glowing green
  tapestry  the hanging cloth alone, as an alpha cut-out (the app makes it stir)

Run (from the repo root):
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P scripts/chamber_render.py -- [--test] [--only base,moon]
Output: scripts/chamber_assets/render/<pass>.png  (then run scripts/chamber_plates.py)
Keep the numbers in sync with src/components/chamber/plate.ts.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TEST = "--test" in ARGS
ONLY = None
if "--only" in ARGS:
    ONLY = ARGS[ARGS.index("--only") + 1].split(",")

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "chamber_assets")
OUT = os.path.join(ASSETS, "render")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- camera / plate (plate.ts)
F = 1600                      # focal length in plate px
X_MIN, X_MAX = -0.95, 0.95    # normalised image-plane extent (x / f)
Y_MIN, Y_MAX = -0.50, 0.58    # (y - hy) / f, positive is down
W = round((X_MAX - X_MIN) * F)
H = round((Y_MAX - Y_MIN) * F)
SCALE = 0.25 if TEST else 1.0

# ---------------------------------------------------------------- room layout (world units)
ZC = 3.6          # sorcerer / ring centre depth (geometry.ts zc)
RING_R = 0.82     # typical geometry.ts ringR
HALF = 4.6        # inner half-width of the room
BACK = 13.0       # back wall inner face
CEIL = 6.4
WIN_X, WIN_W, WIN_SILL, WIN_SPRING, WIN_APEX = -2.35, 0.95, 2.55, 4.05, 4.85
MOON_POOL = Vector((-0.75, 5.0, 0.0))
ALTAR = Vector((-2.05, 6.1, 0.0))
SHELF_X0, SHELF_X1 = 2.95, 4.5

rng = random.Random(4242)

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection


def link(obj, grp=None):
    if obj.name not in coll.objects:
        coll.objects.link(obj)
    if grp:
        obj["grp"] = grp
    return obj


def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    return link(ob)


def box(name, x0, x1, y0, y1, z0, z1, mat=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = x0 if v.co.x < 0 else x1
        v.co.y = y0 if v.co.y < 0 else y1
        v.co.z = z0 if v.co.z < 0 else z1
    ob = mesh_obj(name, bm)
    if mat:
        ob.data.materials.append(mat)
    return ob


def cyl(name, x, y, z0, z1, r, mat=None, seg=24, r_top=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r_top is None else r_top, depth=z1 - z0)
    for v in bm.verts:
        v.co += Vector((x, y, (z0 + z1) / 2))
    ob = mesh_obj(name, bm)
    if mat:
        ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def sphere(name, loc, scale, mat=None, seg=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(loc)
    ob = mesh_obj(name, bm)
    if mat:
        ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def lancet(u0, width, sill, spring, apex, n=10):
    """Outline (u, z) of a pointed gothic opening."""
    half = width / 2
    pts = [(u0 - half, sill), (u0 + half, sill), (u0 + half, spring)]
    # two arcs meeting at the apex: approximated by quadratic curves
    for i in range(1, n + 1):
        t = i / n
        a = (u0 + half, spring)
        c = (u0 + half, spring + (apex - spring) * 0.75)
        b = (u0, apex)
        pts.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
                    (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]))
    for i in range(1, n + 1):
        t = i / n
        a = (u0, apex)
        c = (u0 - half, spring + (apex - spring) * 0.75)
        b = (u0 - half, spring)
        pts.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
                    (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]))
    return pts


def prism(name, outline, axis, d0, d1):
    """Extrude an outline (u, z) along axis 'x' (u = y) or 'y' (u = x) from d0 to d1."""
    bm = bmesh.new()
    vs0, vs1 = [], []
    for u, z in outline:
        if axis == "x":
            vs0.append(bm.verts.new((d0, u, z)))
            vs1.append(bm.verts.new((d1, u, z)))
        else:
            vs0.append(bm.verts.new((u, d0, z)))
            vs1.append(bm.verts.new((u, d1, z)))
    bm.faces.new(vs0)
    bm.faces.new(list(reversed(vs1)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([vs0[i], vs0[j], vs1[j], vs1[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm)


def splayed(name, inner, outer, d0, d1, axis="x"):
    """A window cutter whose outline narrows from `inner` (at x=d0) to `outer` (at x=d1)."""
    bm = bmesh.new()
    mk = (lambda d, u, z: (d, u, z)) if axis == "x" else (lambda d, u, z: (u, d, z))
    a = [bm.verts.new(mk(d0, u, z)) for u, z in inner]
    b = [bm.verts.new(mk(d1, u, z)) for u, z in outer]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([a[i], a[j], b[j], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm)


def cut(target, cutter):
    m = target.modifiers.new("cut", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    cutter.hide_render = True
    cutter.hide_viewport = True


# ---------------------------------------------------------------- materials
def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    return m, nt, bsdf


def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        if k.startswith("in_"):
            n.inputs[k[3:].replace("_", " ")].default_value = v
        else:
            setattr(n, k, v)
    return n


def mix_rgb(nt, fac, a, b, blend="MIX"):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    m.blend_type = blend
    for sock, val in ((0, fac), (6, a), (7, b)):
        if isinstance(val, (int, float)):
            m.inputs[sock].default_value = val
        elif isinstance(val, tuple):
            m.inputs[sock].default_value = val
        else:
            nt.links.new(val, m.inputs[sock])
    return m.outputs[2]


def math_node(nt, op, a, b=None, clamp=False):
    m = nt.nodes.new("ShaderNodeMath")
    m.operation = op
    m.use_clamp = clamp
    for sock, val in ((0, a), (1, b)):
        if val is None:
            continue
        if isinstance(val, (int, float)):
            m.inputs[sock].default_value = val
        else:
            nt.links.new(val, m.inputs[sock])
    return m.outputs[0]


def ramp(nt, src, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    els = r.color_ramp.elements
    while len(els) > 2:
        els.remove(els[-1])
    for i, (pos, col) in enumerate(stops):
        e = els[i] if i < 2 else els.new(pos)
        e.position = pos
        e.color = col
    nt.links.new(src, r.inputs[0])
    return r.outputs[0]


def plane_coords(nt, plane):
    """2D coords on a wall: 'xz' back wall, 'yz' side walls, 'xy' floor."""
    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    comb = node(nt, "ShaderNodeCombineXYZ")
    a, b = {"xz": ("X", "Z"), "yz": ("Y", "Z"), "xy": ("X", "Y")}[plane]
    nt.links.new(sep.outputs[a], comb.inputs["X"])
    nt.links.new(sep.outputs[b], comb.inputs["Y"])
    return comb.outputs[0], sep


def stone_wall_mat(name, plane):
    """Uneven ashlar blocks, mortar, damp streaks and moss in the cracks."""
    m, nt, bsdf = new_mat(name)
    co, sep = plane_coords(nt, plane)
    warp = node(nt, "ShaderNodeTexNoise", in_Scale=3.2, in_Detail=6.0)
    nt.links.new(co, warp.inputs["Vector"])
    wco = node(nt, "ShaderNodeMix")
    wco.data_type = "VECTOR"
    wco.inputs[0].default_value = 0.06
    nt.links.new(co, wco.inputs[4])
    nt.links.new(warp.outputs["Color"], wco.inputs[5])
    brick = node(nt, "ShaderNodeTexBrick", offset=0.5, offset_frequency=2, squash=1.0, squash_frequency=2)
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.022
    brick.inputs["Mortar Smooth"].default_value = 0.35
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Brick Width"].default_value = 0.78
    brick.inputs["Row Height"].default_value = 0.36
    brick.inputs["Color1"].default_value = (0.24, 0.225, 0.21, 1)
    brick.inputs["Color2"].default_value = (0.07, 0.066, 0.062, 1)
    brick.inputs["Mortar"].default_value = (0.03, 0.03, 0.028, 1)
    nt.links.new(wco.outputs[1], brick.inputs["Vector"])
    # fine grain and pitting
    grain = node(nt, "ShaderNodeTexNoise", in_Scale=14.0, in_Detail=10.0, in_Roughness=0.62)
    nt.links.new(co, grain.inputs["Vector"])
    pits = node(nt, "ShaderNodeTexVoronoi", in_Scale=22.0)
    nt.links.new(co, pits.inputs["Vector"])
    mott = node(nt, "ShaderNodeTexNoise", in_Scale=0.9, in_Detail=4.0)
    nt.links.new(co, mott.inputs["Vector"])
    col = mix_rgb(nt, 0.55, brick.outputs["Color"], grain.outputs["Fac"], "MULTIPLY")
    col = mix_rgb(nt, 0.6, col, ramp(nt, mott.outputs["Fac"], [(0.3, (0.35, 0.35, 0.35, 1)), (0.7, (1, 1, 1, 1))]), "MULTIPLY")
    # chipped, eroded block edges: noise eats into the mortar boundary
    erode = ramp(nt, math_node(nt, "ADD", brick.outputs["Fac"], math_node(nt, "MULTIPLY", pits.outputs["Distance"], 0.6)),
                 [(0.35, (0, 0, 0, 1)), (0.75, (1, 1, 1, 1))])
    col = mix_rgb(nt, erode, col, (0.025, 0.024, 0.022, 1))
    col = mix_rgb(nt, 0.35, col, (0.30, 0.29, 0.27, 1), "OVERLAY")
    # damp streaks running down from the courses
    streak_co = node(nt, "ShaderNodeMapping")
    streak_co.inputs["Scale"].default_value = (7.0, 0.35, 1.0)
    nt.links.new(co, streak_co.inputs["Vector"])
    streak = node(nt, "ShaderNodeTexNoise", in_Scale=1.0, in_Detail=6.0)
    nt.links.new(streak_co.outputs[0], streak.inputs["Vector"])
    damp = ramp(nt, streak.outputs["Fac"], [(0.5, (0, 0, 0, 1)), (0.72, (1, 1, 1, 1))])
    col = mix_rgb(nt, damp, col, (0.035, 0.036, 0.034, 1), "MULTIPLY")
    # moss in mortar lines, mostly low on the wall
    low = math_node(nt, "SUBTRACT", 1.0, math_node(nt, "MULTIPLY", sep.outputs["Z"], 0.35), clamp=True)
    mossn = node(nt, "ShaderNodeTexNoise", in_Scale=3.5, in_Detail=6.0)
    nt.links.new(co, mossn.inputs["Vector"])
    mossmask = math_node(nt, "MULTIPLY", math_node(nt, "MULTIPLY", brick.outputs["Fac"], low),
                         ramp(nt, mossn.outputs["Fac"], [(0.45, (0, 0, 0, 1)), (0.62, (1, 1, 1, 1))]))
    col = mix_rgb(nt, mossmask, col, (0.045, 0.06, 0.03, 1))
    nt.links.new(col, bsdf.inputs["Base Color"])
    rough = math_node(nt, "SUBTRACT", 0.92, math_node(nt, "MULTIPLY", damp, 0.5))
    nt.links.new(rough, bsdf.inputs["Roughness"])
    # bump: mortar recess, chipped faces
    h = math_node(nt, "ADD", math_node(nt, "MULTIPLY", brick.outputs["Fac"], -1.0),
                  math_node(nt, "MULTIPLY", grain.outputs["Fac"], 0.5))
    h = math_node(nt, "ADD", h, math_node(nt, "MULTIPLY", pits.outputs["Distance"], 0.25))
    bump = node(nt, "ShaderNodeBump", in_Strength=1.0, in_Distance=0.05)
    nt.links.new(h, bump.inputs["Height"])
    nt.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return m


def floor_mat():
    """Worn irregular flagstones with a carved ritual circle round the sorcerer."""
    m, nt, bsdf = new_mat("floor")
    co, sep = plane_coords(nt, "xy")
    warp = node(nt, "ShaderNodeTexNoise", in_Scale=0.9, in_Detail=3.0)
    nt.links.new(co, warp.inputs["Vector"])
    wco = node(nt, "ShaderNodeMix")
    wco.data_type = "VECTOR"
    wco.inputs[0].default_value = 0.12
    nt.links.new(co, wco.inputs[4])
    nt.links.new(warp.outputs["Color"], wco.inputs[5])
    slab = node(nt, "ShaderNodeTexBrick", offset=0.37, offset_frequency=1, squash=0.72, squash_frequency=3)
    slab.inputs["Scale"].default_value = 1.0
    slab.inputs["Mortar Size"].default_value = 0.012
    slab.inputs["Mortar Smooth"].default_value = 0.4
    slab.inputs["Bias"].default_value = 0.0
    slab.inputs["Brick Width"].default_value = 0.62
    slab.inputs["Row Height"].default_value = 0.44
    slab.inputs["Color1"].default_value = (0.2, 0.19, 0.18, 1)
    slab.inputs["Color2"].default_value = (0.065, 0.062, 0.06, 1)
    slab.inputs["Mortar"].default_value = (0, 0, 0, 1)
    nt.links.new(wco.outputs[1], slab.inputs["Vector"])
    # hairline cracks running through some slabs
    vor = node(nt, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE", in_Scale=3.2)
    nt.links.new(wco.outputs[1], vor.inputs["Vector"])
    crackn = node(nt, "ShaderNodeTexNoise", in_Scale=1.3, in_Detail=2.0)
    nt.links.new(co, crackn.inputs["Vector"])
    crack = math_node(nt, "MULTIPLY", ramp(nt, vor.outputs["Distance"], [(0.0, (1, 1, 1, 1)), (0.012, (0, 0, 0, 1))]),
                      ramp(nt, crackn.outputs["Fac"], [(0.55, (0, 0, 0, 1)), (0.6, (1, 1, 1, 1))]))
    gap = math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", 1.0, slab.outputs["Fac"]), math_node(nt, "SUBTRACT", 1.0, crack))
    tone = slab.outputs["Color"]
    grain = node(nt, "ShaderNodeTexNoise", in_Scale=11.0, in_Detail=12.0, in_Roughness=0.6)
    nt.links.new(co, grain.inputs["Vector"])
    col = mix_rgb(nt, 0.6, tone, grain.outputs["Fac"], "MULTIPLY")
    col = mix_rgb(nt, 0.3, col, (0.3, 0.29, 0.28, 1), "OVERLAY")
    col = mix_rgb(nt, gap, (0.012, 0.012, 0.012, 1), col)
    # worn walking path: smoother, slightly paler, toward the circle
    wear = node(nt, "ShaderNodeTexNoise", in_Scale=0.6, in_Detail=2.0)
    nt.links.new(co, wear.inputs["Vector"])
    # damp patches: dark and glossy so the moon and candles glint in them
    wetn = node(nt, "ShaderNodeTexNoise", in_Scale=0.7, in_Detail=5.0)
    nt.links.new(co, wetn.inputs["Vector"])
    wet = ramp(nt, wetn.outputs["Fac"], [(0.52, (0, 0, 0, 1)), (0.62, (1, 1, 1, 1))])
    col = mix_rgb(nt, math_node(nt, "MULTIPLY", wet, 0.55), col, (0.02, 0.02, 0.02, 1), "MULTIPLY")
    # moss along the cracks
    mossn = node(nt, "ShaderNodeTexNoise", in_Scale=4.0, in_Detail=5.0)
    nt.links.new(co, mossn.inputs["Vector"])
    crackm = math_node(nt, "SUBTRACT", 1.0, gap)
    moss = math_node(nt, "MULTIPLY", crackm, ramp(nt, mossn.outputs["Fac"], [(0.5, (0, 0, 0, 1)), (0.66, (1, 1, 1, 1))]))
    col = mix_rgb(nt, moss, col, (0.04, 0.055, 0.03, 1))

    # carved circle: rings and tick marks in the stone around (0, ZC)
    dx = sep.outputs["X"]
    dy = math_node(nt, "SUBTRACT", sep.outputs["Y"], ZC)
    rad = math_node(nt, "SQRT", math_node(nt, "ADD", math_node(nt, "MULTIPLY", dx, dx), math_node(nt, "MULTIPLY", dy, dy)))
    groove = None
    for rr, wdt in ((1.32, 0.022), (1.22, 0.012), (0.84, 0.016), (0.5, 0.013), (1.5, 0.01)):
        g = math_node(nt, "LESS_THAN", math_node(nt, "ABSOLUTE", math_node(nt, "SUBTRACT", rad, rr * RING_R)), wdt)
        groove = g if groove is None else math_node(nt, "MAXIMUM", groove, g)
    ang = math_node(nt, "ARCTAN2", dy, dx)
    ticks = math_node(nt, "LESS_THAN", math_node(nt, "FRACT", math_node(nt, "MULTIPLY", ang, 72 / (2 * math.pi))), 0.12)
    band = math_node(nt, "MULTIPLY", math_node(nt, "GREATER_THAN", rad, 1.22 * RING_R), math_node(nt, "LESS_THAN", rad, 1.32 * RING_R))
    groove = math_node(nt, "MAXIMUM", groove, math_node(nt, "MULTIPLY", ticks, band))
    col = mix_rgb(nt, groove, col, (0.01, 0.01, 0.01, 1))
    nt.links.new(col, bsdf.inputs["Base Color"])
    rough = math_node(nt, "SUBTRACT", 0.88, math_node(nt, "MULTIPLY", wet, 0.62))
    nt.links.new(rough, bsdf.inputs["Roughness"])
    h = math_node(nt, "ADD", math_node(nt, "MULTIPLY", gap, 1.0), math_node(nt, "MULTIPLY", grain.outputs["Fac"], 0.35))
    h = math_node(nt, "SUBTRACT", h, math_node(nt, "MULTIPLY", groove, 0.8))
    bump = node(nt, "ShaderNodeBump", in_Strength=0.8, in_Distance=0.02)
    nt.links.new(h, bump.inputs["Height"])
    nt.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return m


def plain_mat(name, color, rough=0.8, metal=0.0, noise_scale=0.0, bump=0.0, trans=0.0, ior=1.45):
    m, nt, bsdf = new_mat(name)
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if trans:
        bsdf.inputs["Transmission Weight"].default_value = trans
        bsdf.inputs["IOR"].default_value = ior
    if noise_scale:
        tc = node(nt, "ShaderNodeTexCoord")
        n = node(nt, "ShaderNodeTexNoise", in_Scale=noise_scale, in_Detail=8.0)
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        c = mix_rgb(nt, 0.5, (*color, 1), n.outputs["Fac"], "MULTIPLY")
        c = mix_rgb(nt, 0.4, c, (*[min(1, v * 2.2) for v in color], 1), "OVERLAY")
        nt.links.new(c, bsdf.inputs["Base Color"])
        if bump:
            b = node(nt, "ShaderNodeBump", in_Strength=bump, in_Distance=0.01)
            nt.links.new(n.outputs["Fac"], b.inputs["Height"])
            nt.links.new(b.outputs[0], bsdf.inputs["Normal"])
    return m


EMISSIVE = {}  # material name -> (bsdf, strength, grp)


def emit_mat(name, color, strength, grp, base=(0.02, 0.02, 0.02)):
    m, nt, bsdf = new_mat(name)
    bsdf.inputs["Base Color"].default_value = (*base, 1)
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = strength
    EMISSIVE[name] = (bsdf, strength, grp)
    return m


M_WALL_BACK = stone_wall_mat("wall_back", "xz")
M_WALL_SIDE = stone_wall_mat("wall_side", "yz")
M_FLOOR = floor_mat()
M_STONE = plain_mat("stone", (0.13, 0.125, 0.12), 0.9, noise_scale=6.0, bump=0.4)
M_DARK = plain_mat("dark_stone", (0.06, 0.058, 0.055), 0.9, noise_scale=8.0, bump=0.3)
M_WOOD = plain_mat("wood", (0.07, 0.045, 0.03), 0.75, noise_scale=18.0, bump=0.2)
M_IRON = plain_mat("iron", (0.05, 0.048, 0.046), 0.45, metal=1.0, noise_scale=30.0, bump=0.2)
M_BONE = plain_mat("bone", (0.42, 0.38, 0.30), 0.55, noise_scale=12.0, bump=0.1)
M_WAX = plain_mat("wax", (0.55, 0.47, 0.32), 0.45, noise_scale=10.0)
M_PAGE = plain_mat("page", (0.42, 0.36, 0.25), 0.8, noise_scale=20.0)
M_LEATHER = plain_mat("leather", (0.05, 0.02, 0.018), 0.6, noise_scale=25.0, bump=0.2)
M_CLOTH = plain_mat("cloth_crimson", (0.12, 0.02, 0.025), 0.95, noise_scale=30.0)
M_HERB = plain_mat("herb", (0.06, 0.055, 0.03), 0.9, noise_scale=40.0, bump=0.5)
M_GLASS = plain_mat("glass", (0.12, 0.13, 0.11), 0.08, trans=0.85)
M_GLASS_DARK = plain_mat("glass_dark", (0.06, 0.03, 0.025), 0.1, trans=0.6)
M_RUNE = emit_mat("rune", (0.235, 1.0, 0.56), 4.0, "runes", base=(0.015, 0.015, 0.014))
M_SKY = emit_mat("sky", (0.42, 0.47, 0.55), 0.32, "moon")
M_GREEN = emit_mat("green_ring", (0.235, 1.0, 0.56), 30.0, "green")
M_FLAME = emit_mat("flame", (1.0, 0.62, 0.25), 25.0, "base")

# ---------------------------------------------------------------- architecture
floor = box("floor", -HALF - 0.6, HALF + 0.6, -1.0, BACK + 4.5, -0.2, 0.0, M_FLOOR)
back = box("back_wall", -HALF - 0.6, HALF + 0.6, BACK, BACK + 0.7, -0.2, CEIL + 0.5, M_WALL_BACK)
walls = []
for s in (-1, 1):
    x0, x1 = (HALF, HALF + 0.7) if s > 0 else (-HALF - 0.7, -HALF)
    walls.append(box(f"side_wall_{s}", x0, x1, -2.0, BACK + 0.7, -0.2, CEIL + 0.5, M_WALL_SIDE))
ceil = box("ceiling", -HALF - 0.7, HALF + 0.7, -2.0, BACK + 4.5, CEIL, CEIL + 0.5, M_DARK)
# vault ribs
for yb in (2.5, 5.5, 8.5, 11.5):
    box(f"rib_{yb}", -HALF, HALF, yb - 0.18, yb + 0.18, CEIL - 0.35, CEIL, M_DARK)

# central pointed arch behind the sorcerer: a passage into total darkness
arch_cut = prism("arch_cut", lancet(0.0, 1.7, -0.1, 2.3, 3.35), "y", BACK - 0.1, BACK + 0.8)
cut(back, arch_cut)
box("passage_floor", -0.9, 0.9, BACK, BACK + 4.0, -0.2, 0.0, M_DARK)
box("passage_end", -1.0, 1.0, BACK + 4.0, BACK + 4.3, -0.2, 3.6, M_DARK)
box("passage_roof", -1.1, 1.1, BACK + 0.3, BACK + 4.3, 3.4, 3.7, M_DARK)
for s in (-1, 1):
    box(f"passage_side_{s}", s * 0.85 - 0.1, s * 0.85 + 0.1, BACK + 0.6, BACK + 4.0, -0.2, 3.6, M_DARK)
# moulded arch frame
frame_out = prism("arch_frame", lancet(0.0, 2.15, 0.0, 2.3, 3.7), "y", BACK - 0.12, BACK)
frame_in = prism("arch_frame_in", lancet(0.0, 1.7, -0.1, 2.3, 3.35), "y", BACK - 0.2, BACK + 0.1)
frame_out.data.materials.append(M_STONE)
cut(frame_out, frame_in)

# side-wall blind arcade: arched niches
for s in (-1, 1):
    for yc in ((4.2, 7.0, 11.2) if s < 0 else (4.2, 11.6)):
        niche = prism(f"niche_{s}_{yc}", lancet(yc, 1.25, 0.35, 2.2, 3.0), "x", s * (HALF - 0.1), s * (HALF + 0.42))
        cut(walls[0 if s < 0 else 1], niche)

# the moon window: a tall splayed lancet high in the back wall, left of the arch, with iron bars
WY0, WY1 = BACK - 0.1, BACK + 0.35
win_cut = splayed("window_cut", lancet(WIN_X, WIN_W + 0.8, WIN_SILL - 0.3, WIN_SPRING, WIN_APEX + 0.3),
                  lancet(WIN_X, WIN_W, WIN_SILL, WIN_SPRING, WIN_APEX), WY0, WY1, "y")
outer_cut = prism("window_cut_outer", lancet(WIN_X, WIN_W, WIN_SILL, WIN_SPRING, WIN_APEX), "y", WY1 - 0.05, BACK + 1.0)
cut(back, outer_cut)
cut(back, win_cut)
for k in (-0.17, 0.17):
    cyl(f"bar_{k}", WIN_X + k, WY1 + 0.05, WIN_SILL - 0.05, WIN_APEX - 0.15, 0.018, M_IRON, seg=10)
box("bar_cross", WIN_X - 0.5, WIN_X + 0.5, WY1 + 0.03, WY1 + 0.07, 3.75, 3.8, M_IRON)
# broken stone on the sill
for i in range(5):
    sphere(f"rubble_sill_{i}", (WIN_X + (rng.random() - 0.5) * 0.8, WY0 + 0.1 + rng.random() * 0.25, WIN_SILL - 0.27),
           (0.06 + rng.random() * 0.05, 0.05 + rng.random() * 0.05, 0.035), M_STONE, seg=8)
# night sky behind the window (only the moon plate sees it glow)
sky = box("sky", WIN_X - 1.1, WIN_X + 1.1, BACK + 2.5, BACK + 2.6, 0.0, 9.0, M_SKY)
sky["grp"] = "moon"
sky.visible_shadow = False
sky.visible_diffuse = False
sky.visible_glossy = False

# cracked pillars
for (px, py) in ((-3.35, 7.6), (3.35, 7.6), (-3.55, 11.4), (3.55, 11.4)):
    cyl(f"pillar_{px}_{py}", px, py, 0.0, CEIL, 0.3, M_STONE, seg=32)
    cyl(f"pbase_{px}_{py}", px, py, 0.0, 0.28, 0.42, M_DARK, seg=32)
    cyl(f"pbase2_{px}_{py}", px, py, 0.28, 0.38, 0.36, M_STONE, seg=32)
    cyl(f"pcap_{px}_{py}", px, py, CEIL - 0.9, CEIL - 0.7, 0.4, M_DARK, seg=32)
    # a chunk broken out of the shaft
    chip = sphere(f"pchip_{px}", (px - math.copysign(0.25, px), py - 0.2, 1.4 + rng.random()), (0.18, 0.18, 0.3), None, seg=10)
    pillar = bpy.data.objects[f"pillar_{px}_{py}"]
    cut(pillar, chip)

# ---------------------------------------------------------------- altar with open grimoire
ax, ay = ALTAR.x, ALTAR.y
box("altar", ax - 0.55, ax + 0.55, ay - 0.3, ay + 0.3, 0.0, 0.82, M_STONE)
box("altar_top", ax - 0.66, ax + 0.66, ay - 0.38, ay + 0.38, 0.82, 0.92, M_DARK)
box("altar_plinth", ax - 0.68, ax + 0.68, ay - 0.4, ay + 0.4, 0.0, 0.1, M_DARK)
# grimoire: leather cover and two fanned page blocks
box("book_cover", ax - 0.28, ax + 0.28, ay - 0.17, ay + 0.17, 0.92, 0.945, M_LEATHER)
for s in (-1, 1):
    pg = box(f"pages_{s}", 0.0, 0.25, -0.15, 0.15, 0.0, 0.035, M_PAGE)
    pg.location = (ax, ay, 0.945)
    pg.rotation_euler = (0, -s * 0.12, 0 if s > 0 else math.pi)
# candles on the altar (flames are drawn live by the app; these lights stand in)
ALTAR_CANDLES = [(ax - 0.48, ay - 0.12, 0.92, 0.34, 0.045), (ax - 0.36, ay + 0.16, 0.92, 0.22, 0.04), (ax + 0.5, ay + 0.05, 0.92, 0.12, 0.05)]
SHELF_CANDLE = (3.45, BACK - 0.2, 1.65, 0.13, 0.035)
# a floor-standing iron candelabrum beside the tapestry
CANDELABRUM = (1.15, BACK - 0.55)
cyl("cbra_foot", CANDELABRUM[0], CANDELABRUM[1], 0.0, 0.05, 0.16, M_IRON, seg=12)
cyl("cbra_stem", CANDELABRUM[0], CANDELABRUM[1], 0.05, 1.45, 0.022, M_IRON, seg=8)
box("cbra_arm", CANDELABRUM[0] - 0.24, CANDELABRUM[0] + 0.24, CANDELABRUM[1] - 0.015, CANDELABRUM[1] + 0.015, 1.42, 1.46, M_IRON)
CBRA_CANDLES = [(CANDELABRUM[0] + dx, CANDELABRUM[1], 1.46, hh, 0.03) for dx, hh in ((-0.22, 0.16), (0.0, 0.26), (0.22, 0.11))]
FLAMES = []
for i, (cx_, cy_, z0, hgt, r) in enumerate(ALTAR_CANDLES + [SHELF_CANDLE] + CBRA_CANDLES):
    cyl(f"pcandle_{i}", cx_, cy_, z0, z0 + hgt, r, M_WAX, seg=16)
    # wax pooled and dripped around the base
    sphere(f"pwax_{i}", (cx_ + 0.02, cy_, z0 + 0.008), (r * 2.6, r * 2.2, 0.012), M_WAX, seg=14)
    for k in range(3):
        a = rng.random() * math.tau
        sphere(f"pdrip_{i}_{k}", (cx_ + math.cos(a) * r, cy_ + math.sin(a) * r, z0 + hgt * (0.4 + rng.random() * 0.5)),
               (0.012, 0.012, hgt * 0.25), M_WAX, seg=8)
    fz = z0 + hgt + 0.06
    FLAMES.append((cx_, cy_, fz))
    fl_ = sphere(f"pflame_{i}", (cx_, cy_, fz), (0.012, 0.012, 0.03), M_FLAME, seg=8)
    fl_.visible_camera = False
    fl_.visible_glossy = False
    ld = bpy.data.lights.new(f"pl_{i}", "POINT")
    ld.energy = 2.0 if i != 3 else 0.8
    ld.color = (1.0, 0.6, 0.27)
    ld.shadow_soft_size = 0.02
    link(bpy.data.objects.new(f"pl_{i}", ld), "base").location = (cx_, cy_, fz)
# a skull on the altar
sphere("skull_cranium", (ax + 0.2, ay - 0.05, 1.02), (0.085, 0.1, 0.08), M_BONE)
sphere("skull_face", (ax + 0.2, ay - 0.13, 0.97), (0.065, 0.05, 0.055), M_BONE)
for k in (-1, 1):
    sphere(f"skull_eye_{k}", (ax + 0.2 + k * 0.03, ay - 0.175, 0.99), (0.02, 0.012, 0.018), M_DARK, seg=8)
# a big wax mound and floor drippings beside the altar
sphere("wax_mound", (ax + 0.85, ay - 0.15, 0.0), (0.2, 0.16, 0.06), M_WAX)
for i in range(6):
    sphere(f"floor_wax_{i}", (ax - 0.8 + rng.random() * 1.8, ay - 0.6 - rng.random() * 0.4, 0.0),
           (0.05 + rng.random() * 0.08, 0.04 + rng.random() * 0.06, 0.008), M_WAX, seg=10)

# ---------------------------------------------------------------- shelves of jars and skulls
sy0, sy1 = BACK - 0.42, BACK
for z in (0.9, 1.55, 2.2, 2.85):
    box(f"shelf_{z}", SHELF_X0, SHELF_X1, sy0, sy1, z - 0.05, z, M_WOOD)
for x in (SHELF_X0, SHELF_X1):
    box(f"shelf_side_{x}", x - 0.04, x + 0.04, sy0, sy1, 0.0, 3.05, M_WOOD)
for z in (0.9, 1.55, 2.2, 2.85):
    x = SHELF_X0 + 0.12
    while x < SHELF_X1 - 0.12:
        if z == 1.55 and abs(x - SHELF_CANDLE[0]) < 0.12:
            x += 0.14
            continue
        kind = rng.random()
        if kind < 0.45:
            r = 0.04 + rng.random() * 0.05
            hgt = 0.12 + rng.random() * 0.26
            cyl(f"jar_{z}_{x:.2f}", x + r, sy0 + 0.2, z, z + hgt, r, M_GLASS if rng.random() < 0.5 else M_GLASS_DARK, seg=18)
            cyl(f"lid_{z}_{x:.2f}", x + r, sy0 + 0.2, z + hgt, z + hgt + 0.025, r * 0.8, M_WOOD, seg=12)
            x += r * 2 + 0.04
        elif kind < 0.65:
            sphere(f"sk_{z}_{x:.2f}", (x + 0.08, sy0 + 0.2, z + 0.08), (0.07, 0.085, 0.07), M_BONE)
            sphere(f"skf_{z}_{x:.2f}", (x + 0.08, sy0 + 0.13, z + 0.045), (0.05, 0.04, 0.045), M_BONE)
            for k in (-1, 1):
                sphere(f"ske_{z}_{x:.2f}_{k}", (x + 0.08 + k * 0.025, sy0 + 0.095, z + 0.06), (0.016, 0.01, 0.014), M_DARK, seg=8)
            x += 0.19
        else:
            for b in range(rng.randint(2, 5)):
                th = 0.04 + rng.random() * 0.04
                hgt = 0.18 + rng.random() * 0.14
                box(f"book_{z}_{x:.2f}_{b}", x, x + th, sy0 + 0.06, sy0 + 0.3, z, z + hgt, M_LEATHER if rng.random() < 0.6 else M_CLOTH)
                x += th + 0.005
            x += 0.05

# ---------------------------------------------------------------- hanging herbs
box("herb_beam", -HALF, -3.0, 8.95, 9.1, 3.35, 3.5, M_WOOD)
for i in range(7):
    hx = -HALF + 0.25 + i * 0.22 + rng.random() * 0.05
    top = 3.35
    length = 0.35 + rng.random() * 0.35
    cyl(f"herb_string_{i}", hx, 9.02, top - 0.12, top, 0.004, M_WOOD, seg=6)
    cyl(f"herb_{i}", hx, 9.02, top - 0.12 - length, top - 0.12, 0.07 + rng.random() * 0.03, M_HERB, seg=10, r_top=0.02)

# ---------------------------------------------------------------- a static chain coiled on the floor
for i in range(26):
    a = i * 0.55
    rr = 0.18 + i * 0.012
    bpy.ops.mesh.primitive_torus_add(major_radius=0.035, minor_radius=0.009,
                                     location=(2.7 + math.cos(a) * rr, 5.7 + math.sin(a) * rr, 0.012),
                                     rotation=(0 if i % 2 else math.pi / 2, 0, a))
    t = bpy.context.active_object
    t.name = f"floor_chain_{i}"
    t.data.materials.append(M_IRON)
# wall shackle ring
bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.014, location=(-HALF + 0.05, 5.2, 1.6), rotation=(0, math.pi / 2, 0))
bpy.context.active_object.data.materials.append(M_IRON)

# ---------------------------------------------------------------- tapestry
tap_tex = bpy.data.images.load(os.path.join(ASSETS, "tapestry.png"))
m, nt, bsdf = new_mat("tapestry")
it = node(nt, "ShaderNodeTexImage")
it.image = tap_tex
nt.links.new(mix_rgb(nt, 1.0, it.outputs["Color"], (2.6, 2.6, 2.6, 1), "MULTIPLY"), bsdf.inputs["Base Color"])
nt.links.new(it.outputs["Alpha"], bsdf.inputs["Alpha"])
bsdf.inputs["Roughness"].default_value = 1.0
TAP_X0, TAP_X1, TAP_Z0, TAP_Z1 = 1.5, 2.72, 1.3, 3.39
bpy.ops.mesh.primitive_plane_add(size=1.0)
tap = bpy.context.active_object
tap.name = "tapestry"
tap.scale = (TAP_X1 - TAP_X0, TAP_Z1 - TAP_Z0, 1)
tap.rotation_euler = (math.pi / 2, 0, 0)
tap.location = ((TAP_X0 + TAP_X1) / 2, BACK - 0.06, (TAP_Z0 + TAP_Z1) / 2)
tap.data.materials.append(m)
cyl("tap_rod", (TAP_X0 + TAP_X1) / 2, BACK - 0.08, TAP_Z1 + 0.01, TAP_Z1 + 0.04, 0.02, M_IRON, seg=8)
rod = bpy.data.objects["tap_rod"]
rod.rotation_euler = (0, math.pi / 2, 0)
rod.scale = (1, 1, 1)
bpy.data.objects.remove(rod)
box("tap_rod", TAP_X0 - 0.08, TAP_X1 + 0.08, BACK - 0.1, BACK - 0.05, TAP_Z1, TAP_Z1 + 0.04, M_IRON)

# ---------------------------------------------------------------- runes (invented glyphs)
def glyph_strokes(r):
    """An invented sigil in a unit cell: a ring or arc, crossed and tangent lines, small hooks.
    Built to read as 'carved magic' without resembling any real alphabet or symbol."""
    def arc(cx_, cy_, rr, a0, a1, n=12):
        return [(cx_ + rr * math.cos(a0 + (a1 - a0) * t / n), cy_ + rr * math.sin(a0 + (a1 - a0) * t / n)) for t in range(n + 1)]
    strokes = []
    rr = r.uniform(0.22, 0.34)
    if r.random() < 0.5:
        strokes.append(arc(0, 0, rr, 0, math.tau, 16))
    else:
        a0 = r.uniform(0, math.tau)
        strokes.append(arc(0, 0, rr, a0, a0 + r.uniform(3.4, 4.8), 14))
    for _ in range(r.randint(1, 2)):
        a = r.uniform(0, math.pi)
        reach = r.uniform(0.38, 0.5)
        off = r.uniform(-0.12, 0.12)
        strokes.append([(math.cos(a) * reach - math.sin(a) * off, math.sin(a) * reach + math.cos(a) * off),
                        (-math.cos(a) * reach - math.sin(a) * off, -math.sin(a) * reach + math.cos(a) * off)])
    if r.random() < 0.6:
        a = r.uniform(0, math.tau)
        strokes.append(arc(math.cos(a) * rr, math.sin(a) * rr, 0.09, 0, math.tau, 8))
    if r.random() < 0.5:
        a = r.uniform(0, math.tau)
        px, py = math.cos(a) * rr, math.sin(a) * rr
        strokes.append([(px, py), (px * 1.7, py * 1.7), (px * 1.7 + py * 0.4, py * 1.7 - px * 0.4)])
    return strokes


def rune_mesh(name, placements):
    """placements: list of (origin Vector, u axis Vector, v axis Vector, size). Raised bevelled strokes."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.011
    cu.bevel_resolution = 2
    r = random.Random(hash(name) & 0xffff)
    for (o, u, v, size) in placements:
        for st in glyph_strokes(r):
            sp = cu.splines.new("POLY")
            sp.points.add(len(st) - 1)
            for i, (a, b) in enumerate(st):
                p = o + u * (a * size) + v * (b * size)
                sp.points[i].co = (p.x, p.y, p.z, 1)
    ob = bpy.data.objects.new(name, cu)
    link(ob, "runes")
    ob.data.materials.append(M_RUNE)
    return ob


ux, uz, uy = Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))
# band of runes across the back wall
band = [(Vector((x, BACK - 0.005, 4.35)), ux, uz, 0.26) for x in [i * 0.42 - 4.1 for i in range(21)] if abs(x) > 0.2]
# around the central arch
for i in range(13):
    a = math.pi * (0.08 + 0.84 * i / 12)
    band.append((Vector((math.cos(a) * 1.35, BACK - 0.13, 2.3 + math.sin(a) * 1.65)), ux, uz, 0.2))
rune_mesh("runes_back", band)
# columns on the side walls
for s in (-1, 1):
    pl = [(Vector((s * (HALF - 0.005), y, 3.3)), -uy if s > 0 else uy, uz, 0.24) for y in (5.6, 6.0, 6.4, 9.9, 10.3)]
    pl += [(Vector((s * (HALF - 0.005), 5.9, z)), -uy if s > 0 else uy, uz, 0.22) for z in (1.0, 1.4, 1.8, 2.2)]
    rune_mesh(f"runes_side_{s}", pl)
# floor runes in the band outside the carved circle
fl = []
for i in range(30):
    a = i / 30 * math.tau
    p = Vector((math.cos(a) * RING_R * 1.42, ZC + math.sin(a) * RING_R * 1.42, 0.002))
    tang = Vector((-math.sin(a), math.cos(a), 0))
    radial = Vector((math.cos(a), math.sin(a), 0))
    fl.append((p, tang, -radial, 0.12))
fr = rune_mesh("runes_floor", fl)
fr.data.bevel_depth = 0.006

# ---------------------------------------------------------------- the sorcerer's stand-in
# invisible to camera, but blocks light so he casts shadows on the floor and back wall
# lifted off the floor so the candles still light the stone under his robe (no hard hole)
occ = cyl("sorcerer_occluder", 0.0, ZC + 0.12, 0.45, 1.95, 0.2, M_DARK, seg=24, r_top=0.16)
occ.visible_camera = False
occ.visible_glossy = False
head = sphere("sorcerer_head", (0, ZC + 0.12, 1.95), (0.17, 0.17, 0.2), M_DARK)
head.visible_camera = False
head.visible_glossy = False

# ---------------------------------------------------------------- lights
# moon: a cool, desaturated sun through the window down onto the floor pool
win_c = Vector((WIN_X, BACK + 0.35, (WIN_SILL + WIN_SPRING) / 2 + 0.2))
moon_dir = (win_c - MOON_POOL).normalized()
sun = bpy.data.lights.new("moon", "SUN")
sun.energy = 1.7
sun.color = (0.70, 0.76, 0.86)
sun.angle = math.radians(1.2)
sun_ob = link(bpy.data.objects.new("moon", sun), "moon")
sun_ob.rotation_euler = (-moon_dir).to_track_quat("-Z", "Y").to_euler()

# floor candle ring
for i in range(16):
    a = i / 16 * math.tau + 0.1
    rr = RING_R * (0.88 + 0.22 * (i % 3) / 2)
    if math.sin(a) < -0.85:  # opening at the front-centre, as in candles.ts
        continue
    ld = bpy.data.lights.new(f"ring_{i}", "POINT")
    ld.energy = 1.6
    ld.color = (1.0, 0.62, 0.3)
    ld.shadow_soft_size = 0.03
    link(bpy.data.objects.new(f"ring_{i}", ld), "ring").location = (math.cos(a) * rr, ZC + math.sin(a) * rr, 0.22 + 0.12 * (i % 2))

# spell circle green: a glowing torus at the sorcerer's waist, invisible to camera
bpy.ops.mesh.primitive_torus_add(major_radius=0.7, minor_radius=0.025, location=(0, ZC, 0.62))
gt = bpy.context.active_object
gt.name = "green_ring"
gt["grp"] = "green"
gt.data.materials.append(M_GREEN)
gt.visible_camera = False
gt.visible_glossy = True

# world: barely-there cool ambient so the black still has form
world = bpy.data.worlds.new("world")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.5, 0.55, 0.65, 1)
WORLD_STRENGTH = 0.028
bg.inputs["Strength"].default_value = WORLD_STRENGTH

# ---------------------------------------------------------------- camera
cam_data = bpy.data.cameras.new("cam")
cam_data.sensor_fit = "HORIZONTAL"
cam_data.sensor_width = 36.0
cam_data.lens = 36.0 * F / W
cam_data.shift_x = -((X_MIN + X_MAX) / 2) * F / W
cam_data.shift_y = -((Y_MIN + Y_MAX) / 2) * F / W
cam_data.clip_start = 0.05
cam_data.clip_end = 100
cam = link(bpy.data.objects.new("cam", cam_data))
cam.location = (0, 0, 1)
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.camera = cam

# ---------------------------------------------------------------- render settings
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for dev_type in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = dev_type
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == dev_type]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == dev_type
            scene.cycles.device = "GPU"
            print("render device:", dev_type, [d.name for d in gpus])
            break
    except Exception as e:  # noqa: BLE001
        print("device", dev_type, "unavailable:", e)
cy = scene.cycles
cy.samples = 64 if TEST else 256
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.012
cy.use_denoising = True
cy.denoiser = "OPENIMAGEDENOISE"
cy.max_bounces = 6
cy.diffuse_bounces = 3
cy.glossy_bounces = 3
cy.transmission_bounces = 6
cy.caustics_reflective = False
cy.caustics_refractive = False
cy.sample_clamp_indirect = 4.0
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.resolution_percentage = int(SCALE * 100)
scene.render.dither_intensity = 1.0
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_depth = "8"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0.0


def set_pass(name):
    """Switch every light source on or off for one plate."""
    for ob in scene.objects:
        if ob.type == "LIGHT":
            orig = ob.get("orig_energy")
            if orig is None:
                ob["orig_energy"] = ob.data.energy
                orig = ob.data.energy
            ob.data.energy = orig if ob.get("grp") == name or name == "all" else 0.0
    for mname, (b, strength, grp) in EMISSIVE.items():
        on = grp == name or name == "all" or (name == "tapestry" and grp == "base")
        b.inputs["Emission Strength"].default_value = strength if on else 0.0
    bg.inputs["Strength"].default_value = WORLD_STRENGTH if name in ("base", "all", "tapestry") else 0.0
    tap.visible_camera = name in ("tapestry", "all")
    scene.render.film_transparent = name == "tapestry"
    for ob in scene.objects:
        if ob.type in ("MESH", "CURVE") and ob is not tap:
            ob.is_holdout = name == "tapestry"
    if name == "tapestry":
        # the cloth is lit by the altar candles, the ring and a little moon
        for ob in scene.objects:
            if ob.type == "LIGHT":
                g = ob.get("grp")
                ob.data.energy = ob["orig_energy"] * (1.0 if g in ("base", "ring", "moon") else 0.0)
        scene.render.image_settings.color_mode = "RGBA"
    else:
        scene.render.image_settings.color_mode = "RGB"


if "--debug" in ARGS:
    PASSES = []
else:
    PASSES = ["base", "moon", "ring", "green", "runes", "tapestry"]
if TEST:
    PASSES = ["all"] + PASSES
for p in PASSES:
    if ONLY and p not in ONLY:
        continue
    set_pass(p)
    scene.render.filepath = os.path.join(OUT, f"{p}{'_test' if TEST else ''}.png")
    print("rendering", p, "->", scene.render.filepath, flush=True)
    bpy.ops.render.render(write_still=True)

# report the live-flame positions for plate.ts (app world X, Y up, Z depth)
print("FLAMES", [(round(x, 3), round(z, 3), round(y, 3)) for (x, y, z) in FLAMES])
print("WINDOW", WIN_X, WIN_W, WIN_SILL, WIN_SPRING, WIN_APEX, "pool", tuple(MOON_POOL), "moon_dir", tuple(round(c, 4) for c in moon_dir))
print("TAPESTRY", TAP_X0, TAP_X1, TAP_Z0, TAP_Z1, BACK - 0.06)
print("PLATE", W, H, F)

if "--debug" in ARGS:
    dg = bpy.context.evaluated_depsgraph_get()
    for dy in (-0.3, 0.0, 0.3):
        o = MOON_POOL + Vector((0, dy, 0.01))
        hit, loc, nrm, idx, ob, mat = scene.ray_cast(dg, o, moon_dir)
        print("RAY", dy, hit, ob.name if ob else None, tuple(round(c, 2) for c in loc))
