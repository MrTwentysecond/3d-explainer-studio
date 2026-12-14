#!/usr/bin/env python3
"""
Native Blender 4.0 Studio Animation Renderer — Episode 3 Remake:
"Kabel Lift Putus Semua, Beneran Langsung Jatuh Bebas?" (rem-darurat-lift)

True Kita Bedah × Jared Owen 6-Scene Mechanical Cutaway Architecture:
  - Scene 0 (Stage A @ X=0):   Multi-story concrete cutaway shaft + detailed glass/steel cabin + 8 hoist cables snapping & freefall
  - Scene 1 (Stage B @ X=35):  8 true helical braided steel wire ropes on grooved traction sheave -> 7 detach -> 1 holds load solid!
  - Scene 2 (Stage C @ X=70):  Machine-room Overspeed Governor hero close-up (crimson spoked flywheel, brass flyweights, springs, ratchet)
  - Scene 3A (Stage C @ X=70): Governor overspeeds -> centrifugal flyweights fling out & SLAM-LOCK into ratchet teeth!
  - Scene 3B (Stage D @ X=105): Under-cabin safety plank -> locked governor rope yanks crimson actuator lever & push-rods UP!
  - Scene 4 (Stage E @ X=140): Ultra-macro cutaway of twin serrated yellow wedge brake jaws clamping T-profile steel rail + sparks + 3D force arrows + power-off test!
  - Scene 5 (Stage A @ X=0):   Heroic pull-back of safely locked cabin inside tall architectural skyscraper shaft!

Usage:
  LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x1280x24" blender --background --python automation/blender/episodes/rem-darurat-lift.py -- \
    --config src/episodes/auto-daily/activeEpisode.json \
    --out public/episodes/auto-daily/blender-3d.mp4

QA stills mode (fast ~25s visual check across all 6 scenes):
  ... -- --config ... --qa-stills /tmp/ep3-qa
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
# ARGUMENT PARSING (after Blender's "--")
# ==============================================================================
def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--config", default="", help="Path to activeEpisode.json")
    p.add_argument("--out", default="/tmp/ep3-blender-3d.mp4", help="Output MP4 path")
    p.add_argument("--qa-stills", default="", help="If set, render 8 QA stills into this dir instead of full animation")
    p.add_argument("--start", type=int, default=0, help="Optional 1-indexed start frame override")
    p.add_argument("--end", type=int, default=0, help="Optional 1-indexed end frame override")
    p.add_argument("--fps", type=int, default=24, help="Target Blender render FPS (24 or 30)")
    p.add_argument("--samples", type=int, default=1, help="EEVEE TAA render samples")
    p.add_argument("--res-pct", type=int, default=100, help="Resolution percentage (75 or 100)")
    return p.parse_args(argv)


# ==============================================================================
# PROCEDURAL PBR MATERIAL LIBRARY (True Kita Bedah × Jared Owen Studio Look)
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

            # Also gently modulate roughness for realistic metallic / concrete variation
            mr = nt.nodes.new("ShaderNodeMapRange")
            mr.inputs["From Min"].default_value = 0.25
            mr.inputs["From Max"].default_value = 0.75
            mr.inputs["To Min"].default_value = max(0.05, roughness - 0.09)
            mr.inputs["To Max"].default_value = min(0.98, roughness + 0.09)
            nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
            nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

        mats[name] = m
        return m

    # Architectural concrete cutaway (warm architectural grey + dark cut-face cap)
    make_pbr("Concrete", (0.76, 0.77, 0.75), metallic=0.0, roughness=0.82, bump_scale=12.0, bump_strength=0.14)
    make_pbr("Concrete_CutFace", (0.28, 0.31, 0.36), metallic=0.05, roughness=0.72, bump_scale=18.0, bump_strength=0.10)
    make_pbr("Concrete_Dark", (0.46, 0.49, 0.53), metallic=0.05, roughness=0.78, bump_scale=10.0, bump_strength=0.12)

    # Studio architectural drafting paper floor & wall (receive shadows without casting self-shadows!)
    for m_name, col, rgh in [("Studio_Paper", (0.93, 0.92, 0.89), 0.82), ("Studio_GridLine", (0.78, 0.80, 0.84), 0.85)]:
        sm = make_pbr(m_name, col, metallic=0.0, roughness=rgh)
        if hasattr(sm, "shadow_method"):
            sm.shadow_method = "NONE"
    make_pbr("Plinth_Dark", (0.14, 0.17, 0.22), metallic=0.25, roughness=0.42)

    # Metals: Brushed stainless, machined steel guide rail, forged iron housing, wire rope
    make_pbr("Brushed_Steel", (0.74, 0.78, 0.83), metallic=0.88, roughness=0.26,
             bump_scale=35.0, bump_strength=0.04, bump_stretch=(1.0, 1.0, 14.0))
    make_pbr("Guide_Rail_Steel", (0.80, 0.84, 0.89), metallic=0.92, roughness=0.19,
             bump_scale=42.0, bump_strength=0.035, bump_stretch=(1.0, 1.0, 22.0))
    make_pbr("Forged_Iron", (0.19, 0.22, 0.27), metallic=0.78, roughness=0.42,
             bump_scale=28.0, bump_strength=0.10)
    make_pbr("Steel_Dark", (0.28, 0.32, 0.38), metallic=0.82, roughness=0.34,
             bump_scale=24.0, bump_strength=0.06)
    make_pbr("Wire_Rope", (0.58, 0.62, 0.68), metallic=0.90, roughness=0.28,
             bump_scale=40.0, bump_strength=0.08)
    make_pbr("Wire_Rope_Gold", (0.98, 0.76, 0.14), metallic=0.88, roughness=0.22,
             emission=(1.0, 0.72, 0.08), em_strength=0.65)
    make_pbr("Wire_Rope_Dim", (0.48, 0.52, 0.58), metallic=0.4, roughness=0.5, alpha=0.18)

    # Signature Kita Bedah Engineering Accents (Crimson, Safety Yellow-Orange, Machined Brass)
    make_pbr("Safety_Crimson", (0.82, 0.11, 0.12), metallic=0.45, roughness=0.24, coat=0.55)
    make_pbr("Safety_Yellow", (0.96, 0.72, 0.04), metallic=0.38, roughness=0.26, coat=0.40)
    make_pbr("Brake_Jaw_Orange", (0.95, 0.44, 0.04), metallic=0.62, roughness=0.24, coat=0.35,
             bump_scale=30.0, bump_strength=0.05)
    make_pbr("Machined_Brass", (0.92, 0.70, 0.20), metallic=0.92, roughness=0.22,
             bump_scale=32.0, bump_strength=0.04)
    make_pbr("Warm_Wood", (0.48, 0.30, 0.17), metallic=0.0, roughness=0.55,
             bump_scale=18.0, bump_strength=0.06, bump_stretch=(6, 1, 1))
    make_pbr("Cabin_Glass", (0.28, 0.42, 0.54), metallic=0.05, roughness=0.05, alpha=0.14, coat=0.5)
    make_pbr("Skyscraper_Glass", (0.34, 0.62, 0.84), metallic=0.25, roughness=0.08, alpha=0.42, coat=0.9)

    # Glowing HDR Emissives (Trigger native EEVEE Bloom!)
    make_pbr("Cabin_Light_Warm", (1.0, 0.94, 0.78), emission=(1.0, 0.88, 0.62), em_strength=4.2)
    make_pbr("Cabin_Light_Alert", (1.0, 0.20, 0.08), emission=(1.0, 0.14, 0.04), em_strength=5.5)
    make_pbr("Glow_Spark", (1.0, 0.62, 0.10), emission=(1.0, 0.42, 0.04), em_strength=9.5)
    make_pbr("Glow_Cyan", (0.12, 0.82, 1.0), emission=(0.08, 0.78, 1.0), em_strength=4.8)
    make_pbr("Glow_Red_Alert", (1.0, 0.14, 0.10), emission=(1.0, 0.10, 0.06), em_strength=6.5)
    make_pbr("Glow_Green_Safe", (0.12, 0.92, 0.42), emission=(0.10, 0.95, 0.42), em_strength=5.8)
    make_pbr("Arrow_Gravity", (0.95, 0.16, 0.10), metallic=0.18, roughness=0.24,
             emission=(0.98, 0.14, 0.06), em_strength=2.6)
    make_pbr("Arrow_Clamp", (0.98, 0.72, 0.04), metallic=0.22, roughness=0.22,
             emission=(1.0, 0.68, 0.02), em_strength=3.0)

    return mats


# ==============================================================================
# CLEAN MESH & CAD HELPERS
# ==============================================================================
def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_bevel(obj, width=0.015, segments=2):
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


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), maj_seg=36, min_seg=14, parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=maj_seg, minor_segments=min_seg,
        location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_extruded_profile(name, pts_2d, depth, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.008, parent=None):
    """Extrude a clean 2D polygon in the XZ plane along Y (centered from -depth/2 to +depth/2)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    v_front = [bm.verts.new((x, -depth / 2.0, z)) for (x, z) in pts_2d]
    v_back = [bm.verts.new((x, depth / 2.0, z)) for (x, z) in pts_2d]
    n = len(pts_2d)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((v_front[i], v_front[ni], v_back[ni], v_back[i]))
    bm.faces.new(reversed(v_front))
    bm.faces.new(v_back)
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


def add_braided_wire_rope(name, loc, length, radius, mat, strands=4, turns=10.0, segs=54, parent=None):
    """True helically twisted multi-strand steel hoist wire rope!"""
    root_objs = []
    strand_r = radius * 0.44
    orbit_r = radius * 0.56
    for s in range(strands):
        phase = (s / strands) * 2.0 * math.pi
        c_data = bpy.data.curves.new(f"{name}_s{s}", type="CURVE")
        c_data.dimensions = "3D"
        c_data.bevel_depth = strand_r
        c_data.bevel_resolution = 2
        spl = c_data.splines.new("POLY")
        spl.points.add(segs - 1)
        for i in range(segs):
            u = i / (segs - 1)
            ang = phase + u * turns * 2.0 * math.pi
            x = math.cos(ang) * orbit_r
            y = math.sin(ang) * orbit_r
            z = (u - 0.5) * length
            spl.points[i].co = (x, y, z, 1.0)
        o = bpy.data.objects.new(f"{name}_s{s}", c_data)
        bpy.context.collection.objects.link(o)
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.convert(target="MESH")
        o = bpy.context.active_object
        o.data.materials.append(mat)
        set_smooth(o)
        root_objs.append(o)

    bpy.ops.object.select_all(action="DESELECT")
    for o in root_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = root_objs[0]
    bpy.ops.object.join()
    rope = bpy.context.active_object
    rope.name = name
    rope.location = loc
    link_parent(rope, parent)
    return rope


def add_helical_spring(name, loc, radius, length, wire_r, turns, mat, rot=(0, 0, 0), parent=None):
    c_data = bpy.data.curves.new(name, type="CURVE")
    c_data.dimensions = "3D"
    c_data.bevel_depth = wire_r
    c_data.bevel_resolution = 3
    spl = c_data.splines.new("POLY")
    pts = int(turns * 16)
    spl.points.add(pts - 1)
    for i in range(pts):
        u = i / (pts - 1)
        ang = u * turns * 2.0 * math.pi
        spl.points[i].co = (math.cos(ang) * radius, math.sin(ang) * radius, (u - 0.5) * length, 1.0)
    o = bpy.data.objects.new(name, c_data)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.name = name
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_3d_arrow(name, loc, length, shaft_r, mat, rot=(0, 0, 0), parent=None):
    """Crisp sculpted 3D engineering force arrow pointing along +Z locally."""
    g = make_empty(name, loc, parent)
    g.rotation_euler = rot
    shaft_len = length * 0.62
    head_len = length * 0.38
    add_cyl(f"{name}_shaft", (0, 0, shaft_len / 2.0), shaft_r, shaft_len, mat, verts=20, bev=0.006, parent=g)
    bpy.ops.mesh.primitive_cone_add(
        vertices=24, radius1=shaft_r * 2.15, radius2=0.004, depth=head_len,
        location=(0, 0, shaft_len + head_len / 2.0)
    )
    cone = bpy.context.active_object
    cone.name = f"{name}_head"
    cone.data.materials.append(mat)
    set_smooth(cone)
    link_parent(cone, g)
    return g


def add_t_rail(name, loc, height, mat, rot_z=0.0, scale_xy=1.0, parent=None):
    """Machined T-profile elevator guide rail along Z axis (flange at Y=0, blade pointing toward -Y/+X per rot_z)."""
    w = 0.14 * scale_xy
    ft = 0.025 * scale_xy
    bw = 0.032 * scale_xy
    bd = 0.13 * scale_xy
    # Build in XY plane and extrude along Z!
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    pts = [
        (-w / 2, 0), (w / 2, 0), (w / 2, ft),
        (bw / 2, ft), (bw / 2, ft + bd),
        (-bw / 2, ft + bd), (-bw / 2, ft), (-w / 2, ft)
    ]
    v_bot = [bm.verts.new((x, y, -height / 2.0)) for (x, y) in pts]
    v_top = [bm.verts.new((x, y, height / 2.0)) for (x, y) in pts]
    n = len(pts)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((v_bot[i], v_bot[ni], v_top[ni], v_top[i]))
    bm.faces.new(reversed(v_bot))
    bm.faces.new(v_top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = (0, 0, rot_z)
    obj.data.materials.append(mat)
    add_bevel(obj, 0.004 * scale_xy, 2)
    set_smooth(obj)
    link_parent(obj, parent)
    return obj


def add_studio_backdrop(stage_name, cx, z_floor, mats, size=24.0):
    """Clean Kita Bedah warm drafting-paper cyclorama floor + curved backdrop + architectural grid lines."""
    root = make_empty(f"{stage_name}_Studio", (cx, 0, 0))
    # Main floor
    add_box(f"{stage_name}_Floor", (0, 2.0, z_floor - 0.05), (size, size, 0.1), mats["Studio_Paper"], bev=0.0, parent=root)
    # Subtle rear architectural cyclorama wall so background is crisp warm paper (never dark void!)
    add_box(f"{stage_name}_BackWall", (0, 10.5, z_floor + 8.5), (size, 0.15, 22.0), mats["Studio_Paper"], bev=0.0, parent=root)
    # Precision faint technical grid lines on floor
    for i in range(-6, 7):
        add_box(f"{stage_name}_GX_{i}", (i * 1.4, 1.0, z_floor + 0.003), (0.015, 14.0, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
        add_box(f"{stage_name}_GY_{i}", (0, i * 1.4, z_floor + 0.003), (14.0, 0.015, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
    return root


def add_stage_lights(stage_name, cx, cz=0.0, key_energy=950, fill_energy=360, rim_energy=420):
    """Unused per-stage stub — replaced by single traveling 3-point Studio_LightRig for 4x faster EEVEE rendering!"""
    return {}


def build_traveling_light_rig(bf, f3_mid):
    """
    Single 3-point Kita Bedah studio lighting rig that hard-cuts to each active stage with the camera!
    Only the Key light casts shadows (Fill & Rim wrap cleanly without shadow maps) -> 15x fewer shadow maps/frame!
    """
    rig = make_empty("Studio_LightRig", (0, 0, 0))

    bpy.ops.object.light_add(type="AREA", location=(5.2, -6.4, 6.5))
    k = bpy.context.active_object
    k.name = "Studio_KeyLight"
    k.data.energy = 1250
    k.data.size = 4.8
    k.data.color = (1.0, 0.98, 0.94)
    k.data.use_shadow = True
    k.rotation_euler = (Vector((0, 0, 0.5)) - k.location).to_track_quat("-Z", "Y").to_euler()
    k.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(-5.5, -4.5, 3.2))
    f = bpy.context.active_object
    f.name = "Studio_FillLight"
    f.data.energy = 520
    f.data.size = 5.5
    f.data.color = (0.86, 0.93, 1.0)
    f.data.use_shadow = False
    f.rotation_euler = (Vector((0, 0, 0.5)) - f.location).to_track_quat("-Z", "Y").to_euler()
    f.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(-2.2, 4.8, 5.5))
    r = bpy.context.active_object
    r.name = "Studio_RimLight"
    r.data.energy = 620
    r.data.size = 3.5
    r.data.color = (0.94, 0.97, 1.0)
    r.data.use_shadow = False
    r.rotation_euler = (Vector((0, 0, 0.5)) - r.location).to_track_quat("-Z", "Y").to_euler()
    r.parent = rig

    # Snap light rig cleanly to each active stage on every scene hard-cut
    stages = [
        (bf[0] + 1, Vector((0.0, 0.0, 1.0))),
        (bf[1] + 1, Vector((35.0, 0.0, 0.6))),
        (bf[2] + 1, Vector((70.0, 0.0, 0.35))),
        (f3_mid + 1, Vector((105.0, 0.0, 0.0))),
        (bf[4] + 1, Vector((140.0, 0.0, 0.2))),
        (bf[5] + 1, Vector((0.0, 0.0, 1.0))),
    ]
    for fr, pos in stages:
        kf(rig, "location", fr, pos, "CONSTANT")

    # Power-Outage Proof in Scene 4 ("nggak butuh listrik sama sekali"): key light flickers & dims while cool rim keeps steel glowing!
    f4_s, f4_e = bf[4] + 1, bf[5]
    f_blackout = f4_s + int((f4_e - f4_s) * 0.74)
    kd = k.data
    kd.energy = 1250; kd.keyframe_insert("energy", frame=bf[0] + 1)
    kd.energy = 1250; kd.keyframe_insert("energy", frame=f_blackout - 2)
    kd.energy = 320;  kd.keyframe_insert("energy", frame=f_blackout + 2)
    kd.energy = 900;  kd.keyframe_insert("energy", frame=f_blackout + 5)
    kd.energy = 260;  kd.keyframe_insert("energy", frame=f_blackout + 9)
    kd.energy = 420;  kd.keyframe_insert("energy", frame=f4_e)
    kd.energy = 1350; kd.keyframe_insert("energy", frame=bf[5] + 1)
    for fc in iter_id_fcurves(kd):
        for kp in fc.keyframe_points:
            if int(round(kp.co[0])) == f4_e:
                kp.interpolation = "CONSTANT"
    return rig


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
# STAGE A (X = 0): ARCHITECTURAL ELEVATOR SHAFT CUTAWAY & HERO CABIN
# Used by Scene 0 (Cable Snap & Freefall Hook) AND Scene 5 (Heroic Safe Closing)
# ==============================================================================
def build_stage_a_shaft(mats, bf):
    cx = 0.0
    root = make_empty("StageA_Shaft", (cx, 0, 0))
    add_studio_backdrop("StageA", cx, -7.2, mats, size=34.0)
    add_stage_lights("StageA", cx, cz=1.0, key_energy=1350, fill_energy=520, rim_energy=650)

    # Thick U-shaped Architectural Reinforced Concrete Shaft (Open cleanly on -Y front!)
    shaft_h = 18.0
    shaft_w = 3.2
    shaft_d = 2.6
    wall_t = 0.34
    # Back wall
    add_box("Shaft_BackWall", (0, shaft_d / 2, 1.8), (shaft_w + wall_t * 2, wall_t, shaft_h), mats["Concrete"], bev=0.02, parent=root)
    # Left & Right walls
    for side, sname in [(-1, "L"), (1, "R")]:
        add_box(f"Shaft_SideWall_{sname}", (side * (shaft_w / 2 + wall_t / 2), 0.1, 1.8),
                (wall_t, shaft_d, shaft_h), mats["Concrete"], bev=0.02, parent=root)
        # Dark cutaway cross-section cap along front cut edge (classic Kita Bedah architectural look!)
        add_box(f"Shaft_CutCap_{sname}", (side * (shaft_w / 2 + wall_t / 2), -shaft_d / 2 + 0.09, 1.8),
                (wall_t + 0.01, 0.04, shaft_h), mats["Concrete_CutFace"], bev=0.005, parent=root)

    # Multi-story floor slabs extending cleanly on left/right + recessed stainless lobby doors on back wall
    floor_zs = [-6.2, -3.0, 0.2, 3.4, 6.6, 9.8]
    for idx, fz in enumerate(floor_zs):
        for side in (-1, 1):
            add_box(f"FloorSlab_{idx}_{side}", (side * (shaft_w / 2 + 1.05), 0.25, fz),
                    (1.75, 2.3, 0.24), mats["Concrete"], bev=0.015, parent=root)
            add_box(f"FloorCut_{idx}_{side}", (side * (shaft_w / 2 + 1.05), -0.90, fz),
                    (1.76, 0.03, 0.25), mats["Concrete_CutFace"], bev=0.005, parent=root)
        # Architectural glass skyscraper curtain mullions on outer wings (visible in Scene 5 wide pullback!)
        if idx < len(floor_zs) - 1:
            mid_z = fz + 1.6
            for side in (-1, 1):
                add_box(f"ExtGlass_{idx}_{side}", (side * (shaft_w / 2 + 1.88), 0.25, mid_z),
                        (0.08, 2.1, 2.95), mats["Skyscraper_Glass"], bev=0.005, parent=root)
                add_box(f"ExtCol_{idx}_{side}", (side * (shaft_w / 2 + 1.92), -0.82, mid_z),
                        (0.14, 0.14, 3.2), mats["Forged_Iron"], bev=0.01, parent=root)
        # Stainless lobby door recess on back shaft wall
        if idx < len(floor_zs) - 1:
            add_box(f"LobbyDoorFrame_{idx}", (0, shaft_d / 2 - 0.19, fz + 1.25), (1.35, 0.06, 2.25), mats["Steel_Dark"], bev=0.01, parent=root)
            add_box(f"LobbyDoorL_{idx}", (-0.31, shaft_d / 2 - 0.21, fz + 1.22), (0.60, 0.04, 2.12), mats["Brushed_Steel"], bev=0.008, parent=root)
            add_box(f"LobbyDoorR_{idx}", (0.31, shaft_d / 2 - 0.21, fz + 1.22), (0.60, 0.04, 2.12), mats["Brushed_Steel"], bev=0.008, parent=root)
            # Small amber/warm hall indicator bar above each floor door
            add_box(f"FloorLamp_{idx}", (0, shaft_d / 2 - 0.23, fz + 2.48), (0.42, 0.03, 0.09), mats["Cabin_Light_Warm"], bev=0.005, parent=root)

    # Overhead machine-room slab & traction sheave silhouette at top (Z=10.8)
    add_box("Shaft_RoofSlab", (0, 0.1, 10.75), (shaft_w + 3.8, shaft_d + 0.2, 0.36), mats["Concrete"], bev=0.02, parent=root)
    add_cyl("Top_Sheave", (0, 0.0, 10.15), 0.56, 0.44, mats["Safety_Crimson"], verts=32, rot=(0, math.pi / 2, 0), bev=0.02, parent=root)

    # Pit Floor + Twin Yellow Hydraulic Spring Buffers at Z=-7.0
    add_box("Pit_Floor", (0, 0.1, -7.10), (shaft_w + 0.6, shaft_d, 0.24), mats["Concrete_Dark"], bev=0.02, parent=root)
    for bx in (-0.65, 0.65):
        add_cyl(f"PitBufBase_{bx}", (bx, 0.0, -6.72), 0.16, 0.52, mats["Safety_Yellow"], verts=20, parent=root)
        add_helical_spring(f"PitSpring_{bx}", (bx, 0.0, -6.30), 0.13, 0.58, 0.024, 5.5, mats["Forged_Iron"], parent=root)

    # Twin Machined T-Profile Guide Rails running vertically on Left & Right walls!
    for side, sname, rz in [(-1, "L", -math.pi / 2), (1, "R", math.pi / 2)]:
        add_t_rail(f"Shaft_TRail_{sname}", (side * (shaft_w / 2 - 0.04), 0.0, 1.8), shaft_h - 0.6,
                   mats["Guide_Rail_Steel"], rot_z=rz, scale_xy=1.15, parent=root)
        # Bolted steel rail brackets every 2.2m
        for bz in range(-5, 10, 2):
            add_box(f"RailBrkt_{sname}_{bz}", (side * (shaft_w / 2 - 0.03), 0.0, float(bz)),
                    (0.12, 0.30, 0.12), mats["Forged_Iron"], bev=0.008, parent=root)

    # Rear Counterweight moving opposite to cabin
    cw = make_empty("Counterweight_Rig", (0, 0.92, -0.8), root)
    add_box("CW_FrameL", (-0.52, 0, 0), (0.08, 0.24, 2.3), mats["Safety_Yellow"], bev=0.01, parent=cw)
    add_box("CW_FrameR", (0.52, 0, 0), (0.08, 0.24, 2.3), mats["Safety_Yellow"], bev=0.01, parent=cw)
    add_box("CW_FrameTop", (0, 0, 1.12), (1.12, 0.24, 0.10), mats["Safety_Yellow"], bev=0.01, parent=cw)
    add_box("CW_FrameBot", (0, 0, -1.12), (1.12, 0.24, 0.10), mats["Safety_Yellow"], bev=0.01, parent=cw)
    for pi in range(7):
        add_box(f"CW_Plate_{pi}", (0, 0, -0.82 + pi * 0.27), (0.94, 0.18, 0.22), mats["Forged_Iron"], bev=0.01, parent=cw)

    # HERO ELEVATOR CABIN ASSEMBLY
    cabin = make_empty("Cabin_Rig", (0, 0.0, 2.4), root)

    # Structural Steel Sling Frame (Heavy Upper Crosshead, Side Stiles, Lower Safety Plank)
    add_box("Sling_Crosshead", (0, 0, 1.48), (2.78, 0.36, 0.22), mats["Forged_Iron"], bev=0.015, parent=cabin)
    add_box("Sling_CrossheadStripe", (0, -0.185, 1.48), (2.55, 0.02, 0.07), mats["Safety_Yellow"], bev=0.003, parent=cabin)
    add_box("Sling_HitchPlate", (0, 0, 1.66), (0.72, 0.26, 0.14), mats["Steel_Dark"], bev=0.012, parent=cabin)
    for side in (-1, 1):
        add_box(f"Sling_Stile_{side}", (side * 1.32, 0, 0.0), (0.14, 0.24, 2.98), mats["Steel_Dark"], bev=0.01, parent=cabin)
    add_box("Sling_SafetyPlank", (0, 0, -1.48), (2.82, 0.42, 0.24), mats["Forged_Iron"], bev=0.015, parent=cabin)

    # Visible Crimson & Orange Under-Cabin Safety Brake Clamp Units straddling both T-Rails!
    brake_glows = []
    for side in (-1, 1):
        add_box(f"CabBrakeHousing_{side}", (side * 1.42, 0, -1.48), (0.34, 0.42, 0.38), mats["Safety_Crimson"], bev=0.018, parent=cabin)
        add_box(f"CabBrakeJaw_{side}", (side * 1.44, -0.02, -1.48), (0.18, 0.22, 0.28), mats["Brake_Jaw_Orange"], bev=0.01, parent=cabin)
        # Safe emerald LED indicator ring (visible in Scene 5!)
        gl = add_box(f"CabSafeGlow_{side}", (side * 1.42, -0.22, -1.48), (0.26, 0.04, 0.10), mats["Glow_Green_Safe"], bev=0.005, parent=cabin)
        brake_glows.append(gl)

    # Cabin Architectural Box (Brushed Steel Walls + Warm Interior + Glass Front Window!)
    add_box("Cab_Floor", (0, 0, -1.24), (2.28, 1.68, 0.16), mats["Plinth_Dark"], bev=0.015, parent=cabin)
    add_box("Cab_Roof", (0, 0, 1.24), (2.28, 1.68, 0.14), mats["Brushed_Steel"], bev=0.015, parent=cabin)
    add_box("Cab_BackWall", (0, 0.78, 0.0), (2.24, 0.10, 2.38), mats["Brushed_Steel"], bev=0.01, parent=cabin)
    add_box("Cab_LeftWall", (-1.08, 0.0, 0.0), (0.10, 1.60, 2.38), mats["Brushed_Steel"], bev=0.01, parent=cabin)
    add_box("Cab_RightWall", (1.08, 0.0, 0.0), (0.10, 1.60, 2.38), mats["Brushed_Steel"], bev=0.01, parent=cabin)
    # Warm wood interior accent panel & stainless handrail inside cabin
    add_box("Cab_WoodPanel", (0, 0.71, 0.05), (1.82, 0.04, 1.92), mats["Warm_Wood"], bev=0.01, parent=cabin)
    add_cyl("Cab_Handrail", (0, 0.58, -0.18), 0.032, 1.72, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=cabin)
    # Control panel inside right wall
    add_box("Cab_Buttons", (1.01, -0.22, -0.05), (0.04, 0.24, 0.62), mats["Plinth_Dark"], bev=0.006, parent=cabin)
    # Glass front sliding doors with stainless perimeter frames (clear enough to see warm cabin interior!)
    add_box("Cab_FrontFrameL", (-0.92, -0.80, 0.0), (0.28, 0.08, 2.36), mats["Brushed_Steel"], bev=0.01, parent=cabin)
    add_box("Cab_FrontFrameR", (0.92, -0.80, 0.0), (0.28, 0.08, 2.36), mats["Brushed_Steel"], bev=0.01, parent=cabin)
    add_box("Cab_DoorGlassL", (-0.39, -0.80, -0.02), (0.74, 0.03, 2.18), mats["Cabin_Glass"], bev=0.004, parent=cabin)
    add_box("Cab_DoorGlassR", (0.39, -0.80, -0.02), (0.74, 0.03, 2.18), mats["Cabin_Glass"], bev=0.004, parent=cabin)

    # Interior ceiling lights (Warm normal light + Urgent red alert light swapped at snap!)
    light_warm_mesh = add_box("Cab_CeilingWarm", (0, 0.05, 1.15), (1.55, 0.95, 0.04), mats["Cabin_Light_Warm"], bev=0.005, parent=cabin)
    light_alert_mesh = add_box("Cab_CeilingAlert", (0, 0.05, 1.14), (1.55, 0.95, 0.04), mats["Cabin_Light_Alert"], bev=0.005, parent=cabin)

    # 8 Steel Hoist Cables (split into Upper Retracting Segment & Lower Broken Stubs for realistic SNAP!)
    cables_upper = make_empty("StageA_CablesUpper", (0, 0, 4.10), root)
    cables_lower = make_empty("StageA_CablesLower", (0, 0, 1.72), cabin)
    for i in range(8):
        ox = -0.28 + i * 0.08
        add_cyl(f"ShaftCabUp_{i}", (ox, 0, 3.0), 0.015, 6.0, mats["Wire_Rope"], verts=10, bev=0.0, parent=cables_upper)
        add_cyl(f"ShaftCabLo_{i}", (ox, 0, 0.16), 0.015, 0.32, mats["Wire_Rope"], verts=10, bev=0.0, parent=cables_lower)

    # Snap Spark Flash Cluster right at top hitch plate (sleek thin radial spark streaks!)
    snap_sparks = make_empty("StageA_SnapSparks", (0, -0.15, 4.18), root)
    for si in range(16):
        ang = (si / 16.0) * 2.0 * math.pi
        dist = 0.24 + (si % 3) * 0.14
        add_box(f"SnapSpk_{si}", (math.cos(ang) * dist, -0.05, math.sin(ang) * dist * 0.72),
                (0.011, 0.011, 0.22 + (si % 3) * 0.08), mats["Glow_Spark"],
                rot=(0.0, math.pi / 2 - ang, 0), bev=0.0, parent=snap_sparks)

    # ---- ANIMATION: SCENE 0 (f0..bf[1]) + SCENE 5 (bf[5]..bf[6]) ----
    f0_start, f0_end = bf[0] + 1, bf[1]
    f_snap = f0_start + int((f0_end - f0_start) * 0.36)  # Right on "kabel lift putus"!
    f_fall_start = f_snap + 4

    # Cabin position: gentle hover -> snap dip -> dramatic freefall drop!
    kf(cabin, "location", f0_start, Vector((0, 0, 2.2)))
    kf(cabin, "location", f_snap - 1, Vector((0, 0, 2.45)))
    kf(cabin, "location", f_fall_start, Vector((0, 0, 2.25)))
    kf(cabin, "location", f0_end, Vector((0, 0, -4.6)))
    # Counterweight shoots up as cabin falls
    kf(cw, "location", f0_start, Vector((0, 0.92, -0.8)))
    kf(cw, "location", f_snap, Vector((0, 0.92, -0.95)))
    kf(cw, "location", f0_end, Vector((0, 0.92, 4.2)))

    # Cables stay attached until f_snap, then upper cables whip UP and shrink while snap sparks explode!
    kf(cables_upper, "location", f0_start, Vector((0, 0, 3.85)))
    kf(cables_upper, "location", f_snap - 1, Vector((0, 0, 4.10)))
    kf(cables_upper, "location", f_snap + 10, Vector((0, 0, 6.20)))
    kf(cables_upper, "rotation_euler", f_snap - 1, Euler((0, 0, 0)))
    kf(cables_upper, "rotation_euler", f_snap + 6, Euler((0.08, -0.14, 0)))
    kf(cables_upper, "rotation_euler", f_snap + 16, Euler((-0.05, 0.09, 0)))

    # Snap sparks burst for ~12 frames right at cable snap
    kf(snap_sparks, "scale", f0_start, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(snap_sparks, "scale", f_snap - 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(snap_sparks, "scale", f_snap, Vector((1.25, 1.25, 1.25)), "BEZIER")
    kf(snap_sparks, "scale", f_snap + 8, Vector((1.8, 1.8, 1.8)), "BEZIER")
    kf(snap_sparks, "scale", f_snap + 13, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Cabin ceiling light flips from Warm -> Urgent Red right on snap!
    kf(light_warm_mesh, "scale", f0_start, Vector((1, 1, 1)), "CONSTANT")
    kf(light_warm_mesh, "scale", f_snap, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(light_alert_mesh, "scale", f0_start, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(light_alert_mesh, "scale", f_snap, Vector((1, 1, 1)), "CONSTANT")

    # Hide green safe brake LEDs in Scene 0, light them up brightly in Scene 5!
    for gl in brake_glows:
        kf(gl, "scale", f0_start, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Scene 5 (bf[5]..bf[6]): Heroic locked & safe cabin mid-shaft!
    f5_start, f5_end = bf[5] + 1, bf[6]
    kf(cabin, "location", f5_start, Vector((0, 0, 1.05)), "CONSTANT")
    kf(cabin, "location", f5_end, Vector((0, 0, 1.05)), "LINEAR")
    kf(cw, "location", f5_start, Vector((0, 0.92, 0.4)), "CONSTANT")
    kf(cables_upper, "location", f5_start, Vector((0, 0, 2.75)), "CONSTANT")
    kf(cables_upper, "rotation_euler", f5_start, Euler((0, 0, 0)), "CONSTANT")
    kf(light_warm_mesh, "scale", f5_start, Vector((1, 1, 1)), "CONSTANT")
    kf(light_alert_mesh, "scale", f5_start, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    for gl in brake_glows:
        kf(gl, "scale", f5_start, Vector((1.0, 1.0, 1.0)), "CONSTANT")
        kf(gl, "scale", f5_start + 12, Vector((1.25, 1.25, 1.25)), "BEZIER")
        kf(gl, "scale", f5_start + 24, Vector((1.0, 1.0, 1.0)), "BEZIER")

    return {"cabin": cabin}


# ==============================================================================
# STAGE B (X = 35): 8 TRUE BRAIDED STEEL HOIST CABLES ON GROOVED TRACTION SHEAVE
# Scene 1: Shows all 8 cables carrying load -> 7 detach -> ONLY 1 holds rock-solid!
# ==============================================================================
def build_stage_b_cables(mats, bf):
    cx = 35.0
    root = make_empty("StageB_Cables", (cx, 0, 0))
    add_studio_backdrop("StageB", cx, -2.5, mats, size=24.0)
    add_stage_lights("StageB", cx, cz=0.6, key_energy=1150, fill_energy=480, rim_energy=580)

    # Heavy Overhead Steel Support Gantry + Pillow-Block Bearings
    add_box("Gantry_Beam", (0, 0.25, 3.15), (4.4, 0.42, 0.26), mats["Forged_Iron"], bev=0.018, parent=root)
    for side in (-1, 1):
        add_box(f"Gantry_Leg_{side}", (side * 2.0, 0.25, 0.35), (0.24, 0.38, 5.7), mats["Steel_Dark"], bev=0.015, parent=root)
        add_box(f"BearingBlock_{side}", (side * 1.48, 0.0, 2.62), (0.24, 0.46, 0.56), mats["Forged_Iron"], bev=0.018, parent=root)
        add_cyl(f"BearingCap_{side}", (side * 1.48, 0.0, 2.52), 0.16, 0.30, mats["Machined_Brass"], rot=(0, math.pi / 2, 0), parent=root)

    # Rotating Grooved Cast-Iron Traction Sheave (8 machined grooves!)
    sheave = make_empty("Traction_Sheave", (0, 0.0, 2.52), root)
    add_cyl("Sheave_Axle", (0, 0, 0), 0.11, 3.25, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=sheave)
    # Main cylindrical drum + 9 divider flanges creating 8 crisp cable grooves!
    add_cyl("Sheave_Drum", (0, 0, 0), 0.52, 2.38, mats["Forged_Iron"], verts=36, rot=(0, math.pi / 2, 0), bev=0.01, parent=sheave)
    for fi in range(9):
        fx = -1.12 + fi * 0.28
        add_cyl(f"Sheave_Flange_{fi}", (fx, 0, 0), 0.62, 0.045, mats["Safety_Crimson"] if fi in (0, 8) else mats["Steel_Dark"],
                verts=36, rot=(0, math.pi / 2, 0), bev=0.008, parent=sheave)

    # Suspended Load Crosshead Beam + Heavy Scaled Elevator Weight Block
    load_rig = make_empty("Cable_LoadRig", (0, -0.52, -0.65), root)
    add_box("Load_Crossbar", (0, 0, 0.0), (2.48, 0.34, 0.22), mats["Forged_Iron"], bev=0.016, parent=load_rig)
    add_box("Load_YellowBar", (0, -0.175, 0.0), (2.36, 0.025, 0.07), mats["Safety_Yellow"], bev=0.004, parent=load_rig)
    # Heavy Cabin Mass Block underneath crossbar
    add_box("Load_MassBody", (0, 0.0, -0.78), (2.10, 0.92, 1.18), mats["Brushed_Steel"], bev=0.03, parent=load_rig)
    add_box("Load_MassTrim", (0, -0.465, -0.78), (1.85, 0.04, 0.22), mats["Safety_Yellow"], bev=0.008, parent=load_rig)
    add_box("Load_MassGlass", (0, -0.465, -0.50), (1.42, 0.03, 0.42), mats["Cabin_Glass"], bev=0.005, parent=load_rig)
    for side in (-1, 1):
        add_box(f"Load_Strut_{side}", (side * 0.88, 0, -0.16), (0.14, 0.22, 0.24), mats["Steel_Dark"], bev=0.01, parent=load_rig)

    # 8 TRUE HELICAL BRAIDED STEEL HOIST CABLES (#0 = Hero #1 cable on left, #1..#7 detach one-by-one!)
    cables = []
    cyan_rings = []
    hero_gold_ring = None
    for i in range(8):
        x_pos = -0.98 + i * 0.28
        cab_empty = make_empty(f"HoistCable_{i+1}", (x_pos, -0.52, 0.96), root)
        rope_mat = mats["Wire_Rope"]
        add_braided_wire_rope(f"Braid_{i+1}", (0, 0, 0.0), 3.15, 0.056, rope_mat, strands=4, turns=9.0, segs=44, parent=cab_empty)
        # Machined tapered brass shackle socket + equalizer coil spring at bottom hitch!
        add_cyl(f"Socket_{i+1}", (0, 0, -1.36), 0.072, 0.22, mats["Machined_Brass"], verts=18, parent=cab_empty)
        add_helical_spring(f"EqSpring_{i+1}", (0, 0, -1.56), 0.072, 0.22, 0.015, 4.0, mats["Safety_Crimson"], parent=cab_empty)
        # Glowing load-distribution ring along each cable
        rg = add_torus(f"LoadRing_{i+1}", (0, 0, 0.15), 0.088, 0.014, mats["Glow_Cyan"], maj_seg=22, min_seg=8, parent=cab_empty)
        cables.append(cab_empty)
        cyan_rings.append(rg)
        if i == 0:
            hero_gold_ring = add_torus("HeroSingleRing", (0, 0, 0.0), 0.105, 0.022, mats["Wire_Rope_Gold"], maj_seg=28, min_seg=10, parent=cab_empty)

    # ---- ANIMATION: SCENE 1 (bf[1]..bf[2]) ----
    f1_s, f1_e = bf[1] + 1, bf[2]
    dur = f1_e - f1_s
    f_detach_start = f1_s + int(dur * 0.50)  # Right on "dan satu kabel aja udah kuat nahan beban penuh"!

    # Sheave gently rotates smoothly during first half
    kf(sheave, "rotation_euler", f1_s, Euler((0, 0, 0)))
    kf(sheave, "rotation_euler", f_detach_start, Euler((1.6, 0, 0)))
    kf(sheave, "rotation_euler", f1_e, Euler((1.8, 0, 0)))

    # Cyan tension rings glide down cables 1..8 during first half
    for i, rg in enumerate(cyan_rings):
        kf(rg, "location", f1_s, Vector((0, 0, 1.0 - (i % 2) * 0.3)))
        kf(rg, "location", f_detach_start, Vector((0, 0, -1.0)))
        if i > 0:
            kf(rg, "scale", f_detach_start + (7 - i) * 5, Vector((1, 1, 1)), "CONSTANT")
            kf(rg, "scale", f_detach_start + (7 - i) * 5 + 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")
        else:
            kf(rg, "scale", f_detach_start + 30, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Cables #8 down to #2 cleanly snap/retract upward one-by-one and vanish cleanly above the drum!
    for idx_from_right, ci in enumerate(range(7, 0, -1)):
        c_obj = cables[ci]
        x_pos = -0.98 + ci * 0.28
        fd = f_detach_start + idx_from_right * 5
        kf(c_obj, "location", f1_s, Vector((x_pos, -0.52, 0.96)), "CONSTANT")
        kf(c_obj, "location", fd, Vector((x_pos, -0.52, 0.96)), "BEZIER")
        kf(c_obj, "location", fd + 10, Vector((x_pos, -0.52, 5.20)), "BEZIER")
        kf(c_obj, "scale", f1_s, Vector((1, 1, 1)), "CONSTANT")
        kf(c_obj, "scale", fd + 8, Vector((1, 1, 1)), "CONSTANT")
        kf(c_obj, "scale", fd + 11, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Single remaining Hero Cable #1 glows warm golden safety ring!
    kf(hero_gold_ring, "scale", f1_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(hero_gold_ring, "scale", f_detach_start + 26, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(hero_gold_ring, "scale", f_detach_start + 34, Vector((1.25, 1.25, 1.25)), "BEZIER")
    kf(hero_gold_ring, "location", f_detach_start + 34, Vector((0, 0, 0.85)), "BEZIER")
    kf(hero_gold_ring, "location", f1_e, Vector((0, 0, -0.85)), "BEZIER")

    # Heavy Load Block dips subtly with realistic damped spring bounce when down to 1 cable, then HOLDS ROCK SOLID!
    f_dip = f_detach_start + 32
    kf(load_rig, "location", f1_s, Vector((0, -0.52, -0.65)))
    kf(load_rig, "location", f_dip - 4, Vector((0, -0.52, -0.65)))
    kf(load_rig, "location", f_dip + 4, Vector((0, -0.52, -0.84)))
    kf(load_rig, "location", f_dip + 10, Vector((0, -0.52, -0.71)))
    kf(load_rig, "location", f_dip + 16, Vector((0, -0.52, -0.76)))
    kf(load_rig, "location", f1_e, Vector((0, -0.52, -0.75)))
    # Slight tilt toward left single cable then stabilizes
    kf(load_rig, "rotation_euler", f_dip - 4, Euler((0, 0, 0)))
    kf(load_rig, "rotation_euler", f_dip + 6, Euler((0, 0.045, 0)))
    kf(load_rig, "rotation_euler", f_dip + 18, Euler((0, 0.015, 0)))


# ==============================================================================
# STAGE C (X = 70): MACHINE-ROOM OVERSPEED GOVERNOR ASSEMBLY
# Scene 2 (Normal steady spin hero close-up) + Scene 3A (Overspeed -> Centrifugal Lock!)
# ==============================================================================
def build_stage_c_governor(mats, bf):
    cx = 70.0
    root = make_empty("StageC_Governor", (cx, 0, 0))
    add_studio_backdrop("StageC", cx, -2.1, mats, size=24.0)
    add_stage_lights("StageC", cx, cz=0.35, key_energy=1150, fill_energy=520, rim_energy=600)

    # Heavy Bolted Cast-Iron Pedestal Baseplate + Rear Stanchion (front 100% open!)
    add_box("Gov_Baseplate", (0, 0.15, -1.92), (3.3, 1.8, 0.24), mats["Forged_Iron"], bev=0.02, parent=root)
    for bx in (-1.35, 1.35):
        for by in (-0.52, 0.78):
            add_cyl(f"Gov_Bolt_{bx}_{by}", (bx, by, -1.76), 0.08, 0.10, mats["Brushed_Steel"], verts=6, parent=root)
    add_box("Gov_StandRear", (0, 0.68, -0.62), (0.68, 0.36, 2.45), mats["Steel_Dark"], bev=0.025, parent=root)
    add_cyl("Gov_MainAxle", (0, 0.28, 0.42), 0.13, 0.96, mats["Brushed_Steel"], rot=(math.pi / 2, 0, 0), parent=root)

    # STATIONARY OUTER NOTCHED RATCHET CATCH-RING (16 inward-facing precision steel ratchet teeth!)
    ratchet_center = make_empty("Gov_RatchetRing", (0, 0.02, 0.42), root)
    add_torus("Ratchet_OuterRim", (0, 0, 0), 1.44, 0.11, mats["Forged_Iron"], rot=(math.pi / 2, 0, 0), maj_seg=48, min_seg=14, parent=ratchet_center)
    add_torus("Ratchet_AccentRim", (0, -0.09, 0), 1.44, 0.026, mats["Safety_Yellow"], rot=(math.pi / 2, 0, 0), maj_seg=48, min_seg=10, parent=ratchet_center)
    for side in (-1, 1):
        add_box(f"Ratchet_Foot_{side}", (side * 0.96, 0.08, -1.62), (0.28, 0.34, 1.15), mats["Forged_Iron"],
                rot=(0, side * 0.32, 0), bev=0.015, parent=ratchet_center)
    for ti in range(16):
        ang = (ti / 16.0) * 2.0 * math.pi
        r_tooth = 1.29
        tx = math.cos(ang) * r_tooth
        tz = math.sin(ang) * r_tooth
        add_box(f"Ratchet_Tooth_{ti}", (tx, 0, tz), (0.15, 0.16, 0.11), mats["Brushed_Steel"],
                rot=(0, -ang + 0.32, 0), bev=0.008, parent=ratchet_center)

    # SPINNING OPEN-SPOKED CRIMSON OVERSPEED GOVERNOR FLYWHEEL! (Hollow rim so all 5 spokes & flyweights shine!)
    wheel = make_empty("Gov_Wheel", (0, 0.02, 0.42), root)
    add_torus("Wheel_RimFront", (0, -0.08, 0), 1.04, 0.068, mats["Safety_Crimson"], rot=(math.pi / 2, 0, 0), maj_seg=44, min_seg=14, parent=wheel)
    add_torus("Wheel_RimBack", (0, 0.08, 0), 1.04, 0.068, mats["Safety_Crimson"], rot=(math.pi / 2, 0, 0), maj_seg=44, min_seg=14, parent=wheel)
    # Hollow grooved inner rope-bed torus (does NOT fill center disc!)
    add_torus("Wheel_GrooveBed", (0, 0.0, 0), 0.97, 0.062, mats["Steel_Dark"], rot=(math.pi / 2, 0, 0), maj_seg=44, min_seg=12, parent=wheel)
    # Central machined crimson hub + brass hex nut
    add_cyl("Wheel_Hub", (0, 0.0, 0), 0.25, 0.22, mats["Safety_Crimson"], verts=28, rot=(math.pi / 2, 0, 0), bev=0.015, parent=wheel)
    add_cyl("Wheel_CenterCap", (0, -0.14, 0), 0.13, 0.08, mats["Machined_Brass"], verts=6, rot=(math.pi / 2, 0, 0), bev=0.008, parent=wheel)
    # 5 Crisp Open Cast-Crimson Spokes
    for si in range(5):
        ang = (si / 5.0) * 2.0 * math.pi + 0.31
        sx = math.cos(ang) * 0.58
        sz = math.sin(ang) * 0.58
        add_box(f"Wheel_Spoke_{si}", (sx, 0.05, sz), (0.76, 0.075, 0.11), mats["Safety_Crimson"],
                rot=(0, -ang, 0), bev=0.012, parent=wheel)

    # 2 ARTICULATED BRASS CENTRIFUGAL FLYWEIGHTS
    # Rest cleanly INSIDE the wheel rim (r <= 0.88) during Scene 2 -> swing OUTWARD into ratchet teeth (r = 1.26) in Scene 3A!
    flyweights = []
    springs = []
    for idx, side in enumerate((1, -1)):
        piv_x = side * 0.58
        piv_z = 0.0
        fw = make_empty(f"Flyweight_{idx}", (piv_x, -0.07, piv_z), wheel)
        add_cyl(f"FW_PivotPin_{idx}", (0, 0, 0), 0.058, 0.16, mats["Brushed_Steel"], rot=(math.pi / 2, 0, 0), parent=fw)
        # Crescent brass pendulum curving tangentially INSIDE the rim (from pivot (0.58,0) toward (0.40, 0.68))
        arm_pts = [
            (-0.07, -0.06), (0.07, -0.06),
            (0.09, 0.26), (-0.04, 0.66),
            (-0.22, 0.72), (-0.26, 0.56),
            (-0.14, 0.22), (-0.07, 0.05)
        ]
        if side == -1:
            arm_pts = [(-x, -z) for (x, z) in arm_pts]
        add_extruded_profile(f"FW_BrassArm_{idx}", arm_pts, 0.10, mats["Machined_Brass"], loc=(0, 0, 0), bev=0.012, parent=fw)
        # Hardened Safety-Orange Locking Pawl Tip protruding outward when swung!
        tip_x = side * (-0.16)
        tip_z = side * 0.74
        add_box(f"FW_PawlTip_{idx}", (tip_x, 0, tip_z), (0.14, 0.11, 0.15), mats["Brake_Jaw_Orange"],
                rot=(0, -0.45, 0), bev=0.008, parent=fw)
        flyweights.append(fw)

        # Visible helical steel calibration spring connecting hub rim to flyweight!
        sp = add_helical_spring(f"FW_Spring_{idx}", (side * 0.28, -0.07, side * 0.24),
                                0.048, 0.44, 0.012, 6.0, mats["Brushed_Steel"],
                                rot=(0, 0.65, 0), parent=wheel)
        springs.append(sp)

    # Governor Steel Wire Rope running down left & right sides into shaft + Rope Clamp Jaw
    add_braided_wire_rope("GovRope_L", (-1.04, 0.02, -0.95), 2.8, 0.042, mats["Wire_Rope"], strands=4, turns=9.0, segs=36, parent=root)
    add_braided_wire_rope("GovRope_R", (1.04, 0.02, -0.95), 2.8, 0.042, mats["Wire_Rope"], strands=4, turns=9.0, segs=36, parent=root)
    rope_clamp = add_box("Gov_RopeClamp", (-1.24, 0.02, -0.82), (0.24, 0.26, 0.36), mats["Brake_Jaw_Orange"], bev=0.015, parent=root)

    # Red-Amber Lock Alert Halo Ring (lights up right when governor locks!)
    lock_halo = add_torus("Gov_LockHalo", (0, -0.14, 0.42), 1.44, 0.032, mats["Glow_Red_Alert"],
                          rot=(math.pi / 2, 0, 0), maj_seg=48, min_seg=10, parent=root)

    # ---- ANIMATION: SCENE 2 (bf[2]..bf[3]) + SCENE 3A (bf[3]..f3_mid) ----
    f2_s, f2_e = bf[2] + 1, bf[3]
    f3_s, f3_e = bf[3] + 1, bf[4]
    f3_mid = f3_s + int((f3_e - f3_s) * 0.52)
    f_lock = f3_s + int((f3_mid - f3_s) * 0.62)

    # Scene 2: Smooth safe rotation, flyweights tucked neatly INSIDE the crimson wheel!
    kf(wheel, "rotation_euler", f2_s, Euler((0, 0, 0)), "LINEAR")
    kf(wheel, "rotation_euler", f2_e, Euler((0, 7.5 * math.pi, 0)), "LINEAR")

    # Scene 3A: Accelerates rapidly -> SLAMS DEAD STOP at f_lock with micro-jolt!
    kf(wheel, "rotation_euler", f3_s, Euler((0, 7.5 * math.pi, 0)), "BEZIER")
    kf(wheel, "rotation_euler", f_lock - 2, Euler((0, 14.8 * math.pi, 0)), "BEZIER")
    kf(wheel, "rotation_euler", f_lock, Euler((0, 15.15 * math.pi, 0)), "BEZIER")
    kf(wheel, "rotation_euler", f_lock + 3, Euler((0, 15.05 * math.pi, 0)), "BEZIER")
    kf(wheel, "rotation_euler", f3_mid, Euler((0, 15.08 * math.pi, 0)), "LINEAR")

    # Flyweights stay tucked INSIDE rim (rot_y=0) during Scene 2 -> fling OUTWARD (+0.95 rad) into ratchet teeth at f_lock!
    for idx, fw in enumerate(flyweights):
        kf(fw, "rotation_euler", f2_s, Euler((0, 0.0, 0)), "LINEAR")
        kf(fw, "rotation_euler", f2_e, Euler((0, 0.08, 0)), "LINEAR")
        kf(fw, "rotation_euler", f3_s + 8, Euler((0, 0.25, 0)), "BEZIER")
        kf(fw, "rotation_euler", f_lock, Euler((0, 0.96, 0)), "BEZIER")  # Swung outward -> pawls bite r=1.27 ratchet teeth!
        kf(fw, "rotation_euler", f3_mid, Euler((0, 0.96, 0)), "LINEAR")

    for sp in springs:
        kf(sp, "scale", f2_s, Vector((1, 1, 1)), "LINEAR")
        kf(sp, "scale", f3_s, Vector((1, 1, 1)), "BEZIER")
        kf(sp, "scale", f_lock, Vector((1.0, 1.0, 1.52)), "BEZIER")

    # Rope clamp snaps inward onto governor rope at f_lock
    kf(rope_clamp, "location", f2_s, Vector((-1.26, 0.02, -0.82)), "CONSTANT")
    kf(rope_clamp, "location", f_lock - 2, Vector((-1.26, 0.02, -0.82)), "BEZIER")
    kf(rope_clamp, "location", f_lock + 2, Vector((-1.08, 0.02, -0.82)), "BEZIER")

    # Red lock halo flashes ON at f_lock
    kf(lock_halo, "scale", f2_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(lock_halo, "scale", f_lock - 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(lock_halo, "scale", f_lock, Vector((1.02, 1.02, 1.02)), "BEZIER")
    kf(lock_halo, "scale", f_lock + 6, Vector((1.07, 1.07, 1.07)), "BEZIER")
    kf(lock_halo, "scale", f3_mid, Vector((1.01, 1.01, 1.01)), "BEZIER")

    return {"f3_mid": f3_mid}


# ==============================================================================
# STAGE D (X = 105): UNDER-CABIN SAFETY PLANK & LINKAGE LEVER PULL (Scene 3B)
# Shows taut governor rope yanking the crimson lever UP -> driving brake push-rods!
# ==============================================================================
def build_stage_d_linkage(mats, bf, f3_mid):
    cx = 105.0
    root = make_empty("StageD_Linkage", (cx, 0, 0))
    add_studio_backdrop("StageD", cx, -2.5, mats, size=24.0)
    add_stage_lights("StageD", cx, cz=0.0, key_energy=1150, fill_energy=500, rim_energy=580)

    # Bottom portion of Elevator Cabin + Massive Structural Steel Safety Plank
    add_box("D_CabFloor", (0, 0.25, 1.25), (3.1, 1.8, 0.52), mats["Brushed_Steel"], bev=0.025, parent=root)
    add_box("D_CabTrim", (0, -0.66, 1.22), (2.95, 0.04, 0.14), mats["Safety_Yellow"], bev=0.005, parent=root)
    add_box("D_SafetyPlank", (0, 0.12, 0.56), (3.65, 0.56, 0.34), mats["Forged_Iron"], bev=0.02, parent=root)

    # Twin Vertical T-Profile Steel Guide Rails running cleanly through both sides!
    for side, sname, rz in [(-1, "L", -math.pi / 2), (1, "R", math.pi / 2)]:
        add_t_rail(f"D_TRail_{sname}", (side * 1.62, 0.0, 0.0), 5.8, mats["Guide_Rail_Steel"], rot_z=rz, scale_xy=1.35, parent=root)
        # Heavy Forged Safety Brake Block Housing under both ends of safety plank
        add_box(f"D_BrakeBox_{sname}", (side * 1.56, 0.12, -0.04), (0.58, 0.58, 0.62), mats["Steel_Dark"], bev=0.018, parent=root)

    # Horizontal Torsion Cross-Shaft running across underneath the safety plank!
    cross_shaft = make_empty("D_CrossShaft", (0, -0.22, 0.18), root)
    add_cyl("D_ShaftBar", (0, 0, 0), 0.075, 3.15, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=cross_shaft)
    # Bearing brackets holding cross-shaft
    for bx in (-1.05, 1.05):
        add_box(f"D_ShaftBrkt_{bx}", (bx, -0.18, 0.32), (0.14, 0.26, 0.36), mats["Forged_Iron"], bev=0.01, parent=root)

    # Crimson Actuator Lever Arm on right end (pulled UPWARD by taut governor rope!)
    lever_pivot = make_empty("D_ActuatorLever", (1.05, -0.26, 0.18), root)
    add_box("D_LeverArm", (0.48, 0, 0), (1.06, 0.12, 0.15), mats["Safety_Crimson"], bev=0.015, parent=lever_pivot)
    add_cyl("D_LeverPivotHub", (0, 0, 0), 0.14, 0.18, mats["Machined_Brass"], rot=(math.pi / 2, 0, 0), parent=lever_pivot)
    add_cyl("D_LeverRopePin", (0.94, 0, 0), 0.065, 0.18, mats["Brushed_Steel"], rot=(math.pi / 2, 0, 0), parent=lever_pivot)

    # Taut Vertical Governor Rope pulling UP on the right tip of the lever + Glowing Upward Pull Arrow!
    gov_rope_pull = add_braided_wire_rope("D_GovRope", (1.98, -0.26, 1.85), 3.4, 0.042, mats["Wire_Rope_Gold"], strands=4, turns=10.0, segs=40, parent=root)
    pull_arrow = add_3d_arrow("D_PullArrow", (2.22, -0.28, 0.25), 1.05, 0.065, mats["Arrow_Clamp"], rot=(0, 0, 0), parent=root)

    # Twin Vertical Push-Rods + Safety-Yellow Wedge Jaws rising up into Brake Housings!
    wedges = []
    for side in (-1, 1):
        w_rig = make_empty(f"D_WedgeRig_{side}", (side * 1.48, -0.14, -0.34), root)
        add_cyl(f"D_PushRod_{side}", (0, -0.06, 0.15), 0.045, 0.56, mats["Safety_Crimson"], parent=w_rig)
        add_box(f"D_WedgeJaw_{side}", (0, 0.02, -0.04), (0.24, 0.26, 0.34), mats["Brake_Jaw_Orange"], bev=0.012, parent=w_rig)
        wedges.append(w_rig)

    # ---- ANIMATION: SCENE 3B (f3_mid..bf[4]) ----
    f3b_s, f3b_e = f3_mid + 1, bf[4]
    f_yank = f3b_s + int((f3b_e - f3b_s) * 0.22)
    f_yank_done = f3b_s + int((f3b_e - f3b_s) * 0.72)

    kf(lever_pivot, "rotation_euler", f3b_s, Euler((0, 0.22, 0)), "BEZIER")
    kf(lever_pivot, "rotation_euler", f_yank, Euler((0, 0.18, 0)), "BEZIER")
    kf(lever_pivot, "rotation_euler", f_yank_done, Euler((0, -0.46, 0)), "BEZIER")  # YANKED UPWARD!
    kf(lever_pivot, "rotation_euler", f3b_e, Euler((0, -0.48, 0)), "BEZIER")

    kf(cross_shaft, "rotation_euler", f_yank, Euler((0, 0, 0)), "BEZIER")
    kf(cross_shaft, "rotation_euler", f_yank_done, Euler((-0.9, 0, 0)), "BEZIER")

    kf(gov_rope_pull, "location", f_yank, Vector((1.98, -0.26, 1.65)), "BEZIER")
    kf(gov_rope_pull, "location", f_yank_done, Vector((1.98, -0.26, 2.25)), "BEZIER")

    kf(pull_arrow, "location", f_yank, Vector((2.22, -0.28, -0.15)), "BEZIER")
    kf(pull_arrow, "location", f_yank_done, Vector((2.22, -0.28, 0.65)), "BEZIER")

    for side, w_rig in zip((-1, 1), wedges):
        kf(w_rig, "location", f_yank, Vector((side * 1.48, -0.14, -0.42)), "BEZIER")
        kf(w_rig, "location", f_yank_done, Vector((side * 1.48, -0.14, 0.04)), "BEZIER")


# ==============================================================================
# STAGE E (X = 140): THE MONEY SHOT — ULTRA-MACRO SERRATED WEDGE BRAKE CUTAWAY
# Scene 4: Serrated wedge jaws bite the brushed steel T-rail + glowing sparks
#          + 3D Force Arrows (Self-Energizing Wedge Physics) + Power-Outage Test!
# ==============================================================================
def build_stage_e_brake_macro(mats, bf):
    cx = 140.0
    root = make_empty("StageE_BrakeMacro", (cx, 0, 0))
    add_studio_backdrop("StageE", cx, -2.8, mats, size=24.0)
    lights = add_stage_lights("StageE", cx, cz=0.2, key_energy=1250, fill_energy=540, rim_energy=680)

    # VERTICAL BRUSHED-STEEL T-PROFILE GUIDE RAIL IN DEAD CENTER!
    # Rail is stationary relative to shaft; we animate subtle speed-stripes moving UP during slide, then DEAD STOP!
    rail_group = make_empty("E_GuideRail", (0, 0.08, 0.0), root)
    # Center blade facing forward (-Y) so jaws clamp its LEFT (-X) and RIGHT (+X) machined faces!
    add_box("E_RailFlangeRear", (0, 0.56, 0), (1.35, 0.16, 7.6), mats["Steel_Dark"], bev=0.015, parent=rail_group)
    add_box("E_RailBlade", (0, 0.04, 0), (0.28, 0.92, 7.6), mats["Guide_Rail_Steel"], bev=0.012, parent=rail_group)
    # Subtle horizontal brushed-steel gauge rings moving upward on rail to visually show cabin falling -> dead stop!
    rail_scroll = make_empty("E_RailScroll", (0, 0.0, 0.0), rail_group)
    for ri in range(-6, 7):
        add_box(f"E_RailMark_{ri}", (0, 0.50, ri * 0.65), (1.38, 0.04, 0.045), mats["Forged_Iron"], bev=0.004, parent=rail_scroll)

    # HEAVY FORGED TAPERED SAFETY-BLOCK HOUSING (Cutaway open in front!)
    # Moves downward slightly when gravity arrow pushes it to show self-energizing tightening!
    housing = make_empty("E_BrakeHousing", (0, 0.0, 0.05), root)
    # Back heavy cast plate behind the rail blade
    add_box("E_HousingRear", (0, 0.34, 0.0), (2.75, 0.24, 2.25), mats["Forged_Iron"], bev=0.02, parent=housing)
    # Left & Right Inclined Wedge-Ramp Side Walls (16° internal taper narrowing toward the TOP!)
    for side, sname in [(-1, "L"), (1, "R")]:
        # Tapered profile in XZ plane extruded along Y!
        pts = [
            (side * 0.54, 1.05),
            (side * 1.38, 1.05),
            (side * 1.38, -1.05),
            (side * 0.88, -1.05),
        ]
        if side == -1:
            pts = list(reversed(pts))
        add_extruded_profile(f"E_TaperWall_{sname}", pts, 0.82, mats["Forged_Iron"], loc=(0, -0.08, 0), bev=0.018, parent=housing)
        # Machined brass low-friction wear-liner sitting 100% FLUSH against the 16-deg inward-narrowing inner steel ramp!
        liner_x = side * 0.71
        add_box(f"E_BrassLiner_{sname}", (liner_x, -0.06, 0.0), (0.055, 0.72, 2.08), mats["Machined_Brass"],
                rot=(0, -side * 0.16, 0), bev=0.008, parent=housing)
        # External Heavy Disc/Coil Compression Spring on outer flanks!
        add_helical_spring(f"E_SideSpring_{sname}", (side * 1.56, -0.06, 0.0), 0.18, 0.42, 0.036, 4.0,
                           mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=housing)
        add_box(f"E_SpringCap_{sname}", (side * 1.80, -0.06, 0.0), (0.08, 0.46, 0.52), mats["Safety_Crimson"], bev=0.01, parent=housing)

    # Top & bottom tie-bars of housing (cut open cleanly around center rail)
    for side in (-1, 1):
        add_box(f"E_TopBolts_{side}", (side * 0.96, -0.49, 0.96), (0.12, 0.08, 0.12), mats["Brushed_Steel"], bev=0.01, parent=housing)
        add_box(f"E_BotBolts_{side}", (side * 1.12, -0.49, -0.96), (0.12, 0.08, 0.12), mats["Brushed_Steel"], bev=0.01, parent=housing)

    # Front Cutaway Steel Cover Plate (slides smoothly aside at start of Scene 4 so NOTHING blocks the view!)
    front_cover = add_box("E_FrontCover", (0, -0.54, 0.0), (2.72, 0.08, 2.22), mats["Steel_Dark"], bev=0.018, parent=housing)

    # TWIN MACHINED SERRATED SAFETY-ORANGE WEDGE JAWS WITH 7 REAL SHARP GRIPPING TEETH EACH!
    jaws = []
    for side, sname in [(-1, "L"), (1, "R")]:
        jaw = make_empty(f"E_SerratedJaw_{sname}", (side * 0.42, -0.08, -0.62), root)
        # Tapered wedge body (matches 16° inner housing ramp on outer face, straight vertical gripping face on inner rail side!)
        j_pts = [
            (0.0, 0.56),
            (side * 0.24, 0.56),
            (side * 0.44, -0.56),
            (0.0, -0.56),
        ]
        if side == -1:
            j_pts = list(reversed(j_pts))
        add_extruded_profile(f"E_JawBody_{sname}", j_pts, 0.64, mats["Brake_Jaw_Orange"], loc=(0, 0, 0), bev=0.012, parent=jaw)
        # 7 REAL TRIANGULAR MACHINED STEEL GRIPPING TEETH protruding toward center rail!
        for ti in range(7):
            tz = -0.42 + ti * 0.14
            t_pts = [
                (0.0, tz - 0.055),
                (-side * 0.105, tz + 0.015),  # sharp upward-biting tooth tip!
                (0.0, tz + 0.055),
            ]
            if side == 1:
                t_pts = list(reversed(t_pts))
            add_extruded_profile(f"E_Tooth_{sname}_{ti}", t_pts, 0.56, mats["Safety_Yellow"], loc=(0, 0, 0), bev=0.004, parent=jaw)
        # Bottom actuator push-rod driving the jaw upward!
        add_cyl(f"E_JawRod_{sname}", (side * 0.22, 0, -0.98), 0.065, 0.88, mats["Safety_Crimson"], verts=18, parent=jaw)
        jaws.append(jaw)

    # INCANDESCENT FRICTION SPARKS BURSTING FROM LEFT & RIGHT RAIL CONTACT FACES (slender golden streaks!)
    sparks_group = make_empty("E_FrictionSparks", (0, -0.26, 0.35), root)
    for si in range(24):
        side = -1 if si % 2 == 0 else 1
        k = si // 2
        sx = side * (0.17 + (k % 4) * 0.11)
        sz = -0.18 + k * 0.12
        sy = -0.06 - (k % 3) * 0.08
        ang = side * (0.22 + (k % 5) * 0.15)
        add_box(f"E_Spark_{si}", (sx, sy, sz), (0.011, 0.011, 0.19 + (k % 3) * 0.08),
                mats["Glow_Spark"], rot=(0.12, ang, 0), bev=0.0, parent=sparks_group)

    # SCULPTED 3D ENGINEERING FORCE ARROWS (Self-Energizing Wedge Physics — 100% framed in 9:16!)
    # Big Downward Gravity Arrow pushing tapered housing DOWN ("Makin berat kabinnya...")
    grav_arrow = add_3d_arrow("E_GravityArrow", (0.0, -0.55, 2.25), 0.96, 0.095, mats["Arrow_Gravity"],
                              rot=(math.pi, 0, 0), parent=root)
    # Twin Horizontal Pinch Arrows squeezing jaws INWARD ("...jepitannya makin kencang!")
    pinch_l = add_3d_arrow("E_PinchArrow_L", (-1.62, -0.58, 0.08), 0.78, 0.075, mats["Arrow_Clamp"],
                           rot=(0, math.pi / 2, 0), parent=root)
    pinch_r = add_3d_arrow("E_PinchArrow_R", (1.62, -0.58, 0.08), 0.78, 0.075, mats["Arrow_Clamp"],
                           rot=(0, -math.pi / 2, 0), parent=root)

    # ---- ANIMATION: SCENE 4 (bf[4]..bf[5]) ----
    f4_s, f4_e = bf[4] + 1, bf[5]
    dur = f4_e - f4_s
    f_open = f4_s + int(dur * 0.14)
    f_clamp = f4_s + int(dur * 0.34)     # Teeth SLAM & BITE into T-rail!
    f_arrows = f4_s + int(dur * 0.44)    # Gravity + Pinch Force Arrows appear!
    f_blackout = f4_s + int(dur * 0.74)  # "nggak butuh listrik sama sekali" -> key light dips briefly!

    # Front cover glides cleanly off to the right & disappears immediately
    kf(front_cover, "location", f4_s, Vector((0, -0.54, 0.0)), "BEZIER")
    kf(front_cover, "location", f_open, Vector((3.6, -0.54, 0.0)), "BEZIER")
    kf(front_cover, "scale", f_open, Vector((1, 1, 1)), "CONSTANT")
    kf(front_cover, "scale", f_open + 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # Rail speed marks scroll rapidly UP (simulating falling cabin) -> SCREECH TO DEAD HALT at f_clamp+10!
    kf(rail_scroll, "location", f4_s, Vector((0, 0, -1.8)), "LINEAR")
    kf(rail_scroll, "location", f_clamp, Vector((0, 0, 0.85)), "BEZIER")
    kf(rail_scroll, "location", f_clamp + 10, Vector((0, 0, 1.15)), "BEZIER")
    kf(rail_scroll, "location", f4_e, Vector((0, 0, 1.15)), "LINEAR")

    # Serrated Wedge Jaws drive UP along the 16° incline and BITE HARD into both faces of the 0.28m wide T-rail blade (x = +/-0.14)!
    for side, jaw in zip((-1, 1), jaws):
        kf(jaw, "location", f4_s, Vector((side * 0.44, -0.08, -0.72)), "BEZIER")
        kf(jaw, "location", f_open + 4, Vector((side * 0.42, -0.08, -0.64)), "BEZIER")
        kf(jaw, "location", f_clamp, Vector((side * 0.235, -0.08, 0.02)), "BEZIER")
        kf(jaw, "location", f_arrows + 18, Vector((side * 0.222, -0.08, 0.06)), "BEZIER")
        kf(jaw, "location", f4_e, Vector((side * 0.222, -0.08, 0.06)), "LINEAR")

    # Housing presses slightly downward under cabin gravity (self-energizing wedge effect!)
    kf(housing, "location", f4_s, Vector((0, 0, 0.08)), "LINEAR")
    kf(housing, "location", f_arrows, Vector((0, 0, 0.08)), "BEZIER")
    kf(housing, "location", f_arrows + 18, Vector((0, 0, -0.07)), "BEZIER")
    kf(housing, "location", f4_e, Vector((0, 0, -0.07)), "LINEAR")

    # Friction Sparks burst dramatically right on bite impact (f_clamp .. f_clamp + 20)
    kf(sparks_group, "scale", f4_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(sparks_group, "scale", f_clamp - 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")
    kf(sparks_group, "scale", f_clamp + 1, Vector((1.0, 1.0, 1.0)), "BEZIER")
    kf(sparks_group, "location", f_clamp + 1, Vector((0, -0.26, 0.05)), "BEZIER")
    kf(sparks_group, "scale", f_clamp + 10, Vector((1.35, 1.35, 1.50)), "BEZIER")
    kf(sparks_group, "location", f_clamp + 14, Vector((0, -0.26, 0.90)), "BEZIER")
    kf(sparks_group, "scale", f_clamp + 18, Vector((0.001, 0.001, 0.001)), "CONSTANT")

    # 3D Force Arrows pop in and pulse cleanly INSIDE portrait frame!
    for arr, p_start, p_pulse in [
        (grav_arrow, Vector((0.0, -0.55, 2.38)), Vector((0.0, -0.55, 2.02))),
        (pinch_l, Vector((-1.72, -0.58, 0.08)), Vector((-1.32, -0.58, 0.08))),
        (pinch_r, Vector((1.72, -0.58, 0.08)), Vector((1.32, -0.58, 0.08))),
    ]:
        kf(arr, "scale", f4_s, Vector((0.001, 0.001, 0.001)), "CONSTANT")
        kf(arr, "scale", f_arrows - 1, Vector((0.001, 0.001, 0.001)), "CONSTANT")
        kf(arr, "scale", f_arrows + 6, Vector((1.0, 1.0, 1.0)), "BEZIER")
        kf(arr, "location", f_arrows, p_start, "BEZIER")
        kf(arr, "location", f_arrows + 18, p_pulse, "BEZIER")
        kf(arr, "location", f_arrows + 32, p_start.lerp(p_pulse, 0.45), "BEZIER")
        kf(arr, "location", f_arrows + 46, p_pulse, "BEZIER")

    # Power-outage dim animation in Scene 4 is driven by Studio_KeyLight inside build_traveling_light_rig()


# ==============================================================================
# CINEMATIC 6-SCENE HARD-CUT CAMERA DIRECTOR (9:16 Vertical Golden Framing!)
# ==============================================================================
def setup_camera_director(bf, f3_mid):
    bpy.ops.object.camera_add(location=(0, -10, 2))
    cam = bpy.context.active_object
    cam.name = "KitaBedah_Camera"
    bpy.context.scene.camera = cam
    cam.data.lens = 48
    cam.data.clip_end = 300.0
    # Shift slightly down so 3D hero sits in the golden upper-middle 22%..72% safe zone (above WordCaptions!)
    cam.data.shift_y = -0.05

    target = make_empty("Camera_Target", (0, 0, 1.5))
    con = cam.constraints.new(type="TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    def set_shot(f_start, f_end, cam_s, cam_e, tgt_s, tgt_e, lens=48):
        cam.data.lens = lens
        cam.data.keyframe_insert("lens", frame=f_start)
        cam.data.keyframe_insert("lens", frame=f_end)

        kf(cam, "location", f_start, Vector(cam_s), "BEZIER")
        kf(cam, "location", f_end, Vector(cam_e), "BEZIER")
        kf(target, "location", f_start, Vector(tgt_s), "BEZIER")
        kf(target, "location", f_end, Vector(tgt_e), "BEZIER")

        # Set previous frame's interpolation to CONSTANT so transitions between scenes are true 1-frame hard-cuts!
        if f_start > 1:
            for id_blk in (cam, target, cam.data):
                for fc in iter_id_fcurves(id_blk):
                    for kp in fc.keyframe_points:
                        if int(round(kp.co[0])) == f_start - 1:
                            kp.interpolation = "CONSTANT"

    # Scene 0 (Stage A @ X=0): Shaft cutaway hero -> follow dramatic freefall!
    f0_s, f0_e = bf[0] + 1, bf[1]
    f_snap = f0_s + int((f0_e - f0_s) * 0.36)
    cam.data.lens = 42; cam.data.keyframe_insert("lens", frame=f0_s)
    kf(cam, "location", f0_s, Vector((5.2, -13.2, 3.8)), "BEZIER")
    kf(cam, "location", f_snap, Vector((3.4, -10.8, 3.4)), "BEZIER")
    kf(cam, "location", f0_e, Vector((2.8, -11.6, -2.5)), "BEZIER")
    kf(target, "location", f0_s, Vector((0.0, 0.0, 2.2)), "BEZIER")
    kf(target, "location", f_snap, Vector((0.0, 0.0, 2.5)), "BEZIER")
    kf(target, "location", f0_e, Vector((0.0, 0.0, -3.6)), "BEZIER")

    # Scene 1 (Stage B @ X=35): 8 Real Braided Steel Cables -> pan/zoom cleanly toward Single Hero Cable #1!
    set_shot(bf[1] + 1, bf[2],
             cam_s=(35.0 + 3.2, -9.8, 1.3), cam_e=(35.0 - 1.4, -8.2, 0.75),
             tgt_s=(35.0 + 0.0, -0.35, 0.72), tgt_e=(35.0 - 0.50, -0.45, 0.45), lens=46)

    # Scene 2 (Stage C @ X=70): Overspeed Governor Hero Close-up (full ratchet ring + open spokes + brass flyweights)
    set_shot(bf[2] + 1, bf[3],
             cam_s=(70.0 + 2.4, -8.4, 1.15), cam_e=(70.0 - 0.35, -7.2, 0.55),
             tgt_s=(70.0, 0.0, 0.25), tgt_e=(70.0, 0.0, 0.32), lens=48)

    # Scene 3A (Stage C @ X=70): Intense shot on Governor Flyweights flinging out & locking into full ratchet ring!
    set_shot(bf[3] + 1, f3_mid,
             cam_s=(70.0 + 0.4, -7.2, 0.65), cam_e=(70.0 - 0.2, -6.5, 0.48),
             tgt_s=(70.0, 0.0, 0.38), tgt_e=(70.0, 0.0, 0.38), lens=48)

    # Scene 3B (Stage D @ X=105): Under-Cabin Safety Plank — Full Cross-Shaft, Both Brake Boxes, Crimson Lever & Rope Pull!
    set_shot(f3_mid + 1, bf[4],
             cam_s=(105.0 + 1.6, -11.4, 0.65), cam_e=(105.0 + 0.85, -9.8, 0.45),
             tgt_s=(105.0 + 0.45, -0.1, 0.35), tgt_e=(105.0 + 0.55, -0.1, 0.40), lens=46)

    # Scene 4 (Stage E @ X=140): THE MONEY SHOT — Serrated Wedge Jaws Clamping T-Rail + Full 3D Force Arrows!
    set_shot(bf[4] + 1, bf[5],
             cam_s=(140.0 + 1.3, -8.2, 0.65), cam_e=(140.0 - 0.3, -7.4, 0.38),
             tgt_s=(140.0, 0.0, 0.30), tgt_e=(140.0, 0.0, 0.32), lens=48)

    # Scene 5 (Stage A @ X=0): Heroic Wide Pull-Back of Locked Safe Cabin inside Modern Skyscraper Shaft!
    set_shot(bf[5] + 1, bf[6],
             cam_s=(2.8, -9.6, 1.35), cam_e=(5.6, -15.4, 3.8),
             tgt_s=(0.0, 0.0, 1.0), tgt_e=(0.0, 0.0, 1.6), lens=42)

    return cam


# ==============================================================================
# WORLD STUDIO SOFTBOX + EEVEE RENDER SETUP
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

    # EEVEE Studio Quality (Compatible across Blender 4.0 legacy EEVEE & Blender 4.2-5.x EEVEE!)
    ee = scene.eevee
    ee.taa_render_samples = samples
    for attr, val in [
        ("use_gtao", True),
        ("gtao_distance", 0.85),
        ("gtao_factor", 1.25),
        ("use_bloom", True),
        ("bloom_threshold", 1.15),
        ("bloom_intensity", 0.14),
        ("bloom_radius", 5.5),
        ("use_ssr", False),          # Studio Softbox World gives crisp metallic reflections 4x faster!
        ("use_raytracing", False),   # Blender 4.2+/5.0: keep software LLVMpipe rendering fast
        ("use_soft_shadows", True),
        ("shadow_cube_size", "512"),
        ("shadow_cascade_size", "512"),
    ]:
        if hasattr(ee, attr):
            setattr(ee, attr, val)

    # Procedural Bright Architectural Studio Softbox World (Rich contrast on steel & brass!)
    world = bpy.data.worlds.new("KitaBedahStudioWorld")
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
    ramp.color_ramp.elements[0].color = (0.30, 0.35, 0.42, 1.0)  # dark studio floor bounce -> crisp metal contrast!
    e1 = ramp.color_ramp.elements.new(0.42)
    e1.color = (0.80, 0.85, 0.92, 1.0)
    e2 = ramp.color_ramp.elements.new(0.62)
    e2.color = (1.65, 1.70, 1.80, 1.0)  # overhead softbox reflection highlight!
    ramp.color_ramp.elements[-1].position = 0.95
    ramp.color_ramp.elements[-1].color = (0.72, 0.82, 0.95, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def setup_stage_culling(scene, bf, f3_mid):
    """Group each stage into its own Collection and hide inactive stages on every frame (~4x less sync & shadow work!)."""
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

    def active_stage_for_frame(fr):
        if fr <= bf[1] or fr > bf[5]:
            return "StageA"
        if fr <= bf[2]:
            return "StageB"
        if fr <= f3_mid:
            return "StageC"
        if fr <= bf[4]:
            return "StageD"
        return "StageE"

    def apply_cull(sc, _depsgraph=None):
        act = active_stage_for_frame(sc.frame_current)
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

    # Load timing from activeEpisode.json (automatically adapts to exact VO beatFrames!)
    fps = args.fps
    if args.config and os.path.exists(args.config):
        cfg = json.load(open(args.config, "r", encoding="utf-8"))
        cfg_fps = cfg.get("fps", 30)
        cfg_dur = cfg.get("durationInFrames", 1269)
        cfg_bf = cfg.get("beatFrames", [0, 148, 386, 620, 806, 1073, 1269])
        scale = fps / float(cfg_fps)
        duration_frames = max(120, int(round(cfg_dur * scale)))
        bf = [int(round(x * scale)) for x in cfg_bf]
        bf[0] = 0
        bf[-1] = duration_frames
    else:
        duration_frames = int(round(42.3 * fps))
        bf = [int(round(x * (fps / 24.0))) for x in [0, 118, 309, 496, 645, 858, 1015]]
        bf[-1] = duration_frames

    print(f"[Blender Ep3] Building 6-Scene Elevator Safety Brake @ {fps} FPS, {duration_frames} frames, beats={bf}")

    setup_world_and_render(scene, fps, duration_frames, args.samples, args.res_pct)
    mats = build_materials()
    build_stage_a_shaft(mats, bf)
    build_stage_b_cables(mats, bf)
    st_c = build_stage_c_governor(mats, bf)
    f3_mid = st_c["f3_mid"]
    build_stage_d_linkage(mats, bf, f3_mid)
    build_stage_e_brake_macro(mats, bf)
    build_traveling_light_rig(bf, f3_mid)
    setup_camera_director(bf, f3_mid)
    apply_cull = setup_stage_culling(scene, bf, f3_mid)

    # QA Stills Mode: Render 8 key moments across all 6 scenes for immediate visual inspection!
    if args.qa_stills:
        os.makedirs(args.qa_stills, exist_ok=True)
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        qa_shots = [
            ("01_s0_shaft_snap", bf[0] + int((bf[1] - bf[0]) * 0.38)),
            ("02_s0_shaft_fall", bf[0] + int((bf[1] - bf[0]) * 0.85)),
            ("03_s1_8_cables", bf[1] + int((bf[2] - bf[1]) * 0.30)),
            ("04_s1_1_cable_holds", bf[1] + int((bf[2] - bf[1]) * 0.88)),
            ("05_s2_governor_spin", bf[2] + int((bf[3] - bf[2]) * 0.60)),
            ("06_s3a_governor_lock", bf[3] + int((f3_mid - bf[3]) * 0.78)),
            ("07_s3b_lever_pull", f3_mid + int((bf[4] - f3_mid) * 0.75)),
            ("08_s4_brake_sparks", bf[4] + int((bf[5] - bf[4]) * 0.38)),
            ("09_s4_brake_arrows", bf[4] + int((bf[5] - bf[4]) * 0.62)),
            ("10_s5_closing_hero", bf[5] + int((bf[6] - bf[5]) * 0.72)),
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

    # Full Animation Render Mode (H.264 MP4)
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
    print(f"[Blender Ep3] Rendering frames {scene.frame_start}..{scene.frame_end} -> {args.out}", flush=True)
    bpy.ops.render.render(animation=True)
    dt = time.time() - t0
    n_f = scene.frame_end - scene.frame_start + 1
    print(f"[Blender Ep3] DONE! {n_f} frames rendered in {dt:.1f}s ({dt / max(1, n_f):.2f}s/frame) -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
