#!/usr/bin/env python3
"""
Blender 4.0 Headless CAD Sculptor for ALL 5 remaining 3D Explainer Archetypes (Kita Bedah Edition):
  1. public/models/skyscraper-kitabedah.glb   (Base isolators, steel tower, 660t golden TMD + hydraulics, elevator & brake jaws, cutaway glass facade)
  2. public/models/maritime-kitabedah.glb     (Lofted ship hull, ballast tanks + brass manifold, stabilizer fins, propellers, lift-open multi-deck)
  3. public/models/automotive-kitabedah.glb   (Sculpted fastback body shell, roll cage, crumple rails, engine + spiral turbo, 4 alloy wheels + red calipers)
  4. public/models/rail-kitabedah.glb         (Lofted Kingfisher-beak Shinkansen nose, lift-open coach, cryo-magnets, I-beam rails, sleepers, N/S coils)
  5. public/models/physics-lock-kitabedah.glb (Cutaway satin brass lock body, hex collars, 5 key/driver pins, 5 helical coil springs, serrated brass key)

Run:
  blender --background --python automation/blender/build_all_archetype_glbs.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = os.environ.get("STUDIO_MODELS_DIR", os.path.join(os.getcwd(), "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def to_b(x, y, z):
    """Map Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y) for 1:1 glTF export."""
    return Vector((x, -z, y))


def mat(name, color, roughness=0.35, metallic=0.25, emission=None, em_str=0.0, alpha=1.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission and em_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    return m


def smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def bevel(obj, width=0.02, segs=2):
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(32)


def subsurf(obj, levels=1):
    m = obj.modifiers.new("Subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels


def solidify(obj, thickness=0.05):
    m = obj.modifiers.new("Solidify", "SOLIDIFY")
    m.thickness = thickness
    m.offset = -1.0
    m.use_rim = True


def join_as(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = name
    return res


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    print(f"Exported {filename} ({os.path.getsize(path)/1024:.1f} KB)")


def add_box(pos, scale, material, rot=(0, 0, 0), bev=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=to_b(*pos))
    o = bpy.context.active_object
    # Note: Blender Z-up means scale (sx, sz, sy) maps to Three.js (sx, sy, sz)
    o.scale = (scale[0], scale[2], scale[1])
    o.rotation_euler = rot
    if bev > 0:
        bevel(o, bev, 2)
        apply_mods(o)
    o.data.materials.append(material)
    smooth(o)
    return o


def add_cyl(pos, r, h, material, verts=22, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=to_b(*pos), rotation=rot)
    o = bpy.context.active_object
    o.data.materials.append(material)
    smooth(o)
    return o


# ==============================================================================
# 1. SKYSCRAPER / ELEVATOR BRAKE / 660-TON TUNED MASS DAMPER / BASE ISOLATION
# ==============================================================================
def build_skyscraper():
    clear_scene()
    m_steel = mat("Steel_Frame", (0.58, 0.65, 0.73), 0.30, 0.72)
    m_deck = mat("Concrete_Deck", (0.88, 0.90, 0.93), 0.58, 0.12)
    m_rubber = mat("Seismic_Rubber", (0.12, 0.15, 0.20), 0.85, 0.08)
    m_gold = mat("Damper_Gold", (0.98, 0.78, 0.08), 0.22, 0.78, (0.85, 0.58, 0.04), 0.25)
    m_dark = mat("Steel_Dark", (0.20, 0.25, 0.32), 0.38, 0.65)
    m_cyan = mat("Hydraulic_Cyan", (0.06, 0.66, 0.92), 0.26, 0.55)
    m_orange = mat("Brake_Orange", (0.96, 0.42, 0.08), 0.28, 0.55, (0.95, 0.35, 0.05), 0.45)
    m_red = mat("Governor_Red", (0.90, 0.18, 0.18), 0.30, 0.48)
    m_glass = mat("Facade_Glass", (0.45, 0.78, 0.96), 0.12, 0.22, alpha=0.58)
    m_white = mat("Cab_White", (0.95, 0.97, 0.99), 0.26, 0.30)

    # Part 0: Base_Isolators
    iso = [add_box((0, -1.92, 0), (3.6, 0.22, 3.6), m_dark, bev=0.03)]
    for bx in (-0.98, 0.98):
        for bz in (-0.98, 0.98):
            for li, ly in enumerate([-1.72, -1.60, -1.48, -1.36]):
                iso.append(add_cyl((bx, ly, bz), 0.35, 0.095, m_rubber if li % 2 == 0 else m_steel, 24))
            iso.append(add_cyl((bx, -1.54, bz), 0.16, 0.50, m_cyan, 16))
    join_as(iso, "Base_Isolators")

    # Part 1: Tower_Skeleton (4 corner steel H-columns + 7 beveled floor slabs + roof crown)
    skel = []
    for cx in (-1.28, 1.28):
        for cz in (-1.28, 1.28):
            skel.append(add_box((cx, 1.45, cz), (0.22, 5.65, 0.22), m_steel, bev=0.02))
    for fy in (-1.22, -0.32, 0.58, 1.48, 2.38, 3.28, 4.18):
        skel.append(add_box((0, fy, 0), (2.58, 0.12, 2.58), m_deck, bev=0.015))
    join_as(skel, "Tower_Skeleton")

    # Part 2: Damper_Pendulum (Ribbed 660-ton golden sphere + 4 cables + 4 hydraulic pistons)
    d = []
    for cx in (-0.22, 0.22):
        for cz in (-0.22, 0.22):
            d.append(add_cyl((-0.25 + cx, 3.05, -0.25 + cz), 0.026, 1.55, m_steel, 10))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=0.72, location=to_b(-0.25, 2.22, -0.25))
    sph = bpy.context.active_object
    sph.data.materials.append(m_gold)
    smooth(sph)
    d.append(sph)
    for ry in (-0.34, 0.0, 0.34):
        r_ring = math.sqrt(max(0.08, 0.53 - ry * ry))
        bpy.ops.mesh.primitive_torus_add(major_radius=r_ring, minor_radius=0.032, major_segments=28, minor_segments=8, location=to_b(-0.25, 2.22 + ry, -0.25))
        tr = bpy.context.active_object
        tr.data.materials.append(m_dark)
        smooth(tr)
        d.append(tr)
    for pi in range(4):
        ang = pi * math.pi / 2 + math.pi / 4
        d.append(add_cyl((-0.25 + math.cos(ang) * 0.66, 1.72, -0.25 + math.sin(ang) * 0.66), 0.075, 0.72, m_cyan, 14, rot=(math.sin(ang) * 0.65, -math.cos(ang) * 0.65, 0)))
    join_as(d, "Damper_Pendulum")

    # Part 3: Elevator_System (Twin rails + overspeed governor wheel + elevator cab + brake jaws)
    el = [
        add_box((0.36, 1.45, 0.66), (0.07, 5.25, 0.11), m_steel, bev=0.01),
        add_box((0.98, 1.45, 0.66), (0.07, 5.25, 0.11), m_steel, bev=0.01),
    ]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.26, minor_radius=0.055, major_segments=24, minor_segments=10, location=to_b(0.67, 3.88, 0.66), rotation=(math.pi / 2, 0, 0))
    gov = bpy.context.active_object
    gov.data.materials.append(m_red)
    smooth(gov)
    el.append(gov)
    for cx in (-0.12, 0.0, 0.12):
        el.append(add_cyl((0.67 + cx, 2.42, 0.66), 0.015, 2.85, m_steel, 8))
    el.append(add_box((0.67, 0.95, 0.66), (0.56, 0.88, 0.56), m_white, bev=0.025))
    el.append(add_box((0.67, 1.0, 0.95), (0.40, 0.62, 0.03), m_cyan, bev=0.005))
    for jx in (0.37, 0.97):
        el.append(add_box((jx, 0.48, 0.66), (0.14, 0.18, 0.24), m_orange, bev=0.015))
    join_as(el, "Elevator_System")

    # Part 4: Cutaway_Facade (Thick-walled glass curtain wall with steel mullions)
    fac = [
        add_box((0, 1.45, 1.36), (2.66, 5.55, 0.09), m_glass, bev=0.015),
        add_box((1.36, 1.45, 0), (0.09, 5.55, 2.66), m_glass, bev=0.015),
    ]
    for mx in (-0.65, 0.0, 0.65):
        fac.append(add_box((mx, 1.45, 1.41), (0.045, 5.55, 0.045), m_dark, bev=0.005))
    join_as(fac, "Cutaway_Facade")

    export_glb("skyscraper-kitabedah.glb")


# ==============================================================================
# 2. MARITIME / CRUISE SHIP / BALLAST TANKS / STABILIZER FINS
# ==============================================================================
def build_maritime():
    clear_scene()
    m_hull = mat("Hull_Navy", (0.10, 0.22, 0.38), 0.30, 0.42)
    m_red = mat("Hull_Red", (0.82, 0.14, 0.16), 0.38, 0.20)
    m_white = mat("Deck_White", (0.95, 0.96, 0.98), 0.28, 0.16)
    m_glass = mat("Deck_Glass", (0.08, 0.14, 0.22), 0.10, 0.42)
    m_cyan = mat("Ballast_Cyan", (0.08, 0.72, 0.95), 0.20, 0.20, (0.08, 0.72, 0.95), 0.55)
    m_brass = mat("Manifold_Brass", (0.95, 0.74, 0.12), 0.24, 0.80)
    m_orange = mat("Lifeboat_Orange", (0.96, 0.42, 0.06), 0.35, 0.15)
    m_dark = mat("Funnel_Dark", (0.15, 0.20, 0.26), 0.38, 0.45)

    # Part 0: Ship_Hull (Smooth sculpted bow-to-stern lofted hull)
    mesh = bpy.data.meshes.new("Ship_Hull")
    hull = bpy.data.objects.new("Ship_Hull", mesh)
    bpy.context.collection.objects.link(hull)
    bm = bmesh.new()
    # Loft 6 vertical cross-section rings from keel to deck edge
    sections = [
        (-2.45, 0.62, 0.72),
        (-1.60, 0.92, 0.95),
        (0.00, 0.96, 0.98),
        (1.30, 0.84, 0.88),
        (2.15, 0.44, 0.50),
        (2.72, 0.04, 0.06),
    ]
    rings = []
    for (sx, w_bot, w_top) in sections:
        pts = [
            (sx, -0.92, 0.0),
            (sx, -0.82, w_bot * 0.68),
            (sx, -0.45, w_bot),
            (sx, 0.08, w_top),
            (sx, 0.08, -w_top),
            (sx, -0.45, -w_bot),
            (sx, -0.82, -w_bot * 0.68),
        ]
        rings.append([bm.verts.new(to_b(*p)) for p in pts])
    for s in range(len(rings) - 1):
        for i in range(len(rings[0])):
            ni = (i + 1) % len(rings[0])
            bm.faces.new((rings[s][i], rings[s + 1][i], rings[s + 1][ni], rings[s][ni]))
    bm.faces.new(rings[0])
    bm.faces.new(reversed(rings[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    hull.data.materials.append(m_hull)
    subsurf(hull, 2)
    apply_mods(hull)
    smooth(hull)

    # Part 1: Ballast_Core (4 internal glowing ballast tanks + brass manifold pipe)
    bal = []
    for xi, bx in enumerate([-1.32, -0.44, 0.44, 1.24]):
        bal.append(add_box((bx, -0.46, 0), (0.70, 0.52, 1.18), m_brass if xi == 1 else m_cyan, bev=0.04))
    bal.append(add_cyl((0.0, -0.14, 0.0), 0.07, 3.15, m_brass, 14, rot=(0, math.pi / 2, 0)))
    join_as(bal, "Ballast_Core")

    # Part 2: Stabilizer_Fins (Underwater hydraulic fins + twin brass propellers)
    st = []
    for side in (-1, 1):
        st.append(add_box((0.15, -0.68, side * 1.32), (0.76, 0.08, 0.92), m_orange, bev=0.02))
        st.append(add_cyl((0.15, -0.68, side * 0.88), 0.09, 0.25, m_brass, 14, rot=(math.pi / 2, 0, 0)))
    for pz in (-0.42, 0.42):
        st.append(add_cyl((-2.54, -0.62, pz), 0.07, 0.22, m_brass, 12, rot=(0, math.pi / 2, 0)))
        for bi in range(4):
            ang = bi * math.pi / 2
            st.append(add_box((-2.62, -0.62 + math.sin(ang) * 0.16, pz + math.cos(ang) * 0.16), (0.04, 0.24, 0.09), m_brass, bev=0.008))
    join_as(st, "Stabilizer_Fins")

    # Part 3: Superstructure_Decks (Lift-open multi-deck cabin + lifeboats + smokestack funnel!)
    sup = []
    for idx in range(3):
        sup.append(add_box((-0.18 * idx, 0.34 + idx * 0.48, 0), (3.85 - idx * 0.62, 0.44, 1.66 - idx * 0.18), m_white, bev=0.04))
        sup.append(add_box((-0.18 * idx, 0.36 + idx * 0.48, 0), (3.55 - idx * 0.62, 0.16, 1.70 - idx * 0.18), m_glass, bev=0.01))
    # Funnel stack + orange lifeboats
    sup.append(add_cyl((-0.75, 1.88, 0.0), 0.28, 0.75, m_cyan, 20, rot=(0, -0.2, 0)))
    sup.append(add_cyl((-0.82, 2.24, 0.0), 0.29, 0.14, m_dark, 20, rot=(0, -0.2, 0)))
    for side in (-1, 1):
        for lx in (-0.95, -0.25, 0.45):
            sup.append(add_box((lx, 0.26, side * 0.94), (0.36, 0.15, 0.15), m_orange, bev=0.05))
    join_as(sup, "Superstructure_Decks")

    export_glb("maritime-kitabedah.glb")


# ==============================================================================
# 3. AUTOMOTIVE / AIRBAG / ABS BRAKES / TURBOCHARGER / CRUMPLE ZONE
# ==============================================================================
def build_automotive():
    clear_scene()
    m_red = mat("Body_Crimson", (0.86, 0.12, 0.15), 0.18, 0.35)
    m_dark = mat("Chassis_Dark", (0.14, 0.18, 0.24), 0.45, 0.55)
    m_steel = mat("Alloy_Steel", (0.78, 0.83, 0.88), 0.22, 0.82)
    m_yellow = mat("RollCage_Yellow", (0.98, 0.78, 0.08), 0.28, 0.65)
    m_orange = mat("Turbo_Hot", (0.96, 0.38, 0.06), 0.26, 0.65, (0.95, 0.34, 0.04), 0.55)
    m_cyan = mat("Turbo_Cold", (0.08, 0.68, 0.96), 0.24, 0.75)
    m_green = mat("Battery_Green", (0.12, 0.76, 0.34), 0.28, 0.22, (0.10, 0.72, 0.30), 0.38)
    m_tire = mat("Rubber_Tire", (0.10, 0.12, 0.15), 0.88, 0.05)
    m_glass = mat("Auto_Glass", (0.08, 0.12, 0.20), 0.08, 0.25)

    # Part 0: Chassis_Crumple
    ch = [add_box((0, -0.18, 0), (3.85, 0.16, 1.56), m_dark, bev=0.025)]
    for bx in (-0.75, -0.25, 0.25, 0.75):
        ch.append(add_box((bx, -0.05, 0), (0.42, 0.15, 1.24), m_green, bev=0.02))
    for rz in (-0.48, 0.48):
        for i, ox in enumerate([1.58, 1.78, 1.98]):
            ch.append(add_box((ox, 0.08, rz), (0.14, 0.24 - i * 0.02, 0.18), m_orange, bev=0.015))
    join_as(ch, "Chassis_Crumple")

    # Part 1: Engine_Cage (Safety roll cage + engine + twin-scroll spiral turbo + seats)
    ec = [add_box((1.24, 0.24, 0), (0.76, 0.50, 0.72), m_steel, bev=0.03)]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.075, major_segments=22, minor_segments=10, location=to_b(1.66, 0.40, 0.24), rotation=(0, math.pi / 2, 0))
    t1 = bpy.context.active_object
    t1.data.materials.append(m_orange)
    smooth(t1)
    ec.append(t1)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.075, major_segments=22, minor_segments=10, location=to_b(1.66, 0.40, -0.24), rotation=(0, math.pi / 2, 0))
    t2 = bpy.context.active_object
    t2.data.materials.append(m_cyan)
    smooth(t2)
    ec.append(t2)
    for cz in (-0.66, 0.66):
        ec.append(add_box((-0.18, 1.02, cz), (1.32, 0.075, 0.075), m_yellow, bev=0.01))
        ec.append(add_box((0.72, 0.56, cz), (0.075, 1.05, 0.075), m_yellow, rot=(0, -0.55, 0), bev=0.01))
        ec.append(add_box((-1.08, 0.56, cz), (0.075, 1.05, 0.075), m_yellow, rot=(0, 0.52, 0), bev=0.01))
    for sz in (-0.36, 0.36):
        ec.append(add_box((-0.24, 0.24, sz), (0.48, 0.12, 0.44), m_dark, bev=0.025))
        ec.append(add_box((-0.44, 0.58, sz), (0.12, 0.62, 0.42), m_dark, rot=(0, -0.22, 0), bev=0.025))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.20, minor_radius=0.032, major_segments=22, minor_segments=8, location=to_b(0.46, 0.58, 0.36), rotation=(0, math.pi / 2 - 0.4, 0))
    sw = bpy.context.active_object
    sw.data.materials.append(m_dark)
    smooth(sw)
    ec.append(sw)
    join_as(ec, "Engine_Cage")

    # Part 2: Wheels_Brakes (4 sculpted alloy wheels + brake rotors + red ABS calipers)
    wb = []
    for wx in (-1.32, 1.32):
        for wz in (-0.96, 0.96):
            wb.append(add_cyl((wx, -0.34, wz), 0.46, 0.28, m_tire, 26, rot=(math.pi / 2, 0, 0)))
            wb.append(add_cyl((wx, -0.34, wz), 0.31, 0.30, m_steel, 20, rot=(math.pi / 2, 0, 0)))
            wb.append(add_cyl((wx, -0.34, wz - math.copysign(0.16, wz)), 0.26, 0.055, m_orange, 20, rot=(math.pi / 2, 0, 0)))
            wb.append(add_box((wx + 0.18, -0.22, wz - math.copysign(0.16, wz)), (0.16, 0.22, 0.14), m_red, bev=0.02))
    join_as(wb, "Wheels_Brakes")

    # Part 3: Body_Shell (Smooth Subdivision-sculpted aerodynamic fastback coupe shell!)
    mesh = bpy.data.meshes.new("Body_Shell")
    body = bpy.data.objects.new("Body_Shell", mesh)
    bpy.context.collection.objects.link(body)
    bm = bmesh.new()
    profile = [
        (-2.15, -0.10), (2.18, -0.10), (2.28, 0.18), (2.05, 0.38),
        (1.12, 0.54), (0.45, 1.14), (-0.85, 1.16), (-1.68, 0.58), (-2.18, 0.42),
    ]
    v_front = [bm.verts.new(to_b(x, y, 0.88)) for (x, y) in profile]
    v_back = [bm.verts.new(to_b(x, y, -0.88)) for (x, y) in profile]
    for i in range(len(profile)):
        ni = (i + 1) % len(profile)
        bm.faces.new((v_front[i], v_front[ni], v_back[ni], v_back[i]))
    bm.faces.new(v_front)
    bm.faces.new(reversed(v_back))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    body.data.materials.append(m_red)
    bevel(body, 0.08, 2)
    subsurf(body, 1)
    apply_mods(body)
    smooth(body)

    # Add sculpted windshield & side glass to Body_Shell
    ws = add_box((0.80, 0.82, 0), (0.82, 0.08, 1.48), m_glass, rot=(0, -0.70, 0), bev=0.015)
    join_as([body, ws], "Body_Shell")

    export_glb("automotive-kitabedah.glb")


# ==============================================================================
# 4. RAIL / SHINKANSEN KINGFISHER NOSE / MAGLEV / BALLAST TRACK
# ==============================================================================
def build_rail():
    clear_scene()
    m_white = mat("Train_White", (0.95, 0.97, 0.99), 0.18, 0.30)
    m_cyan = mat("Train_Cyan", (0.04, 0.62, 0.90), 0.24, 0.35, (0.04, 0.62, 0.90), 0.32)
    m_glass = mat("Train_Glass", (0.06, 0.10, 0.18), 0.06, 0.20)
    m_steel = mat("Rail_Steel", (0.62, 0.68, 0.76), 0.28, 0.78)
    m_conc = mat("Sleeper_Concrete", (0.78, 0.80, 0.84), 0.82, 0.05)
    m_rock = mat("Ballast_Rock", (0.34, 0.38, 0.44), 0.92, 0.04)
    m_red = mat("Coil_North", (0.92, 0.18, 0.18), 0.30, 0.45, (0.92, 0.16, 0.16), 0.45)
    m_blue = mat("Coil_South", (0.14, 0.42, 0.96), 0.30, 0.45, (0.14, 0.42, 0.96), 0.45)

    # Part 0: Track_Bed (Ballast bed, concrete sleepers, twin steel rails, alternating N/S Maglev coils)
    tr = [add_box((0, -0.82, 0), (9.2, 0.24, 2.85), m_rock, bev=0.03)]
    for i in range(11):
        tr.append(add_box((-4.0 + i * 0.8, -0.58, 0), (0.26, 0.14, 2.25), m_conc, bev=0.015))
    for rz in (-0.74, 0.74):
        tr.append(add_box((0, -0.44, rz), (9.2, 0.16, 0.12), m_steel, bev=0.012))
        for ci in range(9):
            tr.append(add_box((-3.4 + ci * 0.85, -0.22, rz * 1.48), (0.50, 0.34, 0.14), m_red if ci % 2 == 0 else m_blue, bev=0.015))
    join_as(tr, "Track_Bed")

    # Part 1: Maglev_Bogie (Lower belly + glowing cryo-magnet levitation pods)
    bg = [
        add_box((-0.7, 0.02, 0), (3.3, 0.48, 1.32), m_steel, bev=0.08),
        add_box((-1.55, -0.22, 0), (0.95, 0.22, 1.18), m_cyan, bev=0.03),
        add_box((0.15, -0.22, 0), (0.95, 0.22, 1.18), m_cyan, bev=0.03),
    ]
    join_as(bg, "Maglev_Bogie")

    # Part 2: Kingfisher_Nose (Smooth lofted aerodynamic Kingfisher-beak Shinkansen nose!)
    mesh = bpy.data.meshes.new("Kingfisher_Nose")
    nose = bpy.data.objects.new("Kingfisher_Nose", mesh)
    bpy.context.collection.objects.link(nose)
    bm = bmesh.new()
    nst = [
        (0.82, 0.68, 0.68, 0.25),
        (1.30, 0.64, 0.62, 0.22),
        (1.90, 0.52, 0.48, 0.16),
        (2.55, 0.34, 0.30, 0.08),
        (3.15, 0.16, 0.14, 0.02),
        (3.55, 0.03, 0.03, -0.02),
    ]
    rings = []
    for (x, rz, ry, yc) in nst:
        ring = []
        for i in range(24):
            th = (i / 24.0) * 2.0 * math.pi
            ring.append(bm.verts.new(to_b(x, yc + ry * math.sin(th), rz * math.cos(th))))
        rings.append(ring)
    for s in range(len(rings) - 1):
        for i in range(24):
            ni = (i + 1) % 24
            bm.faces.new((rings[s][i], rings[s + 1][i], rings[s + 1][ni], rings[s][ni]))
    bm.faces.new(rings[0])
    bm.faces.new(reversed(rings[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    nose.data.materials.append(m_white)
    subsurf(nose, 1)
    apply_mods(nose)
    smooth(nose)
    canopy = add_box((1.55, 0.68, 0), (0.76, 0.18, 0.68), m_glass, rot=(0, -0.35, 0), bev=0.03)
    join_as([nose, canopy], "Kingfisher_Nose")

    # Part 3: Coach_Upper_Cutaway (Thick-walled lift-open bullet train shell + speed stripe)
    co = [
        add_box((-0.72, 0.52, 0), (3.25, 0.72, 1.36), m_white, bev=0.18),
        add_box((-0.72, 0.34, 0), (3.28, 0.14, 1.40), m_cyan, bev=0.01),
    ]
    for wx in (-1.9, -1.35, -0.8, -0.25, 0.3):
        co.append(add_box((wx, 0.58, 0), (0.36, 0.22, 1.38), m_glass, bev=0.01))
    join_as(co, "Coach_Upper_Cutaway")

    export_glb("rail-kitabedah.glb")


# ==============================================================================
# 5. EVERYDAY PHYSICS / KITA BEDAH BRASS PIN-TUMBLER LOCK CUTAWAY
# ==============================================================================
def build_physics_lock():
    clear_scene()
    m_brass = mat("Satin_Brass", (0.90, 0.68, 0.16), 0.26, 0.76)
    m_brass_dk = mat("Dark_Brass", (0.72, 0.48, 0.10), 0.32, 0.78)
    m_steel = mat("Spring_Steel", (0.84, 0.88, 0.92), 0.20, 0.88)
    m_red = mat("Driver_Red", (0.90, 0.18, 0.18), 0.28, 0.45)
    m_green = mat("Aligned_Green", (0.10, 0.78, 0.42), 0.26, 0.40, (0.10, 0.78, 0.42), 0.35)
    m_gold = mat("Key_Gold", (0.98, 0.76, 0.10), 0.22, 0.84)

    # Part 0: Brass_Body_Rear (Cutaway satin brass lock housing + twin hex flange nuts!)
    body = [add_box((0, 0.28, -0.34), (3.65, 2.35, 0.58), m_brass, bev=0.05)]
    for hx in (-2.05, 2.05):
        body.append(add_cyl((hx, -0.15, 0), 0.50, 0.46, m_brass_dk, 6, rot=(0, math.pi / 2, 0)))
    join_as(body, "Brass_Body_Rear")

    # Part 1: Pins_And_Springs (5 key pins + 5 driver pins + 5 true 3D helical steel coil springs!)
    ps = []
    pin_hs = [0.68, 0.54, 0.72, 0.58, 0.66]
    for idx, px in enumerate([-1.2, -0.6, 0.0, 0.6, 1.2]):
        h = pin_hs[idx]
        ps.append(add_cyl((px, -0.04, 0), 0.13, h, m_gold, 18))
        ps.append(add_cyl((px, h / 2 + 0.24, 0), 0.13, 0.46, m_red if idx % 2 == 0 else m_green, 18))
        # True 3D helical coil spring built with bmesh tube
        c_data = bpy.data.curves.new(f"Spring_{idx}", type="CURVE")
        c_data.dimensions = "3D"
        c_data.bevel_depth = 0.022
        c_data.bevel_resolution = 3
        spl = c_data.splines.new("POLY")
        n_pts = 40
        spl.points.add(n_pts - 1)
        for pi in range(n_pts):
            f = pi / (n_pts - 1)
            ang = f * 5.0 * 2.0 * math.pi
            pt = to_b(px + math.cos(ang) * 0.10, h / 2 + 0.48 + f * 0.62, math.sin(ang) * 0.10)
            spl.points[pi].co = (pt.x, pt.y, pt.z, 1.0)
        so = bpy.data.objects.new(f"SpringObj_{idx}", c_data)
        bpy.context.collection.objects.link(so)
        bpy.ops.object.select_all(action="DESELECT")
        so.select_set(True)
        bpy.context.view_layer.objects.active = so
        bpy.ops.object.convert(target="MESH")
        so = bpy.context.active_object
        so.data.materials.append(m_steel)
        smooth(so)
        ps.append(so)
    join_as(ps, "Pins_And_Springs")

    # Part 2: Brass_Key (Sculpted beveled serrated key)
    k = [
        add_box((-0.15, -0.52, 0), (3.45, 0.24, 0.09), m_gold, bev=0.015),
        add_box((-1.95, -0.46, 0), (0.85, 0.85, 0.10), m_gold, bev=0.04),
    ]
    for kx, kh in [(-1.2, 0.22), (-0.6, 0.34), (0.0, 0.18), (0.6, 0.30), (1.2, 0.24)]:
        k.append(add_box((kx, -0.34 + kh / 2, 0), (0.28, kh, 0.085), m_gold, bev=0.012))
    join_as(k, "Brass_Key")

    # Part 3: Brass_Cover_Cutaway (Lift-open front brass cover plate)
    cov = add_box((0, 0.28, 0.34), (3.65, 2.35, 0.56), m_brass, bev=0.05)
    cov.name = "Brass_Cover_Cutaway"

    export_glb("physics-lock-kitabedah.glb")


if __name__ == "__main__":
    build_skyscraper()
    build_maritime()
    build_automotive()
    build_rail()
    build_physics_lock()
