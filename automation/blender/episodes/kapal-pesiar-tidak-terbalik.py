#!/usr/bin/env python3
"""
Native Blender 4.0+ Studio Animation Renderer — Episode 4:
"Kapal Pesiar Setinggi 18 Lantai, Kok Nggak Kebalik?" (kapal-pesiar-tidak-terbalik)

True Kita Bedah x Jared Owen 6-Scene Mechanical & Naval Cutaway Architecture:
  - Scene 0 (Stage A @ X=0):   18-deck luxury cruise ship in architectural ocean tank pitching in swells!
  - Scene 1 (Stage B @ X=45):  Roly-poly (Boneka Goyang) cutaway beside 18-deck ship X-ray showing airy upper cabins vs heavy lower hull!
  - Scene 2 (Stage C @ X=90):  Deep keel cutaway revealing twin 6-cyl marine diesel engines, yellow fuel bunkers & glowing cyan ballast tanks!
  - Scene 3 (Stage D @ X=135): Front transverse cross-section physics: hull tilts 22 deg -> Gravity (G) stays low, Buoyancy (B) shifts sideways -> Golden Righting Torque snaps hull upright!
  - Scene 4 (Stage E @ X=180): THE MONEY SHOT — Ultra-macro underwater cutaway of retractable safety-orange Hydraulic Fin Stabilizer swinging out, actuated by twin chrome/crimson rams, generating upward hydrodynamic lift against streamlines!
  - Scene 5 (Stage A @ X=0):   Heroic steady wide pull-back of 18-story cruise ship slicing calmly through ocean swells with golden keel counterweight glow!

Compatible with Blender 4.0, 4.2-4.5, and 5.0+ (guarded EEVEE/material/fcurves/media_type APIs).
"""
import argparse
import json
import math
import os
import sys
import time
import bpy
import bmesh
from mathutils import Vector, Euler


# ==============================================================================
# ARGUMENT PARSING
# ==============================================================================
def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--config", default="", help="Path to activeEpisode.json")
    p.add_argument("--out", default="/tmp/ep4-blender-3d.mp4", help="Output MP4 path")
    p.add_argument("--qa-stills", default="", help="If set, render 10 QA stills into this dir instead of full animation")
    p.add_argument("--start", type=int, default=0, help="Optional 1-indexed start frame override")
    p.add_argument("--end", type=int, default=0, help="Optional 1-indexed end frame override")
    p.add_argument("--fps", type=int, default=24, help="Target Blender render FPS")
    p.add_argument("--samples", type=int, default=1, help="EEVEE TAA render samples")
    p.add_argument("--res-pct", type=int, default=100, help="Resolution percentage")
    return p.parse_args(argv)


# ==============================================================================
# CROSS-VERSION BLENDER 4.0 - 5.0+ HELPERS
# ==============================================================================
def iter_id_fcurves(id_block):
    """Return fcurves across Blender 4.0-4.5 (action.fcurves) and Blender 5.0+ (slotted actions)."""
    ad = getattr(id_block, "animation_data", None)
    if not ad or not ad.action:
        return []
    act = ad.action
    if hasattr(act, "fcurves"):
        return list(act.fcurves)
    try:
        from bpy_extras import anim_utils
        slot = getattr(ad, "action_slot", None)
        if slot is not None:
            cb = anim_utils.action_get_channelbag_for_slot(act, slot)
            if cb is not None:
                return list(cb.fcurves)
    except Exception:
        pass
    out = []
    for layer in getattr(act, "layers", []):
        for strip in getattr(layer, "strips", []):
            for cb in getattr(strip, "channelbags", []):
                out.extend(cb.fcurves)
    return out


def kf(obj, data_path, frame, val=None, interp="BEZIER"):
    if val is not None:
        setattr(obj, data_path, val)
    obj.keyframe_insert(data_path=data_path, frame=frame)
    for fc in iter_id_fcurves(obj):
        if fc.data_path == data_path:
            for kp in fc.keyframe_points:
                if int(round(kp.co[0])) == frame:
                    kp.interpolation = interp


# ==============================================================================
# PROCEDURAL PBR MATERIAL LIBRARY (Kita Bedah x Jared Owen Maritime Studio Look)
# ==============================================================================
def build_materials():
    mats = {}

    def make_pbr(name, color, metallic=0.0, roughness=0.4, bump_scale=0.0, bump_strength=0.0,
                 bump_stretch=(1, 1, 1), emission=None, em_strength=0.0, alpha=1.0, coat=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Coat Weight" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission and em_strength > 0:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = em_strength
        if alpha < 0.999:
            bsdf.inputs["Alpha"].default_value = alpha
            if hasattr(m, "blend_method"):
                m.blend_method = "BLEND"
            if hasattr(m, "surface_render_method"):
                m.surface_render_method = "BLENDED"
            if hasattr(m, "shadow_method"):
                m.shadow_method = "NONE"

        if bump_scale > 0 and bump_strength > 0:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            mp = nt.nodes.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = bump_stretch
            ns = nt.nodes.new("ShaderNodeTexNoise")
            ns.inputs["Scale"].default_value = bump_scale
            ns.inputs["Detail"].default_value = 2.0
            ns.inputs["Roughness"].default_value = 0.55
            bp = nt.nodes.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump_strength
            bp.inputs["Distance"].default_value = 0.02
            nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
            nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
            nt.links.new(ns.outputs["Fac"], bp.inputs["Height"])
            nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

            mr = nt.nodes.new("ShaderNodeMapRange")
            mr.inputs["From Min"].default_value = 0.25
            mr.inputs["From Max"].default_value = 0.75
            mr.inputs["To Min"].default_value = max(0.05, roughness - 0.08)
            mr.inputs["To Max"].default_value = min(0.98, roughness + 0.08)
            nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
            nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

        mats[name] = m
        return m

    # Bright Architectural Drafting Paper Backdrop
    for m_name, col, rgh in [("Studio_Paper", (0.93, 0.93, 0.91), 0.82), ("Studio_GridLine", (0.76, 0.80, 0.85), 0.85)]:
        sm = make_pbr(m_name, col, metallic=0.0, roughness=rgh)
        if hasattr(sm, "shadow_method"):
            sm.shadow_method = "NONE"

    # Cruise Ship Marine Hull & Superstructure Paints
    make_pbr("Ship_White", (0.95, 0.96, 0.98), metallic=0.08, roughness=0.22, coat=0.55)
    make_pbr("Ship_White_Xray", (0.80, 0.92, 0.98), metallic=0.05, roughness=0.18, alpha=0.26, coat=0.4)
    make_pbr("Hull_Navy", (0.07, 0.16, 0.30), metallic=0.32, roughness=0.26, coat=0.45, bump_scale=22.0, bump_strength=0.03)
    make_pbr("Hull_Red", (0.68, 0.11, 0.10), metallic=0.28, roughness=0.30, coat=0.35, bump_scale=22.0, bump_strength=0.04)
    make_pbr("Hull_CutEdge", (0.20, 0.24, 0.30), metallic=0.65, roughness=0.40)
    make_pbr("Deck_Teak", (0.62, 0.42, 0.22), metallic=0.0, roughness=0.52, bump_scale=24.0, bump_strength=0.05, bump_stretch=(1, 10, 1))
    make_pbr("Glass_Blue", (0.12, 0.28, 0.44), metallic=0.35, roughness=0.08, coat=0.90)
    make_pbr("Pool_Water", (0.08, 0.72, 0.92), metallic=0.05, roughness=0.10, emission=(0.06, 0.65, 0.88), em_strength=0.7)

    # Ocean Water Cross-Section & Foam
    make_pbr("Ocean_Water", (0.05, 0.46, 0.68), metallic=0.06, roughness=0.10, alpha=0.42, coat=0.75)
    make_pbr("Ocean_Deep", (0.03, 0.24, 0.44), metallic=0.05, roughness=0.18, alpha=0.62)
    make_pbr("Ocean_Foam", (0.94, 0.98, 1.0), metallic=0.0, roughness=0.45, emission=(0.88, 0.96, 1.0), em_strength=0.4)

    # Engineering Machinery & Metals
    make_pbr("Brushed_Steel", (0.76, 0.80, 0.85), metallic=0.90, roughness=0.22, bump_scale=34.0, bump_strength=0.035)
    make_pbr("Chrome_Rod", (0.90, 0.93, 0.96), metallic=0.96, roughness=0.10)
    make_pbr("Forged_Iron", (0.18, 0.22, 0.28), metallic=0.80, roughness=0.40, bump_scale=26.0, bump_strength=0.09)
    make_pbr("Steel_Dark", (0.26, 0.31, 0.38), metallic=0.84, roughness=0.32, bump_scale=24.0, bump_strength=0.05)
    make_pbr("Machined_Brass", (0.92, 0.70, 0.20), metallic=0.92, roughness=0.22)

    # Signature Kita Bedah Accents
    make_pbr("Safety_Crimson", (0.86, 0.12, 0.12), metallic=0.42, roughness=0.22, coat=0.55)
    make_pbr("Safety_Orange", (0.98, 0.44, 0.04), metallic=0.52, roughness=0.22, coat=0.50, bump_scale=28.0, bump_strength=0.03)
    make_pbr("Safety_Yellow", (0.96, 0.74, 0.05), metallic=0.38, roughness=0.25, coat=0.40)

    # Glowing HDR Indicators (Physics Vectors, Ballast Tanks, Hydrodynamic Streamlines!)
    make_pbr("Ballast_Cyan", (0.06, 0.74, 0.96), metallic=0.05, roughness=0.12, emission=(0.06, 0.72, 0.98), em_strength=2.0, alpha=0.82)
    make_pbr("Glow_Gravity", (0.98, 0.14, 0.10), metallic=0.15, roughness=0.20, emission=(1.0, 0.16, 0.08), em_strength=3.2)
    make_pbr("Glow_Buoyancy", (0.08, 0.84, 1.0), metallic=0.15, roughness=0.20, emission=(0.08, 0.82, 1.0), em_strength=3.4)
    make_pbr("Glow_Torque", (1.0, 0.76, 0.05), metallic=0.20, roughness=0.20, emission=(1.0, 0.72, 0.04), em_strength=3.6)
    make_pbr("Glow_Stream", (0.24, 0.92, 1.0), metallic=0.0, roughness=0.18, emission=(0.20, 0.88, 1.0), em_strength=3.8, alpha=0.85)
    make_pbr("Glow_Gold", (1.0, 0.78, 0.14), metallic=0.65, roughness=0.22, emission=(1.0, 0.72, 0.08), em_strength=2.6)
    make_pbr("Air_Zone", (0.55, 0.86, 1.0), metallic=0.0, roughness=0.2, emission=(0.45, 0.82, 1.0), em_strength=1.1, alpha=0.22)

    return mats


# ==============================================================================
# CLEAN MESH & CAD HELPERS
# ==============================================================================
def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_bevel(obj, width=0.014, segments=2):
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(32)
    return m


def link_parent(obj, parent):
    if parent is not None:
        obj.parent = parent


def make_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    link_parent(e, parent)
    return e


def add_box(name, loc, dims, mat, rot=(0, 0, 0), bev=0.012, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bev > 0:
        add_bevel(o, bev, 2)
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_cyl(name, loc, r, h, mat, verts=28, rot=(0, 0, 0), bev=0.006, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bev > 0:
        add_bevel(o, bev, 2)
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_sphere(name, loc, r, mat, scale=(1, 1, 1), segs=28, rings=16, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_extruded_xz(name, pts_2d, depth_y, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.010, parent=None):
    """Extrude a 2D polygon in XZ plane along Y (-depth_y/2 .. +depth_y/2)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    vf = [bm.verts.new((x, -depth_y / 2.0, z)) for (x, z) in pts_2d]
    vb = [bm.verts.new((x, depth_y / 2.0, z)) for (x, z) in pts_2d]
    n = len(pts_2d)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((vf[i], vf[ni], vb[ni], vb[i]))
    bm.faces.new(reversed(vf))
    bm.faces.new(vb)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bev > 0:
        add_bevel(obj, bev, 2)
    set_smooth(obj)
    link_parent(obj, parent)
    return obj


def add_extruded_xy(name, pts_2d, height_z, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.012, parent=None):
    """Extrude a 2D polygon in XY plane along Z (-height_z/2 .. +height_z/2)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    vb = [bm.verts.new((x, y, -height_z / 2.0)) for (x, y) in pts_2d]
    vt = [bm.verts.new((x, y, height_z / 2.0)) for (x, y) in pts_2d]
    n = len(pts_2d)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((vb[i], vb[ni], vt[ni], vt[i]))
    bm.faces.new(reversed(vb))
    bm.faces.new(vt)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bev > 0:
        add_bevel(obj, bev, 2)
    set_smooth(obj)
    link_parent(obj, parent)
    return obj


def add_3d_arrow(name, loc, length, shaft_r, mat, rot=(0, 0, 0), parent=None):
    """Crisp sculpted 3D force arrow pointing along +Z locally."""
    g = make_empty(name, loc, parent)
    g.rotation_euler = rot
    shaft_len = length * 0.62
    head_len = length * 0.38
    add_cyl(f"{name}_shaft", (0, 0, shaft_len / 2.0), shaft_r, shaft_len, mat, verts=18, bev=0.005, parent=g)
    bpy.ops.mesh.primitive_cone_add(
        vertices=22, radius1=shaft_r * 2.15, radius2=0.004, depth=head_len,
        location=(0, 0, shaft_len + head_len / 2.0)
    )
    cone = bpy.context.active_object
    cone.name = f"{name}_head"
    cone.data.materials.append(mat)
    set_smooth(cone)
    link_parent(cone, g)
    return g


def add_curved_torque_arrow(name, loc, radius, tube_r, mat, start_deg=25, end_deg=155, parent=None):
    """3D curved arc torque arrow in XZ plane showing rotational righting moment!"""
    g = make_empty(name, loc, parent)
    c_data = bpy.data.curves.new(f"{name}_arc", type="CURVE")
    c_data.dimensions = "3D"
    c_data.bevel_depth = tube_r
    c_data.bevel_resolution = 3
    spl = c_data.splines.new("POLY")
    segs = 22
    spl.points.add(segs - 1)
    a0, a1 = math.radians(start_deg), math.radians(end_deg)
    for i in range(segs):
        a = a0 + (a1 - a0) * (i / (segs - 1))
        spl.points[i].co = (math.cos(a) * radius, 0.0, math.sin(a) * radius, 1.0)
    arc = bpy.data.objects.new(f"{name}_arc", c_data)
    bpy.context.collection.objects.link(arc)
    bpy.ops.object.select_all(action="DESELECT")
    arc.select_set(True)
    bpy.context.view_layer.objects.active = arc
    bpy.ops.object.convert(target="MESH")
    arc = bpy.context.active_object
    arc.data.materials.append(mat)
    set_smooth(arc)
    link_parent(arc, g)

    # Arrowhead tangent at end_deg!
    ex, ez = math.cos(a1) * radius, math.sin(a1) * radius
    tx, tz = -math.sin(a1), math.cos(a1)
    q = Vector((tx, 0.0, tz)).to_track_quat("Z", "Y").to_euler()
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=tube_r * 2.35, radius2=0.005, depth=tube_r * 4.5, location=(ex, 0.0, ez), rotation=q)
    hd = bpy.context.active_object
    hd.name = f"{name}_head"
    hd.data.materials.append(mat)
    set_smooth(hd)
    link_parent(hd, g)
    return g


def add_studio_backdrop(stage_name, cx, z_floor, mats, size=28.0):
    """Bright Kita Bedah architectural drafting-paper floor + clean cyclorama wall."""
    root = make_empty(f"{stage_name}_Studio", (cx, 0, 0))
    add_box(f"{stage_name}_Floor", (0, 2.0, z_floor - 0.05), (size, size, 0.1), mats["Studio_Paper"], bev=0.0, parent=root)
    add_box(f"{stage_name}_BackWall", (0, 12.0, z_floor + 9.5), (size, 0.15, 24.0), mats["Studio_Paper"], bev=0.0, parent=root)
    for i in range(-6, 7):
        add_box(f"{stage_name}_GX_{i}", (i * 1.6, 1.0, z_floor + 0.003), (0.016, 16.0, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
        add_box(f"{stage_name}_GY_{i}", (0, i * 1.6, z_floor + 0.003), (16.0, 0.016, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
    return root


# ==============================================================================
# TRAVELING 3-POINT STUDIO LIGHT RIG (1 shadow-casting Key -> ultra-fast EEVEE!)
# ==============================================================================
def build_traveling_light_rig(bf):
    rig = make_empty("Studio_LightRig", (0, 0, 0))

    bpy.ops.object.light_add(type="AREA", location=(6.0, -7.2, 7.5))
    k = bpy.context.active_object
    k.name = "Studio_KeyLight"
    k.data.energy = 1350
    k.data.size = 5.5
    k.data.color = (1.0, 0.98, 0.95)
    k.data.use_shadow = True
    k.rotation_euler = (Vector((0, 0, 0.5)) - k.location).to_track_quat("-Z", "Y").to_euler()
    k.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(-6.2, -5.2, 3.8))
    f = bpy.context.active_object
    f.name = "Studio_FillLight"
    f.data.energy = 520
    f.data.size = 6.0
    f.data.color = (0.86, 0.95, 1.0)
    f.data.use_shadow = False
    f.rotation_euler = (Vector((0, 0, 0.3)) - f.location).to_track_quat("-Z", "Y").to_euler()
    f.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(0.0, 6.2, 5.2))
    r = bpy.context.active_object
    r.name = "Studio_RimLight"
    r.data.energy = 620
    r.data.size = 5.5
    r.data.color = (0.90, 0.97, 1.0)
    r.data.use_shadow = False
    r.rotation_euler = (Vector((0, 0, 0.3)) - r.location).to_track_quat("-Z", "Y").to_euler()
    r.parent = rig

    stages = [
        (bf[0] + 1, Vector((0.0, 0.0, 1.0))),
        (bf[1] + 1, Vector((45.0, 0.0, 0.5))),
        (bf[2] + 1, Vector((90.0, 0.0, 0.2))),
        (bf[3] + 1, Vector((135.0, 0.0, 0.4))),
        (bf[4] + 1, Vector((180.0, 0.0, 0.3))),
        (bf[5] + 1, Vector((0.0, 0.0, 1.0))),
    ]
    for fr, pos in stages:
        kf(rig, "location", fr, pos, "CONSTANT")
    return rig


# ==============================================================================
# STAGE A (X = 0): 18-DECK LUXURY CRUISE SHIP IN ARCHITECTURAL OCEAN TANK
# Used by Scene 0 (Towering 18-Story Hook + Swell) AND Scene 5 (Steady Closing)
# ==============================================================================
def build_stage_a_ship_hero(mats, bf):
    cx = 0.0
    root = make_empty("StageA_CruiseHero", (cx, 0, 0))
    add_studio_backdrop("StageA", cx, -3.2, mats, size=34.0)

    # Architectural Cross-Section Ocean Water Tank (clean translucent turquoise slab!)
    tank = make_empty("StageA_OceanTank", (0, 0, -1.55), root)
    add_box("A_WaterBody", (0, 0.4, -0.35), (15.0, 6.2, 2.55), mats["Ocean_Water"], bev=0.02, parent=tank)
    add_box("A_WaterBase", (0, 0.4, -1.60), (15.2, 6.4, 0.12), mats["Forged_Iron"], bev=0.01, parent=tank)
    # Smooth ocean swell ripples running cleanly along the front/back waterline (no boxy cross-bars!)
    waves = make_empty("A_Waves", (0, 0, 0.92), tank)
    for wi, wy in enumerate((-2.0, -1.25, 1.35, 2.25)):
        add_cyl(f"A_WaveSwell_{wi}", (0, wy, -0.04), 0.16, 14.4, mats["Ocean_Water"],
                verts=16, rot=(0, math.pi / 2, 0), bev=0.0, parent=waves)
        if wi in (0, 1):
            add_box(f"A_WaveFoam_{wi}", (-0.8 + wi * 1.4, wy, 0.08), (5.2, 0.12, 0.03), mats["Ocean_Foam"], bev=0.008, parent=waves)

    # 18-DECK LUXURY CRUISE SHIP HERO ASSEMBLY (pivots cleanly at waterline roll center Z = -0.35!)
    ship = make_empty("StageA_Ship", (0, 0.0, -0.35), root)

    # Tapered Ship Planform Polygon (X = -3.8 stern .. +4.4 bow, Y = -1.15 .. +1.15)
    hull_pts = [
        (-3.65, -1.05), (1.85, -1.08), (3.15, -0.78), (4.25, 0.0),
        (3.15, 0.78), (1.85, 1.08), (-3.65, 1.05), (-3.95, 0.72), (-3.95, -0.72),
    ]
    # Red Anti-Fouling Submerged Lower Hull + Bulbous Bow + Glowing Golden Keel Indicator (Scene 5!)
    add_extruded_xy("A_HullRed", hull_pts, 0.76, mats["Hull_Red"], loc=(0, 0, -0.44), bev=0.02, parent=ship)
    add_sphere("A_BulbousBow", (4.18, 0, -0.58), 0.34, mats["Hull_Red"], scale=(1.55, 0.75, 0.75), parent=ship)
    keel_glow = add_box("A_KeelBallastGlow", (-0.1, 0, -0.68), (5.8, 1.65, 0.26), mats["Glow_Gold"], bev=0.04, parent=ship)

    # Navy Blue Upper Hull (Waterline to Deck 4) + Crisp White Stripe
    add_extruded_xy("A_HullNavy", hull_pts, 0.68, mats["Hull_Navy"], loc=(0, 0, 0.26), bev=0.02, parent=ship)
    add_box("A_WaterlineStripe", (0.05, 0, -0.06), (7.6, 2.20, 0.07), mats["Ship_White"], bev=0.005, parent=ship)

    # 14 Stacked Towering White Balcony Superstructure Decks (Total = 18 Decks Tall!)
    # Each tier steps inward slightly like an Icon/Oasis-class mega cruise ship!
    deck_tiers = [
        # (z_center, x_len, x_off, y_width, h)
        (0.84, 7.1, -0.15, 2.08, 0.46),
        (1.30, 6.7, -0.22, 2.04, 0.46),
        (1.76, 6.3, -0.28, 2.00, 0.46),
        (2.22, 5.9, -0.32, 1.94, 0.46),
        (2.68, 5.5, -0.34, 1.88, 0.46),
        (3.14, 5.0, -0.30, 1.82, 0.44),
        (3.56, 4.4, -0.20, 1.72, 0.40),
    ]
    for di, (zc, xl, xo, yw, dh) in enumerate(deck_tiers):
        # White balcony deck slab
        add_box(f"A_DeckSlab_{di}", (xo, 0, zc), (xl, yw, dh), mats["Ship_White"], bev=0.015, parent=ship)
        # Recessed dark blue balcony glass strip wrapping front & sides!
        add_box(f"A_DeckGlass_{di}", (xo, 0, zc + 0.03), (xl + 0.03, yw + 0.03, dh * 0.46), mats["Glass_Blue"], bev=0.005, parent=ship)
        # Crisp white horizontal deck divider balcony lip
        add_box(f"A_DeckLip_{di}", (xo, 0, zc - dh * 0.42), (xl + 0.08, yw + 0.08, 0.055), mats["Ship_White"], bev=0.005, parent=ship)

    # Command Bridge Wing jutting forward with panoramic blue glass!
    add_box("A_Bridge", (2.15, 0, 2.48), (0.85, 2.55, 0.34), mats["Ship_White"], bev=0.02, parent=ship)
    add_box("A_BridgeGlass", (2.52, 0, 2.50), (0.18, 2.42, 0.16), mats["Glass_Blue"], bev=0.005, parent=ship)

    # Top Sun Deck (Deck 18): Teak Deck + Glowing Turquoise Swimming Pool + Iconic Crimson/Navy Funnel + Radar Mast!
    add_box("A_SunDeckTeak", (-0.20, 0, 3.78), (4.2, 1.56, 0.06), mats["Deck_Teak"], bev=0.006, parent=ship)
    add_box("A_Pool", (0.55, 0, 3.82), (1.35, 0.72, 0.05), mats["Pool_Water"], bev=0.01, parent=ship)
    # Iconic Sculpted Swept-Back Funnel Smokestack
    fun_pts = [(-1.85, 3.76), (-0.70, 3.76), (-1.15, 4.92), (-2.05, 4.92)]
    add_extruded_xz("A_FunnelMain", fun_pts, 0.78, mats["Safety_Crimson"], bev=0.025, parent=ship)
    add_box("A_FunnelCap", (-1.62, 0, 4.98), (0.98, 0.84, 0.14), mats["Hull_Navy"], bev=0.015, parent=ship)
    add_cyl("A_RadarMast", (1.35, 0, 4.32), 0.05, 1.05, mats["Brushed_Steel"], verts=14, parent=ship)
    add_box("A_RadarBar", (1.35, 0, 4.78), (0.12, 0.85, 0.06), mats["Ship_White"], bev=0.005, parent=ship)

    # Bright Safety-Orange Lifeboats lined up along Deck 5 Promenade!
    for lbi in range(5):
        lx = -2.2 + lbi * 1.05
        for side in (-1, 1):
            add_box(f"A_Lifeboat_{lbi}_{side}", (lx, side * 1.04, 0.78), (0.72, 0.22, 0.22), mats["Safety_Orange"], bev=0.04, parent=ship)

    # Underwater Twin Retractable Stabilizer Fin Hints visible through translucent ocean tank!
    for side in (-1, 1):
        add_box(f"A_SubFin_{side}", (0.15, side * 1.38, -0.58), (0.62, 0.78, 0.09), mats["Safety_Orange"], bev=0.02, parent=ship)

    # ---- ANIMATION SCENE 0 (bf[0]+1 .. bf[1]): Dramatic Ocean Swells Rocking Towering Ship! ----
    f0_s, f0_e = bf[0] + 1, bf[1]
    dur0 = max(24, f0_e - f0_s)
    kf(ship, "rotation_euler", f0_s, Euler((0.06, 0.0, 0.0)), "BEZIER")
    kf(ship, "rotation_euler", f0_s + int(dur0 * 0.28), Euler((-0.24, 0.04, 0.0)), "BEZIER")
    kf(ship, "rotation_euler", f0_s + int(dur0 * 0.62), Euler((0.22, -0.03, 0.0)), "BEZIER")
    kf(ship, "rotation_euler", f0_e, Euler((-0.14, 0.02, 0.0)), "BEZIER")
    kf(ship, "location", f0_s, Vector((0, 0, -0.35)), "BEZIER")
    kf(ship, "location", f0_s + int(dur0 * 0.45), Vector((0, 0, -0.18)), "BEZIER")
    kf(ship, "location", f0_e, Vector((0, 0, -0.38)), "BEZIER")

    kf(waves, "location", f0_s, Vector((-0.8, 0, 0.92)), "LINEAR")
    kf(waves, "location", f0_e, Vector((0.8, 0, 0.92)), "LINEAR")
    kf(keel_glow, "scale", f0_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # ---- ANIMATION SCENE 5 (bf[5]+1 .. bf[6]): Rock-Steady Majestic Closing + Golden Keel Glow! ----
    f5_s, f5_e = bf[5] + 1, bf[6]
    dur5 = max(24, f5_e - f5_s)
    kf(ship, "rotation_euler", f5_s, Euler((0.03, 0.0, 0.0)), "CONSTANT")
    kf(ship, "rotation_euler", f5_s + int(dur5 * 0.5), Euler((-0.025, 0.0, 0.0)), "BEZIER")
    kf(ship, "rotation_euler", f5_e, Euler((0.015, 0.0, 0.0)), "BEZIER")
    kf(ship, "location", f5_s, Vector((-0.25, 0, -0.32)), "CONSTANT")
    kf(ship, "location", f5_e, Vector((0.35, 0, -0.32)), "BEZIER")

    kf(waves, "location", f5_s, Vector((0.6, 0, 0.92)), "CONSTANT")
    kf(waves, "location", f5_e, Vector((-0.9, 0, 0.92)), "LINEAR")

    kf(keel_glow, "scale", f5_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(keel_glow, "scale", f5_s + 8, Vector((1.05, 1.05, 1.15)), "BEZIER")
    kf(keel_glow, "scale", f5_e, Vector((1.12, 1.12, 1.25)), "BEZIER")


# ==============================================================================
# STAGE B (X = 45): BONEKA GOYANG (WEEBLE TOY) VS 18-DECK SHIP CROSS-SECTION
# Scene 1: Proves airy lightweight upper cabins vs ultra-heavy weighted bottom!
# ==============================================================================
def build_stage_b_weeble_comparison(mats, bf):
    cx = 45.0
    root = make_empty("StageB_Weeble", (cx, 0, 0))
    add_studio_backdrop("StageB", cx, -2.2, mats, size=26.0)

    # Clean Architectural Pedestal Base
    add_box("B_Pedestal", (0, 0, -2.05), (7.6, 3.2, 0.30), mats["Forged_Iron"], bev=0.02, parent=root)

    # LEFT: CUTAWAY ROLY-POLY / BONEKA GOYANG TOY (Pivots at rounded bottom Z = -1.85!)
    weeble = make_empty("B_WeebleToy", (-1.75, 0.0, -1.85), root)
    # Hollow Upper Light Shell (back hemisphere so cutaway faces camera -Y!)
    add_sphere("B_WeebleUpper", (0, 0.18, 1.55), 0.98, mats["Ship_White_Xray"], scale=(0.95, 0.72, 1.38), parent=weeble)
    add_sphere("B_WeebleAirCore", (0, 0.05, 1.62), 0.68, mats["Air_Zone"], scale=(0.88, 0.60, 1.15), parent=weeble)
    # Iconic Cute Crimson Band & Toy Head Cap!
    add_cyl("B_WeebleCollar", (0, 0, 2.38), 0.62, 0.18, mats["Safety_Crimson"], verts=28, parent=weeble)
    add_sphere("B_WeebleHead", (0, 0, 2.82), 0.52, mats["Safety_Yellow"], parent=weeble)
    # MASSIVE Forged-Iron + Gold-Trimmed Heavy Hemisphere Weight at the Base!
    add_sphere("B_WeebleWeight", (0, 0, 0.58), 0.96, mats["Forged_Iron"], scale=(1.02, 0.95, 0.62), parent=weeble)
    add_cyl("B_WeebleWeightRim", (0, 0, 0.62), 0.99, 0.14, mats["Glow_Gold"], verts=32, parent=weeble)

    # RIGHT: 18-DECK CRUISE SHIP TRANSVERSE CROSS-SECTION (Pivots at keel Z = -1.85!)
    ship_cs = make_empty("B_ShipCrossSection", (1.65, 0.0, -1.85), root)
    # Heavy Dark-Red / Forged Lower Hull Keel Base
    keel_pts = [(-1.25, 1.05), (1.25, 1.05), (1.02, 0.12), (0.62, 0.0), (-0.62, 0.0), (-1.02, 0.12)]
    add_extruded_xz("B_ShipKeel", keel_pts, 1.75, mats["Hull_Red"], bev=0.02, parent=ship_cs)
    add_box("B_ShipHeavyCore", (0, -0.02, 0.42), (1.68, 1.82, 0.62), mats["Forged_Iron"], bev=0.02, parent=ship_cs)
    add_box("B_ShipHeavyGlow", (0, -0.04, 0.35), (1.42, 1.86, 0.24), mats["Glow_Gold"], bev=0.01, parent=ship_cs)

    # Hollow Airy Upper 14-Deck Superstructure Frame (Open Front X-Ray Showing Empty Cabin Grid!)
    add_box("B_ShipBackWall", (0, 0.72, 2.38), (2.28, 0.12, 2.66), mats["Ship_White"], bev=0.01, parent=ship_cs)
    for side in (-1, 1):
        add_box(f"B_ShipSideWall_{side}", (side * 1.10, 0.0, 2.38), (0.10, 1.50, 2.66), mats["Ship_White"], bev=0.01, parent=ship_cs)
    # Thin Lightweight Horizontal Cabin Deck Floors + Airy Cyan Interior Glow!
    for fi in range(8):
        fz = 1.18 + fi * 0.34
        add_box(f"B_CabinFloor_{fi}", (0, 0.02, fz), (2.15, 1.44, 0.045), mats["Ship_White"], bev=0.004, parent=ship_cs)
        # Tiny vertical cabin room partitions showing hollow airy rooms!
        for px in (-0.52, 0.0, 0.52):
            add_box(f"B_CabinDiv_{fi}_{px}", (px, 0.06, fz + 0.16), (0.03, 1.28, 0.28), mats["Brushed_Steel"], bev=0.002, parent=ship_cs)
    add_box("B_ShipAirVolume", (0, 0.0, 2.42), (2.05, 1.32, 2.45), mats["Air_Zone"], bev=0.02, parent=ship_cs)
    # Front Exterior Translucent Shell Panel that slides upward/away to reveal airy cabins!
    front_peel = add_box("B_ShipFrontSkin", (0, -0.78, 2.38), (2.30, 0.08, 2.68), mats["Ship_White"], bev=0.015, parent=ship_cs)
    # Mini Iconic Funnel on Top
    add_box("B_MiniFunnel", (0, 0.1, 3.96), (0.58, 0.58, 0.52), mats["Safety_Crimson"], bev=0.02, parent=ship_cs)

    # ---- ANIMATION SCENE 1 (bf[1]+1 .. bf[2]): Synchronous Rocking + Front Skin Peels Open! ----
    f1_s, f1_e = bf[1] + 1, bf[2]
    dur1 = max(24, f1_e - f1_s)
    f_peel_s = f1_s + int(dur1 * 0.25)
    f_peel_e = f1_s + int(dur1 * 0.52)

    # Weeble rocks playfully 32 deg -> -24 deg -> 14 deg -> 0 deg (self-righting!)
    for obj, amp in [(weeble, 0.52), (ship_cs, 0.28)]:
        kf(obj, "rotation_euler", f1_s, Euler((0, 0.0, 0)), "BEZIER")
        kf(obj, "rotation_euler", f1_s + int(dur1 * 0.22), Euler((0, amp, 0)), "BEZIER")
        kf(obj, "rotation_euler", f1_s + int(dur1 * 0.50), Euler((0, -amp * 0.78, 0)), "BEZIER")
        kf(obj, "rotation_euler", f1_s + int(dur1 * 0.76), Euler((0, amp * 0.42, 0)), "BEZIER")
        kf(obj, "rotation_euler", f1_e, Euler((0, 0.0, 0)), "BEZIER")

    # Front white shell glides smoothly away to expose hollow lightweight cabins!
    kf(front_peel, "location", f1_s, Vector((0, -0.78, 2.38)), "BEZIER")
    kf(front_peel, "location", f_peel_s, Vector((0, -0.78, 2.38)), "BEZIER")
    kf(front_peel, "location", f_peel_e, Vector((0, -0.78, 6.2)), "BEZIER")
    kf(front_peel, "scale", f_peel_e - 1, Vector((1, 1, 1)), "CONSTANT")
    kf(front_peel, "scale", f_peel_e, Vector((0.001, 0.001, 0.001)), "CONSTANT")


# ==============================================================================
# STAGE C (X = 90): DEEP SUBMERGED KEEL CUTAWAY — DIESEL ENGINES, FUEL & BALLAST!
# Scene 2: Heavy machinery & ballast tanks stacked right on the bottom keel floor!
# ==============================================================================
def build_stage_c_keel_machinery(mats, bf):
    cx = 90.0
    root = make_empty("StageC_KeelMachinery", (cx, 0, 0))
    add_studio_backdrop("StageC", cx, -2.5, mats, size=26.0)

    # Outer Waterline Context Band (shows this entire bay is BELOW sea level!)
    add_box("C_WaterlinePlane", (0, 0.8, 1.35), (9.5, 4.0, 0.08), mats["Ocean_Water"], bev=0.0, parent=root)

    # Massive Forged Steel Lower Hull Shell (Open Cutaway Facing Camera -Y!)
    hull_shell = make_empty("C_HullShell", (0, 0, 0), root)
    add_box("C_HullBack", (0, 1.45, 0.0), (5.8, 0.18, 3.6), mats["Hull_Red"], bev=0.02, parent=hull_shell)
    add_box("C_KeelFloor", (0, 0.15, -1.72), (5.8, 2.75, 0.24), mats["Forged_Iron"], bev=0.02, parent=hull_shell)
    add_box("C_MidDeck", (0, 0.15, -0.45), (5.6, 2.55, 0.14), mats["Steel_Dark"], bev=0.01, parent=hull_shell)
    add_box("C_TopDeck", (0, 0.15, 1.75), (5.9, 2.75, 0.18), mats["Hull_Navy"], bev=0.02, parent=hull_shell)
    for side in (-1, 1):
        add_box(f"C_Bulkhead_{side}", (side * 2.86, 0.15, 0.0), (0.18, 2.75, 3.6), mats["Hull_Red"], bev=0.02, parent=hull_shell)
    # Front Red Hull Plate that slides smoothly down/out at start of Scene 2!
    front_plate = add_box("C_FrontHullCover", (0, -1.24, 0.0), (5.8, 0.12, 3.6), mats["Hull_Red"], bev=0.02, parent=hull_shell)

    # 1) LEFT-CENTER BAY (Z = -0.35..+1.35): GIANT 6-CYLINDER MARINE DIESEL ENGINE!
    eng = make_empty("C_MarineEngine", (-1.18, 0.05, 0.35), root)
    add_box("C_EngBlock", (0, 0, -0.15), (2.25, 1.15, 0.92), mats["Forged_Iron"], bev=0.02, parent=eng)
    add_box("C_EngSump", (0, 0, -0.68), (2.35, 1.25, 0.20), mats["Steel_Dark"], bev=0.015, parent=eng)
    # 6 Iconic Crimson Engine Cylinder Heads + Exhaust Manifold + Chrome Turbo!
    for ci in range(6):
        cx_i = -0.85 + ci * 0.34
        add_box(f"C_CylHead_{ci}", (cx_i, 0, 0.56), (0.26, 0.92, 0.52), mats["Safety_Crimson"], bev=0.015, parent=eng)
        add_cyl(f"C_ValveCap_{ci}", (cx_i, 0, 0.88), 0.10, 0.14, mats["Brushed_Steel"], verts=16, parent=eng)
    add_cyl("C_ExhaustPipe", (0, -0.58, 0.62), 0.13, 2.35, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=eng)
    add_cyl("C_Turbo", (1.18, -0.35, 0.62), 0.24, 0.32, mats["Safety_Orange"], rot=(0, math.pi / 2, 0), parent=eng)
    # Rotating Brass Flywheel at right end of engine!
    flywheel = add_cyl("C_Flywheel", (1.22, 0, -0.15), 0.48, 0.16, mats["Machined_Brass"], verts=28, rot=(0, math.pi / 2, 0), parent=eng)

    # 2) RIGHT BAY (Z = -0.35..+1.30): HEAVY SAFETY-YELLOW MARINE FUEL BUNKERS!
    fuel = make_empty("C_FuelTanks", (1.52, 0.10, 0.42), root)
    for fi, fy in enumerate((-0.42, 0.42)):
        add_box(f"C_FuelTank_{fi}", (0, fy, 0.0), (1.75, 0.72, 1.48), mats["Safety_Yellow"], bev=0.025, parent=fuel)
        # Heavy dark steel reinforcement ribs
        for rz in (-0.42, 0.0, 0.42):
            add_box(f"C_FuelRib_{fi}_{rz}", (0, fy - 0.37, rz), (1.78, 0.06, 0.08), mats["Forged_Iron"], bev=0.005, parent=fuel)
    add_cyl("C_FuelManifold", (0, -0.82, 0.45), 0.08, 1.45, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=fuel)

    # 3) LOWEST DOUBLE-BOTTOM KEEL BAY (Z = -1.60..-0.52): 4 GIANT GLOWING CYAN BALLAST WATER TANKS!
    ballast_fills = []
    for bi in range(4):
        bx = -1.95 + bi * 1.30
        # Steel ribbed tank cage
        add_box(f"C_BallastFrame_{bi}", (bx, 0.15, -1.08), (1.16, 2.20, 0.98), mats["Steel_Dark"], bev=0.015, parent=root)
        # Glowing cyan seawater inside each ballast chamber (animates filling UP!)
        bfill = add_box(f"C_BallastWater_{bi}", (bx, -0.02, -1.08), (1.04, 2.28, 0.86), mats["Ballast_Cyan"], bev=0.015, parent=root)
        ballast_fills.append(bfill)

    # ---- ANIMATION SCENE 2 (bf[2]+1 .. bf[3]): Cover Opens -> Flywheel Spins -> Ballast Tanks Fill! ----
    f2_s, f2_e = bf[2] + 1, bf[3]
    dur2 = max(24, f2_e - f2_s)
    f_open = f2_s + int(dur2 * 0.18)

    kf(front_plate, "location", f2_s, Vector((0, -1.24, 0.0)), "BEZIER")
    kf(front_plate, "location", f_open, Vector((0, -1.24, -4.6)), "BEZIER")
    kf(front_plate, "scale", f_open - 1, Vector((1, 1, 1)), "CONSTANT")
    kf(front_plate, "scale", f_open, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    kf(flywheel, "rotation_euler", f2_s, Euler((0, math.pi / 2, 0)), "LINEAR")
    kf(flywheel, "rotation_euler", f2_e, Euler((0, math.pi / 2, math.tau * 3.5)), "LINEAR")

    for bi, bfill in enumerate(ballast_fills):
        fs = f2_s + int(dur2 * (0.28 + bi * 0.08))
        fe = fs + int(dur2 * 0.25)
        kf(bfill, "scale", f2_s, Vector((1.0, 1.0, 0.25)), "CONSTANT")
        kf(bfill, "scale", fs, Vector((1.0, 1.0, 0.25)), "BEZIER")
        kf(bfill, "scale", fe, Vector((1.0, 1.0, 1.0)), "BEZIER")


# ==============================================================================
# STAGE D (X = 135): RIGHTING MOMENT PHYSICS (CENTER OF GRAVITY G vs BUOYANCY B!)
# Scene 3: Wave tilts hull 22 deg -> Buoyancy B shifts sideways -> Golden Torque snaps hull upright!
# ==============================================================================
def build_stage_d_righting_physics(mats, bf):
    cx = 135.0
    root = make_empty("StageD_RightingPhysics", (cx, 0, 0))
    add_studio_backdrop("StageD", cx, -2.8, mats, size=26.0)

    # Clean Translucent Ocean Tank Cross-Section!
    add_box("D_WaterSlice", (0, 0.2, -1.35), (9.0, 2.8, 2.75), mats["Ocean_Water"], bev=0.02, parent=root)
    # Subtle Ocean Wave Swell rolling behind the ship cross-section (never blocks G/B markers in front!)
    wave_push = add_cyl("D_WaveSwell", (-3.4, 0.72, -0.05), 0.34, 1.4, mats["Ocean_Water"], verts=20, rot=(math.pi / 2, 0, 0), bev=0.0, parent=root)

    # FRONT TRANSVERSE CROSS-SECTION OF THE CRUISE SHIP (Pivots cleanly around Centerline Waterline Z = 0.0!)
    hull = make_empty("D_ShipCross", (0, 0.0, 0.0), root)
    # Red Submerged Hull + Navy Waterline + White Upper Deck Profile
    hull_pts = [
        (-1.45, 0.45), (1.45, 0.45), (1.28, -0.68), (0.85, -1.05),
        (-0.85, -1.05), (-1.28, -0.68),
    ]
    add_extruded_xz("D_HullLower", hull_pts, 1.65, mats["Hull_Red"], bev=0.02, parent=hull)
    add_box("D_HullNavyBand", (0, 0, 0.66), (2.94, 1.68, 0.44), mats["Hull_Navy"], bev=0.015, parent=hull)
    # Stacked White Superstructure Tiers (Crisp silhouette of 18 decks!)
    for ti, (w, zc) in enumerate([(2.76, 1.12), (2.56, 1.56), (2.34, 1.98), (2.06, 2.38)]):
        add_box(f"D_Deck_{ti}", (0, 0, zc), (w, 1.56, 0.40), mats["Ship_White"], bev=0.012, parent=hull)
        add_box(f"D_Glass_{ti}", (0, -0.79, zc + 0.02), (w - 0.16, 0.04, 0.18), mats["Glass_Blue"], bev=0.003, parent=hull)
    add_box("D_Funnel", (0, 0.05, 2.86), (0.72, 0.65, 0.56), mats["Safety_Crimson"], bev=0.02, parent=hull)
    # Heavy Dark Ballast Floor Strip Inside Keel
    add_box("D_BallastBar", (0, -0.84, -0.82), (1.58, 0.08, 0.34), mats["Forged_Iron"], bev=0.01, parent=hull)

    # PHYSICS MARKER 1: CENTER OF GRAVITY (G) — Locked LOW on Hull Centerline + Crimson Downward Gravity Arrow!
    g_marker = make_empty("D_CenterGravity", (0.0, -0.96, -0.52), hull)
    add_sphere("D_G_Sphere", (0, 0, 0), 0.22, mats["Glow_Gravity"], parent=g_marker)
    # World-vertical downward Gravity Arrow following G's world position (stays vertical even as ship tilts!)
    g_arrow_root = make_empty("D_GravityArrowWorld", (0.0, -0.98, -0.52), root)
    add_3d_arrow("D_GravityArrow", (0, 0, -0.18), 1.38, 0.085, mats["Glow_Gravity"], rot=(math.pi, 0, 0), parent=g_arrow_root)

    # PHYSICS MARKER 2: CENTER OF BUOYANCY (B) — Shifts SIDEWAYS into Deeper Submerged Side + Cyan Upward Arrow!
    b_marker = make_empty("D_CenterBuoyancy", (0.0, -0.98, -0.55), root)
    add_sphere("D_B_Sphere", (0, 0, 0), 0.22, mats["Glow_Buoyancy"], parent=b_marker)
    add_3d_arrow("D_BuoyancyArrow", (0, 0, 0.18), 1.65, 0.085, mats["Glow_Buoyancy"], rot=(0, 0, 0), parent=b_marker)

    # PHYSICS MARKER 3: GOLDEN CURVED RIGHTING TORQUE ARROW (Counter-clockwise restoring lever arm!)
    torque_arrow = add_curved_torque_arrow("D_TorqueArrow", (0.0, -1.05, 0.35), 2.15, 0.095, mats["Glow_Torque"],
                                           start_deg=18, end_deg=142, parent=root)

    # ---- ANIMATION SCENE 3 (bf[3]+1 .. bf[4]): Wave Hits -> Tilts 24 deg -> B Shifts Right -> Snaps Back to 0 deg! ----
    f3_s, f3_e = bf[3] + 1, bf[4]
    dur3 = max(24, f3_e - f3_s)
    f_tilt = f3_s + int(dur3 * 0.34)
    f_hold = f3_s + int(dur3 * 0.62)
    f_right = f3_s + int(dur3 * 0.88)

    # Wave rolls cleanly behind hull waterline
    kf(wave_push, "location", f3_s, Vector((-3.6, 0.72, -0.05)), "BEZIER")
    kf(wave_push, "location", f_tilt, Vector((-1.45, 0.72, 0.06)), "BEZIER")
    kf(wave_push, "location", f3_e, Vector((2.6, 0.72, -0.08)), "BEZIER")

    # Hull tilts +24 deg clockwise (around Y axis -> +0.42 rad tilts top to +X right!), holds to read G/B offset, then SNAPS BACK!
    tilt_rad = 0.42
    kf(hull, "rotation_euler", f3_s, Euler((0, 0.0, 0)), "BEZIER")
    kf(hull, "rotation_euler", f_tilt, Euler((0, tilt_rad, 0)), "BEZIER")
    kf(hull, "rotation_euler", f_hold, Euler((0, tilt_rad * 0.94, 0)), "BEZIER")
    kf(hull, "rotation_euler", f_right, Euler((0, -0.05, 0)), "BEZIER")
    kf(hull, "rotation_euler", f3_e, Euler((0, 0.0, 0)), "BEZIER")

    # World-vertical Gravity Arrow tracks G's exact rotated world position: (-0.52 * sin(theta), -0.52 * cos(theta))!
    gx_tilt = -0.52 * math.sin(tilt_rad)
    gz_tilt = -0.52 * math.cos(tilt_rad)
    kf(g_arrow_root, "location", f3_s, Vector((0.0, -0.98, -0.52)), "BEZIER")
    kf(g_arrow_root, "location", f_tilt, Vector((gx_tilt, -0.98, gz_tilt)), "BEZIER")
    kf(g_arrow_root, "location", f_hold, Vector((gx_tilt * 0.94, -0.98, gz_tilt)), "BEZIER")
    kf(g_arrow_root, "location", f_right, Vector((0.0, -0.98, -0.52)), "BEZIER")

    # Center of Buoyancy (B) shifts DRAMATICALLY RIGHT (+X = +0.92m) into the newly submerged right bilge!
    kf(b_marker, "location", f3_s, Vector((0.0, -0.98, -0.58)), "BEZIER")
    kf(b_marker, "location", f_tilt, Vector((0.92, -0.98, -0.48)), "BEZIER")
    kf(b_marker, "location", f_hold, Vector((0.96, -0.98, -0.46)), "BEZIER")
    kf(b_marker, "location", f_right, Vector((0.0, -0.98, -0.58)), "BEZIER")

    # Golden Righting Torque Arrow pops ON during peak lever-arm tilt and drives ship upright!
    kf(torque_arrow, "scale", f3_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(torque_arrow, "scale", f_tilt - 2, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(torque_arrow, "scale", f_tilt + 6, Vector((1.0, 1.0, 1.0)), "BEZIER")
    kf(torque_arrow, "scale", f_right, Vector((1.05, 1.05, 1.05)), "BEZIER")
    kf(torque_arrow, "scale", f3_e, Vector((0.92, 0.92, 0.92)), "BEZIER")


# ==============================================================================
# STAGE E (X = 180): THE MONEY SHOT — ULTRA-MACRO HYDRAULIC FIN STABILIZER!
# Scene 4: Underwater hull pocket opens -> Twin chrome/crimson hydraulic rams
#          swing out & pitch the safety-orange hydrofoil wing -> Upward Lift!
# ==============================================================================
def build_stage_e_fin_stabilizer(mats, bf):
    cx = 180.0
    root = make_empty("StageE_FinStabilizer", (cx, 0, 0))
    add_studio_backdrop("StageE", cx, -2.8, mats, size=26.0)

    # Underwater Cross-Section Backdrop Tint Slab (Clean bright turquoise-tinted lab cutaway!)
    add_box("E_OceanBackdrop", (1.6, 1.8, 0.2), (8.2, 0.14, 5.8), mats["Ocean_Water"], bev=0.0, parent=root)

    # HEAVY FORGED CRUISE SHIP LOWER HULL FLANK (On Left X = -2.2..-0.6, Open Cutaway Inside!)
    hull_box = make_empty("E_HullPocket", (-1.45, 0, 0), root)
    add_box("E_HullWallOuter", (0.72, 0.25, 0.0), (0.24, 2.2, 4.4), mats["Hull_Red"], bev=0.02, parent=hull_box)
    add_box("E_HullTopBeam", (-0.30, 0.25, 1.65), (1.72, 2.08, 0.26), mats["Hull_Navy"], bev=0.02, parent=hull_box)
    add_box("E_HullBotBeam", (-0.30, 0.25, -1.65), (1.72, 2.08, 0.26), mats["Forged_Iron"], bev=0.02, parent=hull_box)
    add_box("E_HullBackWall", (-0.30, 1.25, 0.0), (1.72, 0.20, 3.35), mats["Steel_Dark"], bev=0.015, parent=hull_box)
    # Recessed Steel Fin-Box Bearing Housing with Bolted Rim!
    add_box("E_BearingHousing", (0.36, 0.0, 0.0), (0.62, 1.25, 1.25), mats["Forged_Iron"], bev=0.02, parent=hull_box)
    add_cyl("E_MainBearing", (0.76, 0.0, 0.0), 0.42, 0.26, mats["Machined_Brass"], verts=28, rot=(0, math.pi / 2, 0), parent=hull_box)

    # Cutaway Front Hull Hatch Cover (glides away at start of Scene 4 to reveal hydraulics!)
    hatch_cover = add_box("E_FrontHatch", (-0.30, -0.92, 0.0), (1.72, 0.12, 3.38), mats["Hull_Red"], bev=0.02, parent=hull_box)

    # TWIN CHROME & CRIMSON HYDRAULIC ACTUATOR RAMS INSIDE HULL (Drive Fin Pitch Angle!)
    rams = []
    for side, sname in [(-1, "Bot"), (1, "Top")]:
        ram_bar = add_cyl(f"E_HydCyl_{sname}", (-0.32, -0.15, side * 0.88), 0.16, 1.12, mats["Safety_Crimson"],
                          verts=22, rot=(0, math.pi / 2, 0), parent=hull_box)
        piston = add_cyl(f"E_HydPiston_{sname}", (0.28, -0.15, side * 0.88), 0.085, 0.86, mats["Chrome_Rod"],
                         verts=20, rot=(0, math.pi / 2, 0), parent=hull_box)
        rams.append((side, piston))
    # Forged Crank Yoke rotating on main shaft inside hull
    crank_yoke = make_empty("E_CrankYoke", (0.48, -0.15, 0.0), hull_box)
    add_box("E_YokeArm", (0, 0, 0), (0.24, 0.26, 1.85), mats["Brushed_Steel"], bev=0.015, parent=crank_yoke)
    add_cyl("E_YokeHub", (0, 0, 0), 0.26, 0.34, mats["Machined_Brass"], verts=24, rot=(0, math.pi / 2, 0), parent=crank_yoke)

    # SLEEK RETRACTABLE SAFETY-ORANGE HYDROFOIL WING FIN (NACA Airfoil Cross-Section!)
    # Nested pivots: fin_deploy swings out along Z (retracted -> deployed), fin_pitch tilts angle of attack along X!
    fin_deploy = make_empty("E_FinDeployPivot", (-0.68, 0.0, 0.0), root)
    fin_pitch = make_empty("E_FinPitchShaft", (0.0, 0.0, 0.0), fin_deploy)
    # Main Stainless Torque Shaft protruding cleanly from bearing into fin root
    add_cyl("E_FinShaft", (0.65, 0, 0), 0.16, 1.45, mats["Chrome_Rod"], verts=24, rot=(0, math.pi / 2, 0), parent=fin_pitch)

    # Sculpted Hydrofoil Wing Blade (Extruded Airfoil Profile along X from 0.18m to 2.95m!)
    airfoil_yz = [
        (-0.82, 0.0), (-0.64, 0.16), (-0.24, 0.21), (0.25, 0.15), (0.72, 0.06),
        (0.92, 0.0), (0.72, -0.06), (0.25, -0.15), (-0.24, -0.21), (-0.64, -0.16),
    ]
    mesh = bpy.data.meshes.new("E_HydrofoilWing")
    wing = bpy.data.objects.new("E_HydrofoilWing", mesh)
    bpy.context.collection.objects.link(wing)
    bm = bmesh.new()
    v_root = [bm.verts.new((0.12, y, z)) for (y, z) in airfoil_yz]
    v_tip = [bm.verts.new((2.82, y * 0.72 + 0.12, z * 0.72)) for (y, z) in airfoil_yz]
    n = len(airfoil_yz)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((v_root[i], v_root[ni], v_tip[ni], v_tip[i]))
    bm.faces.new(reversed(v_root))
    bm.faces.new(v_tip)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    wing.data.materials.append(mats["Safety_Orange"])
    add_bevel(wing, 0.014, 2)
    set_smooth(wing)
    link_parent(wing, fin_pitch)

    # Trailing-Edge Articulated Yellow Flap Strip on Wing!
    add_box("E_WingFlap", (1.48, 0.72, 0.0), (2.48, 0.24, 0.07), mats["Safety_Yellow"], bev=0.01, parent=fin_pitch)

    # ANIMATED CYAN HYDRODYNAMIC STREAMLINES FLOWING PAST THE WING!
    streams = make_empty("E_HydroStreams", (1.25, 0.0, 0.0), root)
    for si in range(6):
        sx = -0.35 + (si % 3) * 0.85
        sz = -0.58 + (si // 3) * 1.15
        add_cyl(f"E_Stream_{si}", (sx, 0.0, sz), 0.036, 2.8, mats["Glow_Stream"], verts=12, rot=(math.pi / 2, 0, 0), bev=0.0, parent=streams)

    # TWIN GLOWING GOLDEN 3D UPWARD HYDRODYNAMIC LIFT ARROWS (Counteracting Ship Roll!)
    lift_arr_1 = add_3d_arrow("E_LiftArrow_1", (0.55, -0.35, 0.42), 1.38, 0.088, mats["Glow_Torque"], rot=(0, 0, 0), parent=root)
    lift_arr_2 = add_3d_arrow("E_LiftArrow_2", (1.65, -0.35, 0.42), 1.38, 0.088, mats["Glow_Torque"], rot=(0, 0, 0), parent=root)

    # ---- ANIMATION SCENE 4 (bf[4]+1 .. bf[5]): Hatch Opens -> Fin Swings Out -> Hydraulic Rams Pitch Wing -> Lift Arrows Burst! ----
    f4_s, f4_e = bf[4] + 1, bf[5]
    dur4 = max(24, f4_e - f4_s)
    f_hatch = f4_s + int(dur4 * 0.16)
    f_deploy = f4_s + int(dur4 * 0.40)
    f_pitch = f4_s + int(dur4 * 0.64)
    f_pitch2 = f4_s + int(dur4 * 0.86)

    # Front hull cutaway hatch glides smoothly away
    kf(hatch_cover, "location", f4_s, Vector((-0.15, -0.92, 0.0)), "BEZIER")
    kf(hatch_cover, "location", f_hatch, Vector((-0.15, -0.92, 4.4)), "BEZIER")
    kf(hatch_cover, "scale", f_hatch - 1, Vector((1, 1, 1)), "CONSTANT")
    kf(hatch_cover, "scale", f_hatch, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Orange hydrofoil swings smoothly OUTWARD from hull pocket (-75 deg -> 0 deg deployed!)
    kf(fin_deploy, "rotation_euler", f4_s, Euler((0, 0, -1.25)), "BEZIER")
    kf(fin_deploy, "rotation_euler", f_deploy, Euler((0, 0, 0.0)), "BEZIER")
    kf(fin_deploy, "rotation_euler", f4_e, Euler((0, 0, 0.0)), "LINEAR")

    # Hydraulic pistons push/pull crank yoke -> pitches orange hydrofoil angle of attack (+22 deg -> +18 deg)!
    kf(fin_pitch, "rotation_euler", f4_s, Euler((0.0, 0, 0)), "BEZIER")
    kf(fin_pitch, "rotation_euler", f_deploy, Euler((0.0, 0, 0)), "BEZIER")
    kf(fin_pitch, "rotation_euler", f_pitch, Euler((-0.38, 0, 0)), "BEZIER")
    kf(fin_pitch, "rotation_euler", f_pitch2, Euler((-0.26, 0, 0)), "BEZIER")
    kf(fin_pitch, "rotation_euler", f4_e, Euler((-0.34, 0, 0)), "BEZIER")

    kf(crank_yoke, "rotation_euler", f_deploy, Euler((0.0, 0, 0)), "BEZIER")
    kf(crank_yoke, "rotation_euler", f_pitch, Euler((-0.42, 0, 0)), "BEZIER")
    kf(crank_yoke, "rotation_euler", f_pitch2, Euler((-0.28, 0, 0)), "BEZIER")

    for side, piston in rams:
        kf(piston, "location", f_deploy, Vector((0.28, -0.15, side * 0.88)), "BEZIER")
        kf(piston, "location", f_pitch, Vector((0.28 + side * 0.24, -0.15, side * 0.88)), "BEZIER")
        kf(piston, "location", f_pitch2, Vector((0.28 + side * 0.14, -0.15, side * 0.88)), "BEZIER")

    # Streamlines sweep smoothly from front (-Y) toward back (+Y)
    kf(streams, "location", f4_s, Vector((1.25, -1.2, 0.0)), "LINEAR")
    kf(streams, "location", f4_e, Vector((1.25, 1.4, 0.0)), "LINEAR")

    # Twin Upward Hydrodynamic Lift Arrows pop ON & pulse upward once wing pitches!
    for la, lx in [(lift_arr_1, 0.55), (lift_arr_2, 1.65)]:
        kf(la, "scale", f4_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
        kf(la, "scale", f_deploy + 4, Vector((0.001, 0.001, 0.001)), "CONSTANT")
        kf(la, "scale", f_pitch, Vector((1.0, 1.0, 1.0)), "BEZIER")
        kf(la, "location", f_deploy + 4, Vector((lx, -0.35, 0.25)), "BEZIER")
        kf(la, "location", f_pitch, Vector((lx, -0.35, 0.52)), "BEZIER")
        kf(la, "location", f_pitch2, Vector((lx, -0.35, 0.36)), "BEZIER")
        kf(la, "location", f4_e, Vector((lx, -0.35, 0.54)), "BEZIER")


# ==============================================================================
# CINEMATIC 6-SCENE HARD-CUT CAMERA DIRECTOR (9:16 Vertical Golden Safe Zone!)
# ==============================================================================
def setup_camera_director(bf):
    bpy.ops.object.camera_add(location=(0, -14, 3))
    cam = bpy.context.active_object
    cam.name = "KitaBedah_Camera"
    bpy.context.scene.camera = cam
    cam.data.lens = 45
    cam.data.clip_end = 350.0
    # Gentle shift so 3D hero sits in upper-middle golden safe zone (never behind WordCaptions!)
    cam.data.shift_y = -0.05

    target = make_empty("Camera_Target", (0, 0, 1.2))
    con = cam.constraints.new(type="TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    def set_shot(f_start, f_end, cam_s, cam_e, tgt_s, tgt_e, lens=46):
        cam.data.lens = lens
        cam.data.keyframe_insert("lens", frame=f_start)
        cam.data.keyframe_insert("lens", frame=f_end)

        kf(cam, "location", f_start, Vector(cam_s), "BEZIER")
        kf(cam, "location", f_end, Vector(cam_e), "BEZIER")
        kf(target, "location", f_start, Vector(tgt_s), "BEZIER")
        kf(target, "location", f_end, Vector(tgt_e), "BEZIER")

        if f_start > 1:
            for id_blk in (cam, target, cam.data):
                for fc in iter_id_fcurves(id_blk):
                    for kp in fc.keyframe_points:
                        if int(round(kp.co[0])) == f_start - 1:
                            kp.interpolation = "CONSTANT"

    # Scene 0 (Stage A @ X=0): Towering 18-Deck Cruise Ship Hero — Full Bow-to-Stern inside 9:16!
    set_shot(bf[0] + 1, bf[1],
             cam_s=(8.8, -19.2, 4.4), cam_e=(6.2, -16.8, 3.3),
             tgt_s=(0.15, 0.0, 1.30), tgt_e=(0.10, 0.0, 1.25), lens=40)

    # Scene 1 (Stage B @ X=45): Side-by-Side Weeble Toy & Full 18-Deck Ship Cross-Section!
    set_shot(bf[1] + 1, bf[2],
             cam_s=(45.0 + 0.8, -15.8, 1.35), cam_e=(45.0 - 0.4, -14.4, 1.05),
             tgt_s=(45.0 + 0.0, 0.0, 0.25), tgt_e=(45.0 + 0.0, 0.0, 0.25), lens=44)

    # Scene 2 (Stage C @ X=90): Deep Submerged Keel — Full Cutaway Bulkheads, 6-Cyl Diesel, Fuel & 4 Ballast Tanks!
    set_shot(bf[2] + 1, bf[3],
             cam_s=(90.0 + 2.2, -14.8, 1.05), cam_e=(90.0 - 0.6, -13.2, 0.40),
             tgt_s=(90.0 + 0.0, 0.0, -0.05), tgt_e=(90.0 + 0.0, 0.0, -0.10), lens=44)

    # Scene 3 (Stage D @ X=135): Righting Moment Physics (G vs Shifted B + Golden Torque Arrow!)
    set_shot(bf[3] + 1, bf[4],
             cam_s=(135.0 + 0.6, -12.4, 1.05), cam_e=(135.0 - 0.2, -11.4, 0.88),
             tgt_s=(135.0 + 0.05, 0.0, 0.38), tgt_e=(135.0 + 0.10, 0.0, 0.38), lens=45)

    # Scene 4 (Stage E @ X=180): THE MONEY SHOT — Elevated 3/4 View Showing Twin Hydraulic Rams + Full Orange Hydrofoil Wing & Lift!
    set_shot(bf[4] + 1, bf[5],
             cam_s=(180.0 + 3.2, -12.8, 3.0), cam_e=(180.0 + 1.2, -11.2, 2.3),
             tgt_s=(180.0 + 0.15, 0.0, 0.12), tgt_e=(180.0 + 0.25, 0.0, 0.18), lens=44)

    # Scene 5 (Stage A @ X=0): Majestic Steady Closing Pull-Back with Golden Keel Glow!
    set_shot(bf[5] + 1, bf[6],
             cam_s=(6.0, -16.2, 3.0), cam_e=(9.6, -21.0, 5.2),
             tgt_s=(0.1, 0.0, 1.15), tgt_e=(0.1, 0.0, 1.45), lens=40)

    return cam


# ==============================================================================
# WORLD STUDIO SOFTBOX + CROSS-VERSION EEVEE SETUP + PER-STAGE CULLING
# ==============================================================================
def setup_world_and_render(scene, fps, duration_frames, samples, res_pct):
    ver = bpy.app.version
    scene.render.engine = "BLENDER_EEVEE_NEXT" if ((4, 2, 0) <= ver < (5, 0, 0)) else "BLENDER_EEVEE"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 1280
    scene.render.resolution_percentage = res_pct
    scene.render.fps = fps
    scene.frame_start = 1
    scene.frame_end = duration_frames

    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    ee = scene.eevee
    ee.taa_render_samples = samples
    for attr, val in [
        ("use_gtao", True),
        ("gtao_distance", 0.90),
        ("gtao_factor", 1.25),
        ("use_bloom", True),
        ("bloom_threshold", 1.20),
        ("bloom_intensity", 0.13),
        ("bloom_radius", 5.0),
        ("use_ssr", False),
        ("use_raytracing", False),
        ("use_soft_shadows", True),
        ("shadow_cube_size", "512"),
        ("shadow_cascade_size", "512"),
    ]:
        if hasattr(ee, attr):
            setattr(ee, attr, val)

    # Bright Maritime Architectural Studio Softbox World
    world = bpy.data.worlds.new("KitaBedahMaritimeWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.28, 0.36, 0.46, 1.0)
    e1 = ramp.color_ramp.elements.new(0.42)
    e1.color = (0.80, 0.88, 0.95, 1.0)
    e2 = ramp.color_ramp.elements.new(0.64)
    e2.color = (1.65, 1.72, 1.82, 1.0)
    ramp.color_ramp.elements[-1].position = 0.95
    ramp.color_ramp.elements[-1].color = (0.72, 0.85, 0.98, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def setup_stage_culling(scene, bf):
    """Group each stage into its own Collection and hide inactive stages on every frame (~4x faster!)."""
    stage_names = ("StageA", "StageB", "StageC", "StageD", "StageE")
    stage_cols = {}
    for sn in stage_names:
        col = bpy.data.collections.new(f"Col_{sn}")
        scene.collection.children.link(col)
        stage_cols[sn] = col

    for obj in list(scene.collection.objects):
        top = obj
        while top.parent is not None:
            top = top.parent
        matched = next((sn for sn in stage_names if top.name.startswith(sn)), None)
        if matched is not None:
            stage_cols[matched].objects.link(obj)
            scene.collection.objects.unlink(obj)

    def active_stage(fr):
        if fr <= bf[1] or fr > bf[5]:
            return "StageA"
        if fr <= bf[2]:
            return "StageB"
        if fr <= bf[3]:
            return "StageC"
        if fr <= bf[4]:
            return "StageD"
        return "StageE"

    def apply_cull(sc, _depsgraph=None):
        act = active_stage(sc.frame_current)
        for sn, col in stage_cols.items():
            want_hide = (sn != act)
            if col.hide_render != want_hide:
                col.hide_render = want_hide

    bpy.app.handlers.frame_change_pre.clear()
    bpy.app.handlers.frame_change_pre.append(apply_cull)
    apply_cull(scene)
    return apply_cull


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    fps = args.fps
    if args.config and os.path.exists(args.config):
        cfg = json.load(open(args.config, "r", encoding="utf-8"))
        cfg_fps = cfg.get("fps", 24)
        cfg_dur = cfg.get("durationInFrames", 1020)
        cfg_bf = cfg.get("beatFrames", [0, 165, 340, 520, 690, 865, 1020])
        scale = fps / float(cfg_fps)
        duration_frames = max(120, int(round(cfg_dur * scale)))
        bf = [int(round(x * scale)) for x in cfg_bf]
        bf[0] = 0
        bf[-1] = duration_frames
    else:
        duration_frames = int(round(42.5 * fps))
        bf = [int(round(x * (fps / 24.0))) for x in [0, 165, 340, 520, 690, 865, 1020]]
        bf[-1] = duration_frames

    print(f"[Blender Ep4] Building 6-Scene Cruise Ship Stability @ {fps} FPS, {duration_frames} frames, beats={bf}")

    setup_world_and_render(scene, fps, duration_frames, args.samples, args.res_pct)
    mats = build_materials()
    build_stage_a_ship_hero(mats, bf)
    build_stage_b_weeble_comparison(mats, bf)
    build_stage_c_keel_machinery(mats, bf)
    build_stage_d_righting_physics(mats, bf)
    build_stage_e_fin_stabilizer(mats, bf)
    build_traveling_light_rig(bf)
    setup_camera_director(bf)
    apply_cull = setup_stage_culling(scene, bf)

    if args.qa_stills:
        os.makedirs(args.qa_stills, exist_ok=True)
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        qa_shots = [
            ("01_s0_ship_hero", bf[0] + int((bf[1] - bf[0]) * 0.30)),
            ("02_s0_ship_swell", bf[0] + int((bf[1] - bf[0]) * 0.72)),
            ("03_s1_weeble_rock", bf[1] + int((bf[2] - bf[1]) * 0.24)),
            ("04_s1_cabins_xray", bf[1] + int((bf[2] - bf[1]) * 0.72)),
            ("05_s2_keel_engines", bf[2] + int((bf[3] - bf[2]) * 0.62)),
            ("06_s3_tilt_buoyancy", bf[3] + int((bf[4] - bf[3]) * 0.48)),
            ("07_s3_torque_snap", bf[3] + int((bf[4] - bf[3]) * 0.72)),
            ("08_s4_fin_deploy", bf[4] + int((bf[5] - bf[4]) * 0.36)),
            ("09_s4_fin_lift_hero", bf[4] + int((bf[5] - bf[4]) * 0.70)),
            ("10_s5_closing_steady", bf[5] + int((bf[6] - bf[5]) * 0.72)),
        ]
        t0 = time.time()
        for name, fr in qa_shots:
            fr = max(1, min(duration_frames, fr))
            scene.frame_set(fr)
            apply_cull(scene)
            out_p = os.path.join(args.qa_stills, f"{name}_f{fr:04d}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[QA] Rendered {out_p}", flush=True)
        print(f"[QA] All {len(qa_shots)} QA stills rendered in {time.time() - t0:.1f}s!", flush=True)
        return

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
        try:
            scene.render.image_settings.file_format = "FFMPEG"
        except TypeError:
            pass
    else:
        scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "REALTIME"
    scene.render.ffmpeg.gopsize = 12
    scene.render.ffmpeg.max_b_frames = 0
    scene.render.filepath = args.out
    if args.start > 0:
        scene.frame_start = args.start
    if args.end > 0:
        scene.frame_end = min(duration_frames, args.end)
    scene.frame_set(scene.frame_start)
    apply_cull(scene)

    t0 = time.time()
    print(f"[Blender Ep4] Rendering frames {scene.frame_start}..{scene.frame_end} -> {args.out}", flush=True)
    bpy.ops.render.render(animation=True)
    dt = time.time() - t0
    n_f = scene.frame_end - scene.frame_start + 1
    print(f"[Blender Ep4] DONE! {n_f} frames rendered in {dt:.1f}s ({dt / max(1, n_f):.2f}s/frame) -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
