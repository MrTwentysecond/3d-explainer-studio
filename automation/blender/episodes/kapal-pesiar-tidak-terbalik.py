#!/usr/bin/env python3
"""
Native Blender 4.0+ Studio Animation Renderer — Episode 4 PRO REMAKE:
"Kapal Pesiar Setinggi 18 Lantai, Kok Nggak Kebalik?" (kapal-pesiar-tidak-terbalik)

True Kita Bedah x Jared Owen Ep 3-Grade Mechanical Detail & Fluid Dynamic Motion:
  - Scene 0  (Stage A  @ X=0):   Sculpted 18-deck mega cruise ship (curved bow, warm lit cabins, rotating twin bronze propellers & radar, spinning wake) pitching dynamically over 12 animated traveling ocean wave ribbons + splash droplets!
  - Scene 1  (Stage B  @ X=45):  Cutaway Roly-Poly (Boneka Goyang) with bolted cast-iron counterweight & Push Arrow beside ultra-detailed cutaway 18-deck cruise ship (warm cabins + airy drifting cyan air rings) rocking with true damped harmonic oscillation!
  - Scene 2  (Stage C  @ X=90):  Living submerged keel engine room: REAL reciprocating 6-cylinder diesel engine (6 pumping chrome pistons + tilting con-rods + spinning crankshaft + brass flywheel + orange turbocharger), riveted yellow fuel bunkers with valves & piping, and 4 filling cyan ballast chambers with rising bubbles!
  - Scene 3  (Stage D  @ X=135): Dynamic wave impact + spray burst tilts sculpted ship cross-section 27 deg -> Crimson Gravity (G) stays low, Cyan Buoyancy (B) glides along dashed arc + golden GZ lever bar + curved Golden Torque Arrow snaps hull upright with realistic damped rebound!
  - Scene 4A (Stage E1 @ X=180): HARD-CUT Inside-Hull Hydraulic Actuator Macro — twin crimson hydraulic rams + chrome pistons driving forged tiller crank & splined shaft + live swinging hydraulic pressure gauge!
  - Scene 4B (Stage E2 @ X=225): HARD-CUT THE MONEY SHOT — Underwater curved riveted hull pocket -> swept-back safety-orange NACA hydrofoil wing deploys & actively pitches like an airplane wing with independently deflecting yellow trailing flap, 14 rushing curved streamlines + bubbles, and 3 surging golden Lift Arrows!
  - Scene 5  (Stage A  @ X=0):   Majestic steady wide pull-back across undulating swells with rotating propellers, foam wake & golden counterweight keel aura!

100% compatible with Blender 4.0, 4.2-4.5, and 5.0+ (guarded EEVEE/material/fcurves/media_type APIs) + 6-stage Collection culling!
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
    p.add_argument("--qa-stills", default="", help="Render 10 QA stills across all 7 shots")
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


def clamp01(x):
    return 0.0 if x < 0.0 else (1.0 if x > 1.0 else x)


def smoothstep(edge0, edge1, x):
    t = clamp01((x - edge0) / max(1e-6, edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


# ==============================================================================
# HIGH-CONTRAST INDUSTRIAL & MARINE PBR MATERIALS (True Ep 3 AgX Studio Contrast!)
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
            bsdf.inputs["Coat Roughness"].default_value = 0.07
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

    # Warm Architectural Studio Drafting Paper (Matches Ep 3 crisp bright lab!)
    for m_name, col, rgh in [("Studio_Paper", (0.92, 0.91, 0.88), 0.82), ("Studio_GridLine", (0.75, 0.78, 0.83), 0.85)]:
        sm = make_pbr(m_name, col, metallic=0.0, roughness=rgh)
        if hasattr(sm, "shadow_method"):
            sm.shadow_method = "NONE"

    # Rich Marine Hull Paints (Deep saturated colors so AgX never washes them pastel!)
    make_pbr("Ship_White", (0.92, 0.93, 0.95), metallic=0.10, roughness=0.20, coat=0.60, bump_scale=18.0, bump_strength=0.02)
    make_pbr("Hull_Navy", (0.035, 0.095, 0.22), metallic=0.45, roughness=0.24, coat=0.55, bump_scale=26.0, bump_strength=0.04)
    make_pbr("Hull_Red", (0.48, 0.055, 0.055), metallic=0.38, roughness=0.28, coat=0.40, bump_scale=24.0, bump_strength=0.05)
    make_pbr("Hull_CutEdge", (0.14, 0.17, 0.22), metallic=0.78, roughness=0.36)
    make_pbr("Deck_Teak", (0.48, 0.28, 0.14), metallic=0.0, roughness=0.52, bump_scale=24.0, bump_strength=0.06, bump_stretch=(1, 10, 1))
    make_pbr("Glass_Blue", (0.06, 0.18, 0.32), metallic=0.52, roughness=0.07, coat=0.95)
    make_pbr("Glass_Clear", (0.45, 0.72, 0.88), metallic=0.08, roughness=0.06, alpha=0.20, coat=0.75)
    make_pbr("Cabin_Warm", (1.0, 0.82, 0.44), emission=(1.0, 0.76, 0.34), em_strength=2.2)
    make_pbr("Pool_Water", (0.05, 0.68, 0.92), metallic=0.06, roughness=0.08, emission=(0.04, 0.62, 0.88), em_strength=0.8)

    # Translucent Architectural Ocean Cross-Section + Foam Spray
    make_pbr("Ocean_Water", (0.03, 0.36, 0.58), metallic=0.10, roughness=0.09, alpha=0.46, coat=0.80)
    make_pbr("Ocean_Wave", (0.04, 0.46, 0.72), metallic=0.12, roughness=0.08, alpha=0.60, coat=0.85)
    make_pbr("Ocean_Deep_Wall", (0.03, 0.24, 0.42), metallic=0.08, roughness=0.24, alpha=0.52)
    make_pbr("Ocean_Foam", (0.95, 0.98, 1.0), metallic=0.0, roughness=0.38, emission=(0.90, 0.97, 1.0), em_strength=0.65)

    # Heavy Industrial Machinery Metals (Exact Ep 3 Quality!)
    make_pbr("Brushed_Steel", (0.72, 0.76, 0.82), metallic=0.90, roughness=0.22, bump_scale=36.0, bump_strength=0.04, bump_stretch=(1, 1, 14))
    make_pbr("Chrome_Rod", (0.90, 0.93, 0.97), metallic=0.96, roughness=0.09)
    make_pbr("Forged_Iron", (0.14, 0.17, 0.22), metallic=0.82, roughness=0.40, bump_scale=28.0, bump_strength=0.10)
    make_pbr("Steel_Dark", (0.22, 0.26, 0.32), metallic=0.85, roughness=0.32, bump_scale=24.0, bump_strength=0.06)
    make_pbr("Machined_Brass", (0.90, 0.66, 0.16), metallic=0.93, roughness=0.20, bump_scale=30.0, bump_strength=0.04)
    make_pbr("Gauge_Face", (0.96, 0.96, 0.94), metallic=0.0, roughness=0.35)

    # Signature Kita Bedah Engineering Accents (Deep High-Contrast Enamel!)
    make_pbr("Safety_Crimson", (0.76, 0.08, 0.08), metallic=0.48, roughness=0.22, coat=0.60)
    make_pbr("Safety_Orange", (0.95, 0.38, 0.02), metallic=0.58, roughness=0.22, coat=0.45, bump_scale=28.0, bump_strength=0.04)
    make_pbr("Safety_Yellow", (0.94, 0.68, 0.02), metallic=0.42, roughness=0.24, coat=0.45)

    # HDR Emissive Physics & Fluid Indicators
    make_pbr("Ballast_Cyan", (0.04, 0.68, 0.96), metallic=0.06, roughness=0.10, emission=(0.04, 0.68, 0.98), em_strength=1.8, alpha=0.84)
    make_pbr("Bubble_Glow", (0.78, 0.96, 1.0), emission=(0.70, 0.95, 1.0), em_strength=3.6, alpha=0.90)
    make_pbr("Glow_Gravity", (0.95, 0.10, 0.06), metallic=0.18, roughness=0.20, emission=(0.98, 0.12, 0.05), em_strength=2.9)
    make_pbr("Glow_Buoyancy", (0.04, 0.80, 1.0), metallic=0.18, roughness=0.20, emission=(0.05, 0.78, 1.0), em_strength=3.2)
    make_pbr("Glow_Torque", (0.98, 0.70, 0.02), metallic=0.22, roughness=0.20, emission=(1.0, 0.68, 0.02), em_strength=3.1)
    make_pbr("Glow_Stream", (0.14, 0.88, 1.0), metallic=0.0, roughness=0.16, emission=(0.14, 0.86, 1.0), em_strength=3.4, alpha=0.82)
    make_pbr("Glow_Gold", (0.98, 0.74, 0.08), metallic=0.68, roughness=0.20, emission=(1.0, 0.68, 0.04), em_strength=2.5)
    make_pbr("Air_Ring", (0.35, 0.82, 1.0), emission=(0.30, 0.78, 1.0), em_strength=1.6, alpha=0.42)

    return mats


# ==============================================================================
# CLEAN MESH & CAD HELPERS
# ==============================================================================
def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_bevel(obj, width=0.012, segments=2):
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


def add_box(name, loc, dims, mat, rot=(0, 0, 0), bev=0.010, parent=None):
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


def add_cyl(name, loc, r, h, mat, verts=28, rot=(0, 0, 0), bev=0.005, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bev > 0:
        add_bevel(o, bev, 2)
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_torus(name, loc, maj_r, min_r, mat, rot=(0, 0, 0), maj_seg=32, min_seg=12, parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=maj_r, minor_radius=min_r,
        major_segments=maj_seg, minor_segments=min_seg,
        location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.name = name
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


def add_lofted_hull(name, z_slices, mat, loc=(0, 0, 0), parent=None):
    """Build a true sleek curved marine ship hull by lofting multiple 2D XY deck slices vertically!"""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    for z, pts in z_slices:
        rings.append([bm.verts.new((x, y, z)) for (x, y) in pts])
    n = len(rings[0])
    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.data.materials.append(mat)
    set_smooth(obj)
    link_parent(obj, parent)
    return obj


def add_ocean_tank_mesh(name, x0, x1, y0, y1, z_bot, z_top, nx, ny, mat, parent=None):
    """Single watertight translucent ocean cross-section tank: flat crisp glass cutaway walls + smooth live-deforming wavy top surface!"""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    grid = []
    top_meta = []
    idx = 0
    for ix in range(nx):
        col = []
        wx = x0 + (ix / float(nx - 1)) * (x1 - x0)
        for iy in range(ny):
            wy = y0 + (iy / float(ny - 1)) * (y1 - y0)
            col.append(bm.verts.new((wx, wy, z_top)))
            top_meta.append((idx, wx, wy))
            idx += 1
        grid.append(col)

    for ix in range(nx - 1):
        for iy in range(ny - 1):
            f = bm.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))
            f.smooth = True

    ring_top = []
    for ix in range(nx):
        ring_top.append(grid[ix][0])
    for iy in range(1, ny):
        ring_top.append(grid[nx - 1][iy])
    for ix in range(nx - 2, -1, -1):
        ring_top.append(grid[ix][ny - 1])
    for iy in range(ny - 2, 0, -1):
        ring_top.append(grid[0][iy])

    ring_bot = [bm.verts.new((v.co.x, v.co.y, z_bot)) for v in ring_top]
    n_ring = len(ring_top)
    for i in range(n_ring):
        ni = (i + 1) % n_ring
        f = bm.faces.new((ring_bot[i], ring_bot[ni], ring_top[ni], ring_top[i]))
        f.smooth = False
    f_bot = bm.faces.new(list(reversed(ring_bot)))
    f_bot.smooth = False

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    link_parent(obj, parent)
    return obj, top_meta


def add_tube_curve(name, pts_3d, radius, mat, loc=(0, 0, 0), parent=None):
    """Smooth 3D curved pipe, hose, or streamline ribbon converted via NURBS to clean smooth mesh."""
    c_data = bpy.data.curves.new(name, type="CURVE")
    c_data.dimensions = "3D"
    c_data.bevel_depth = radius
    c_data.bevel_resolution = 4
    c_data.resolution_u = 8
    spl = c_data.splines.new("NURBS")
    spl.points.add(len(pts_3d) - 1)
    for i, (x, y, z) in enumerate(pts_3d):
        spl.points[i].co = (x, y, z, 1.0)
    spl.use_endpoint_u = True
    spl.order_u = min(4, len(pts_3d))
    o = bpy.data.objects.new(name, c_data)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.name = name
    o.location = loc
    o.data.materials.append(mat)
    set_smooth(o)
    link_parent(o, parent)
    return o


def add_3d_arrow(name, loc, length, shaft_r, mat, rot=(0, 0, 0), parent=None):
    g = make_empty(name, loc, parent)
    g.rotation_euler = rot
    shaft_len = length * 0.60
    head_len = length * 0.40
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


def add_curved_torque_arrow(name, loc, radius, tube_r, mat, start_deg=22, end_deg=148, parent=None):
    g = make_empty(name, loc, parent)
    a0, a1 = math.radians(start_deg), math.radians(end_deg)
    pts = []
    segs = 24
    for i in range(segs):
        a = a0 + (a1 - a0) * (i / (segs - 1))
        pts.append((math.cos(a) * radius, 0.0, math.sin(a) * radius))
    add_tube_curve(f"{name}_arc", pts, tube_r, mat, parent=g)
    ex, ez = math.cos(a1) * radius, math.sin(a1) * radius
    tx, tz = -math.sin(a1), math.cos(a1)
    q = Vector((tx, 0.0, tz)).to_track_quat("Z", "Y").to_euler()
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=tube_r * 2.35, radius2=0.005, depth=tube_r * 4.6,
                                    location=(ex, 0.0, ez), rotation=q)
    hd = bpy.context.active_object
    hd.name = f"{name}_head"
    hd.data.materials.append(mat)
    set_smooth(hd)
    link_parent(hd, g)
    return g


def add_bolt_ring(name, center, radius, count, bolt_r, bolt_h, mat, axis="X", parent=None):
    for i in range(count):
        a = (i / count) * math.tau
        if axis == "X":
            loc = (center[0], center[1] + math.cos(a) * radius, center[2] + math.sin(a) * radius)
            rot = (0, math.pi / 2, 0)
        else:
            loc = (center[0] + math.cos(a) * radius, center[1], center[2] + math.sin(a) * radius)
            rot = (math.pi / 2, 0, 0)
        add_cyl(f"{name}_{i}", loc, bolt_r, bolt_h, mat, verts=8, rot=rot, bev=0.002, parent=parent)


def add_studio_backdrop(stage_name, cx, z_floor, mats, size=30.0):
    root = make_empty(f"{stage_name}_Studio", (cx, 0, 0))
    add_box(f"{stage_name}_Floor", (0, 2.0, z_floor - 0.05), (size, size, 0.1), mats["Studio_Paper"], bev=0.0, parent=root)
    add_box(f"{stage_name}_BackWall", (0, 13.0, z_floor + 10.0), (size, 0.15, 26.0), mats["Studio_Paper"], bev=0.0, parent=root)
    for i in range(-6, 7):
        add_box(f"{stage_name}_GX_{i}", (i * 1.6, 1.0, z_floor + 0.003), (0.016, 16.0, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
        add_box(f"{stage_name}_GY_{i}", (0, i * 1.6, z_floor + 0.003), (16.0, 0.016, 0.004), mats["Studio_GridLine"], bev=0.0, parent=root)
    return root


# ==============================================================================
# TRAVELING 3-POINT STUDIO LIGHT RIG (1 shadow-casting Key -> crisp & fast!)
# ==============================================================================
def build_traveling_light_rig(bf, f4_mid):
    rig = make_empty("Studio_LightRig", (0, 0, 0))

    bpy.ops.object.light_add(type="AREA", location=(6.0, -7.2, 7.6))
    k = bpy.context.active_object
    k.name = "Studio_KeyLight"
    k.data.energy = 1400
    k.data.size = 5.2
    k.data.color = (1.0, 0.98, 0.94)
    k.data.use_shadow = True
    k.rotation_euler = (Vector((0, 0, 0.4)) - k.location).to_track_quat("-Z", "Y").to_euler()
    k.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(-6.2, -5.2, 3.8))
    f = bpy.context.active_object
    f.name = "Studio_FillLight"
    f.data.energy = 460
    f.data.size = 6.0
    f.data.color = (0.82, 0.93, 1.0)
    f.data.use_shadow = False
    f.rotation_euler = (Vector((0, 0, 0.3)) - f.location).to_track_quat("-Z", "Y").to_euler()
    f.parent = rig

    bpy.ops.object.light_add(type="AREA", location=(0.0, 6.2, 5.4))
    r = bpy.context.active_object
    r.name = "Studio_RimLight"
    r.data.energy = 680
    r.data.size = 5.2
    r.data.color = (0.92, 0.97, 1.0)
    r.data.use_shadow = False
    r.rotation_euler = (Vector((0, 0, 0.3)) - r.location).to_track_quat("-Z", "Y").to_euler()
    r.parent = rig

    stages = [
        (bf[0] + 1, Vector((0.0, 0.0, 1.0))),
        (bf[1] + 1, Vector((45.0, 0.0, 0.4))),
        (bf[2] + 1, Vector((90.0, 0.0, 0.2))),
        (bf[3] + 1, Vector((135.0, 0.0, 0.4))),
        (bf[4] + 1, Vector((180.0, 0.0, 0.2))),
        (f4_mid + 1, Vector((225.0, 0.0, 0.3))),
        (bf[5] + 1, Vector((0.0, 0.0, 1.0))),
    ]
    for fr, pos in stages:
        kf(rig, "location", fr, pos, "CONSTANT")
    return rig


# ==============================================================================
# STAGE A (X = 0): SCULPTED 18-DECK MEGA CRUISE SHIP & DYNAMIC WAVE TANK
# Scene 0 (Towering 18-Story Ocean Swell Hook) + Scene 5 (Steady Golden Keel Closing)
# ==============================================================================
def build_stage_a_ship_hero(mats, bf):
    cx = 0.0
    root = make_empty("StageA_CruiseHero", (cx, 0, 0))
    add_studio_backdrop("StageA", cx, -3.4, mats, size=36.0)

    # Single Watertight Architectural Ocean Cross-Section Tank (Crisp cutaway sides + silky live-deforming wave surface!)
    tank = make_empty("StageA_OceanTank", (0, 0, -1.65), root)
    add_box("A_WaterPlinth", (0, 0.4, -1.68), (16.0, 6.6, 0.14), mats["Forged_Iron"], bev=0.015, parent=tank)
    w_obj, w_meta = add_ocean_tank_mesh(
        "A_WaveSurface", -7.9, 7.9, -2.8, 3.6, -1.58, 0.88, 36, 10, mats["Ocean_Wave"], parent=tank
    )
    wave_strips = (w_obj, w_meta)

    # Animated White Bow Wake & Swell Splash Droplets!
    splashes = []
    for si in range(14):
        sx = 3.2 - (si % 5) * 0.45
        sy = -1.25 - (si % 3) * 0.18
        sz = -0.10 + (si // 5) * 0.22
        sp = add_sphere(f"A_Splash_{si}", (sx, sy, sz), 0.10 + (si % 3) * 0.035, mats["Ocean_Foam"], segs=12, rings=8, parent=root)
        splashes.append((si, sx, sy, sz, sp))

    # SCULPTED 18-DECK MEGA CRUISE SHIP (True Flared Lofted Marine Hull!)
    ship = make_empty("StageA_Ship", (0, 0.0, -0.45), root)

    def hull_ring(x_bow, x_mid, x_stern, y_w):
        return [
            (x_stern, -y_w * 0.62), (x_stern + 0.55, -y_w), (x_mid, -y_w),
            (x_mid + 1.35, -y_w * 0.70), (x_bow, 0.0),
            (x_mid + 1.35, y_w * 0.70), (x_mid, y_w),
            (x_stern + 0.55, y_w), (x_stern, y_w * 0.62),
        ]

    # Lofted Tapered Anti-Fouling Red Submerged Lower Hull (narrow V-keel -> flared waterline!)
    add_lofted_hull("A_HullRedLoft", [
        (-0.98, hull_ring(3.65, 1.55, -3.55, 0.72)),
        (-0.55, hull_ring(4.15, 1.85, -3.90, 1.04)),
        (-0.08, hull_ring(4.45, 2.00, -4.05, 1.15)),
    ], mats["Hull_Red"], parent=ship)
    add_sphere("A_BulbousBow", (4.30, 0, -0.72), 0.34, mats["Hull_Red"], scale=(1.75, 0.68, 0.68), parent=ship)
    keel_glow = add_box("A_KeelBallastGlow", (-0.15, 0, -0.78), (6.0, 1.58, 0.28), mats["Glow_Gold"], bev=0.05, parent=ship)

    # Lofted Deep Maritime Navy Upper Hull (Waterline -> Deck 5 with Sleek Flared Bow!)
    add_lofted_hull("A_HullNavyLoft", [
        (-0.08, hull_ring(4.45, 2.00, -4.05, 1.15)),
        (0.68, hull_ring(4.85, 2.25, -4.15, 1.24)),
    ], mats["Hull_Navy"], parent=ship)
    add_lofted_hull("A_WaterlineStripe", [
        (-0.10, hull_ring(4.46, 2.02, -4.06, 1.165)),
        (-0.03, hull_ring(4.50, 2.04, -4.07, 1.175)),
    ], mats["Ship_White"], parent=ship)
    # Recessed Bow Anchor Hawseholes
    for side in (-1, 1):
        add_cyl(f"A_Anchor_{side}", (3.95, side * 0.52, 0.38), 0.11, 0.12, mats["Forged_Iron"], verts=14, rot=(math.pi / 2, 0, 0), parent=ship)

    # TWIN ROTATING 5-BLADE BRONZE PROPELLERS + TWIN RUDDERS UNDER STERN!
    props = []
    for side in (-1, 1):
        p_hub = make_empty(f"A_PropHub_{side}", (-3.55, side * 0.48, -0.76), ship)
        add_cyl(f"A_PropShaft_{side}", (0.35, 0, 0), 0.065, 0.80, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=p_hub)
        add_sphere(f"A_PropCone_{side}", (-0.06, 0, 0), 0.11, mats["Machined_Brass"], scale=(1.4, 1, 1), parent=p_hub)
        for bi in range(5):
            ang = (bi / 5.0) * math.tau
            add_box(f"A_Blade_{side}_{bi}", (0.0, math.cos(ang) * 0.22, math.sin(ang) * 0.22),
                    (0.04, 0.26, 0.11), mats["Machined_Brass"], rot=(ang + 0.45, 0.22, 0), bev=0.008, parent=p_hub)
        props.append(p_hub)
        add_box(f"A_Rudder_{side}", (-3.95, side * 0.48, -0.68), (0.32, 0.07, 0.48), mats["Hull_Red"], bev=0.01, parent=ship)

    # 8 SCULPTED CRUISE SUPERSTRUCTURE TIERS (= 18 STORIES!) WITH REAL RECESSED BALCONIES & WARM LIT CABINS!
    deck_tiers = [
        (0.92, 7.5, -0.12, 2.24, 0.42),
        (1.34, 7.1, -0.18, 2.20, 0.42),
        (1.76, 6.7, -0.22, 2.16, 0.42),
        (2.18, 6.3, -0.26, 2.10, 0.42),
        (2.60, 5.9, -0.28, 2.04, 0.42),
        (3.02, 5.4, -0.26, 1.96, 0.40),
        (3.42, 4.8, -0.18, 1.84, 0.38),
        (3.78, 4.1, -0.10, 1.66, 0.34),
    ]
    for di, (zc, xl, xo, yw, dh) in enumerate(deck_tiers):
        add_box(f"A_DeckBody_{di}", (xo, 0, zc), (xl, yw, dh), mats["Ship_White"], bev=0.016, parent=ship)
        add_box(f"A_DeckGlass_{di}", (xo, 0, zc + 0.02), (xl + 0.03, yw + 0.03, dh * 0.48), mats["Glass_Blue"], bev=0.004, parent=ship)
        if di % 2 == 0:
            add_box(f"A_WarmLights_{di}", (xo + (di - 3) * 0.15, -yw * 0.515, zc + 0.02),
                    (xl * 0.65, 0.02, dh * 0.22), mats["Cabin_Warm"], bev=0.0, parent=ship)
        add_box(f"A_DeckLedge_{di}", (xo, 0, zc - dh * 0.44), (xl + 0.10, yw + 0.12, 0.05), mats["Ship_White"], bev=0.005, parent=ship)

    # Sculpted Recessed Central Glass Atrium Window with Crisp White Mullions & Swept Panoramic Bridge!
    add_box("A_AtriumGlass", (0.15, -1.03, 2.18), (0.86, 0.14, 2.38), mats["Glass_Blue"], bev=0.015, parent=ship)
    for mi in (-0.30, 0.0, 0.30):
        add_box(f"A_AtriumMull_{mi}", (0.15 + mi, -1.105, 2.18), (0.04, 0.04, 2.38), mats["Ship_White"], bev=0.003, parent=ship)
    add_box("A_AtriumGlow", (0.15, -0.98, 2.18), (0.72, 0.06, 2.20), mats["Cabin_Warm"], bev=0.01, parent=ship)
    add_box("A_BridgeDeck", (2.55, 0, 2.65), (0.95, 2.85, 0.34), mats["Ship_White"], bev=0.025, parent=ship)
    add_box("A_BridgeGlass", (2.96, 0, 2.67), (0.20, 2.72, 0.17), mats["Glass_Blue"], bev=0.006, parent=ship)

    # Top Sun Deck (Deck 18): Teak Deck + Glowing Turquoise Pool + Glass Sky-Dome + Twin Flared Crimson Funnels + Spinning Radar!
    add_box("A_SunTeak", (-0.10, 0, 3.98), (3.9, 1.50, 0.06), mats["Deck_Teak"], bev=0.006, parent=ship)
    add_box("A_SunPool", (0.65, 0, 4.02), (1.28, 0.72, 0.05), mats["Pool_Water"], bev=0.01, parent=ship)
    add_sphere("A_SkyDome", (1.85, 0, 3.65), 0.56, mats["Glass_Clear"], scale=(1.15, 0.95, 0.65), parent=ship)
    # Sculpted Twin Swept Winged Smokestack Funnel
    fun_pts = [(-1.95, 3.94), (-0.75, 3.94), (-1.22, 5.18), (-2.18, 5.18)]
    add_extruded_xz("A_FunnelMain", fun_pts, 0.84, mats["Safety_Crimson"], bev=0.03, parent=ship)
    add_box("A_FunnelFin", (-1.58, 0, 4.78), (0.62, 1.65, 0.14), mats["Ship_White"], bev=0.02, parent=ship)
    add_box("A_FunnelTop", (-1.70, 0, 5.24), (1.02, 0.90, 0.15), mats["Hull_Navy"], bev=0.018, parent=ship)
    # Spinning Radar Mast!
    add_cyl("A_RadarTower", (1.42, 0, 4.48), 0.06, 0.96, mats["Ship_White"], verts=14, parent=ship)
    radar_bar = add_box("A_RadarSpinner", (1.42, 0, 4.96), (0.12, 0.92, 0.06), mats["Safety_Orange"], bev=0.008, parent=ship)

    # 6 Safety-Orange Lifeboats + Steel Davits along Deck 5 Promenade!
    for lbi in range(6):
        lx = -2.45 + lbi * 0.92
        for side in (-1, 1):
            add_box(f"A_Lifeboat_{lbi}_{side}", (lx, side * 1.15, 0.80), (0.68, 0.24, 0.22), mats["Safety_Orange"], bev=0.05, parent=ship)

    # Underwater Twin Orange Stabilizer Fins visible through translucent ocean!
    for side in (-1, 1):
        add_box(f"A_SubFin_{side}", (0.25, side * 1.48, -0.66), (0.58, 0.88, 0.08), mats["Safety_Orange"], bev=0.02, parent=ship)

    return {
        "ship": ship, "keel_glow": keel_glow, "wave_strips": wave_strips,
        "splashes": splashes, "props": props, "radar_bar": radar_bar,
    }


# ==============================================================================
# STAGE B (X = 45): CUTAWAY BONEKA GOYANG VS ULTRA-DETAILED 18-DECK SHIP X-RAY
# Scene 1: Push Arrow shoves both -> Realistic damped harmonic self-righting oscillation!
# ==============================================================================
def build_stage_b_weeble_comparison(mats, bf):
    cx = 45.0
    root = make_empty("StageB_Weeble", (cx, 0, 0))
    add_studio_backdrop("StageB", cx, -2.3, mats, size=28.0)

    # Sculpted Dark Steel Lab Plinth with Brushed Trim
    add_box("B_Pedestal", (0, 0, -2.14), (8.2, 3.6, 0.32), mats["Forged_Iron"], bev=0.02, parent=root)
    add_box("B_PedestalTrim", (0, -1.81, -2.14), (8.2, 0.04, 0.08), mats["Machined_Brass"], bev=0.004, parent=root)

    # 3D CRIMSON PUSH ARROW tapping from the left to initiate authentic rocking!
    push_arrow = add_3d_arrow("B_PushArrow", (-3.9, 0.0, 0.45), 1.35, 0.095, mats["Glow_Gravity"],
                              rot=(0, math.pi / 2, 0), parent=root)

    # ---- LEFT: SCULPTED CUTAWAY BONEKA GOYANG (ROLY-POLY) ----
    weeble = make_empty("B_WeebleToy", (-1.85, 0.0, -1.96), root)
    # Cutaway glossy shell (back half open in front so hollow top + heavy iron bottom are 100% clear!)
    add_sphere("B_WeebleOuter", (0, 0.16, 1.62), 1.02, mats["Glass_Clear"], scale=(0.98, 0.72, 1.42), parent=weeble)
    add_torus("B_WeebleCutRim", (0, -0.05, 1.58), 0.96, 0.045, mats["Safety_Crimson"], rot=(math.pi / 2, 0, 0), parent=weeble)
    add_cyl("B_WeebleCollar", (0, 0, 2.46), 0.64, 0.18, mats["Safety_Crimson"], verts=28, parent=weeble)
    add_sphere("B_WeebleHead", (0, 0, 2.94), 0.54, mats["Safety_Yellow"], parent=weeble)
    # MASSIVE Bolted Forged-Iron Counterweight Hemisphere + Glowing Center-of-Gravity Core!
    add_sphere("B_WeebleIron", (0, 0, 0.58), 1.00, mats["Forged_Iron"], scale=(1.02, 0.96, 0.62), parent=weeble)
    add_cyl("B_WeebleBrassRing", (0, 0, 0.62), 1.03, 0.14, mats["Machined_Brass"], verts=32, parent=weeble)
    add_sphere("B_WeebleCoreG", (0, -0.68, 0.50), 0.20, mats["Glow_Gold"], parent=weeble)
    add_bolt_ring("B_WeebleBolts", (0, -0.58, 0.56), 0.42, 6, 0.032, 0.08, mats["Brushed_Steel"], axis="Y", parent=weeble)

    # ---- RIGHT: ULTRA-DETAILED CUTAWAY 18-DECK CRUISE SHIP CROSS-SECTION ----
    ship_cs = make_empty("B_ShipCrossSection", (1.68, 0.0, -1.96), root)
    # Flared Marine Red & Navy Steel Lower Hull with Heavy Bolted Machinery Keel!
    keel_pts = [(-1.35, 1.18), (1.35, 1.18), (1.16, 0.18), (0.68, 0.0), (-0.68, 0.0), (-1.16, 0.18)]
    add_extruded_xz("B_ShipKeel", keel_pts, 1.72, mats["Hull_Red"], bev=0.02, parent=ship_cs)
    add_box("B_ShipNavyBelt", (0, 0, 1.24), (2.74, 1.74, 0.28), mats["Hull_Navy"], bev=0.015, parent=ship_cs)
    add_box("B_ShipHeavyMachinery", (0, -0.02, 0.46), (1.76, 1.66, 0.68), mats["Forged_Iron"], bev=0.02, parent=ship_cs)
    add_box("B_ShipBallastGlow", (0, -0.84, 0.36), (1.42, 0.08, 0.28), mats["Glow_Gold"], bev=0.01, parent=ship_cs)

    # Architectural Cutaway Upper Superstructure (Real Furnished Cabins + Glowing Central Atrium + Air Rings!)
    add_box("B_ShipBackWall", (0, 0.72, 2.62), (2.52, 0.12, 2.52), mats["Ship_White"], bev=0.01, parent=ship_cs)
    for side in (-1, 1):
        add_box(f"B_ShipSideWall_{side}", (side * 1.22, 0.0, 2.62), (0.10, 1.50, 2.52), mats["Ship_White"], bev=0.01, parent=ship_cs)
    for fi in range(7):
        fz = 1.44 + fi * 0.35
        add_box(f"B_DeckFloor_{fi}", (0, 0.02, fz), (2.38, 1.44, 0.045), mats["Ship_White"], bev=0.004, parent=ship_cs)
        # Left & right passenger cabins (with warm interior lamps & tiny beds!) leaving HOLLOW AIRY CENTRAL ATRIUM!
        for side in (-1, 1):
            add_box(f"B_CabinWall_{fi}_{side}", (side * 0.56, 0.06, fz + 0.16), (0.04, 1.32, 0.29), mats["Brushed_Steel"], bev=0.002, parent=ship_cs)
            add_box(f"B_CabinLamp_{fi}_{side}", (side * 0.88, 0.20, fz + 0.28), (0.28, 0.18, 0.03), mats["Cabin_Warm"], bev=0.0, parent=ship_cs)
            add_box(f"B_CabinBed_{fi}_{side}", (side * 0.90, 0.15, fz + 0.07), (0.34, 0.42, 0.08), mats["Deck_Teak"], bev=0.006, parent=ship_cs)

    # Floating Glowing Cyan Air-Volume Rings drifting UP inside the hollow atrium & Weeble top!
    air_rings = []
    for ri in range(4):
        z0 = 1.55 + ri * 0.58
        ar1 = add_torus(f"B_AirRingShip_{ri}", (0.0, -0.10, z0), 0.34, 0.028, mats["Air_Ring"], parent=ship_cs)
        ar2 = add_torus(f"B_AirRingWeeb_{ri}", (0.0, -0.05, 1.15 + ri * 0.30), 0.42 - ri * 0.05, 0.024, mats["Air_Ring"], parent=weeble)
        air_rings.append((ri, z0, ar1, ar2))

    # Motorised Front White Superstructure Cutaway Cover (glides cleanly upward!)
    front_peel = add_box("B_ShipFrontSkin", (0, -0.78, 2.62), (2.54, 0.08, 2.54), mats["Ship_White"], bev=0.015, parent=ship_cs)
    add_box("B_MiniFunnel", (0, 0.12, 4.18), (0.64, 0.62, 0.58), mats["Safety_Crimson"], bev=0.025, parent=ship_cs)

    return {
        "weeble": weeble, "ship_cs": ship_cs, "push_arrow": push_arrow,
        "front_peel": front_peel, "air_rings": air_rings,
    }


# ==============================================================================
# STAGE C (X = 90): LIVING ENGINE ROOM — RECIPROCATING 6-CYL DIESEL, FUEL & BALLAST!
# Scene 2: Real crank-slider pumping pistons, spinning flywheel & turbo, rising bubbly ballast!
# ==============================================================================
def build_stage_c_keel_machinery(mats, bf):
    cx = 90.0
    root = make_empty("StageC_KeelMachinery", (cx, 0, 0))
    add_studio_backdrop("StageC", cx, -2.6, mats, size=28.0)

    # Translucent Sea-Level Waterline Band above the engine bay
    add_box("C_WaterlinePlane", (0, 0.8, 1.48), (10.5, 4.2, 0.08), mats["Ocean_Water"], bev=0.0, parent=root)

    # Heavy Riveted Marine Steel Hull Cutaway Frame (Thick dark forged ribs + bulkheads!)
    hull_shell = make_empty("C_HullShell", (0, 0, 0), root)
    add_box("C_HullBack", (0, 1.48, 0.0), (6.4, 0.20, 3.85), mats["Steel_Dark"], bev=0.02, parent=hull_shell)
    add_box("C_KeelFloor", (0, 0.12, -1.82), (6.4, 2.85, 0.26), mats["Forged_Iron"], bev=0.02, parent=hull_shell)
    add_box("C_MidDeck", (0, 0.12, -0.44), (6.2, 2.65, 0.16), mats["Forged_Iron"], bev=0.015, parent=hull_shell)
    add_box("C_TopDeck", (0, 0.12, 1.84), (6.5, 2.85, 0.20), mats["Hull_Navy"], bev=0.02, parent=hull_shell)
    for side in (-1, 1):
        add_box(f"C_Bulkhead_{side}", (side * 3.12, 0.12, 0.0), (0.20, 2.85, 3.85), mats["Hull_Red"], bev=0.02, parent=hull_shell)
    # Front Red Hull Plate that slides smoothly down/away!
    front_plate = add_box("C_FrontHullCover", (0, -1.32, 0.0), (6.4, 0.14, 3.85), mats["Hull_Red"], bev=0.02, parent=hull_shell)

    # ---- 1) CENTER-LEFT BAY: REAL RECIPROCATING 6-CYLINDER MARINE DIESEL ENGINE! ----
    eng = make_empty("C_MarineEngine", (-1.22, 0.02, 0.36), root)
    # Open-Front Cutaway Engine Block Frame (back + left/right walls + sump so pistons & crankshaft are 100% VISIBLE!)
    add_box("C_EngBack", (0, 0.48, -0.10), (2.48, 0.24, 1.12), mats["Forged_Iron"], bev=0.02, parent=eng)
    add_box("C_EngSump", (0, 0.02, -0.68), (2.56, 1.24, 0.18), mats["Steel_Dark"], bev=0.015, parent=eng)
    for side in (-1, 1):
        add_box(f"C_EngEnd_{side}", (side * 1.20, 0.02, -0.10), (0.14, 1.12, 1.12), mats["Forged_Iron"], bev=0.015, parent=eng)

    # Spinning Main Brass Crankshaft + 6 Real Pumping Chrome Pistons & Tilting Connecting Rods!
    crankshaft = add_cyl("C_Crankshaft", (0, -0.04, -0.34), 0.085, 2.68, mats["Machined_Brass"], verts=20, rot=(0, math.pi / 2, 0), parent=eng)
    pistons = []
    for ci in range(6):
        px = -0.92 + ci * 0.368
        phase = (ci % 3) * (math.tau / 3.0)
        # Cutaway steel cylinder liner frame behind piston + crimson cylinder head on top!
        add_box(f"C_CylLiner_{ci}", (px, 0.14, 0.28), (0.24, 0.22, 0.56), mats["Steel_Dark"], bev=0.008, parent=eng)
        add_box(f"C_CylHead_{ci}", (px, 0.0, 0.68), (0.28, 0.88, 0.34), mats["Safety_Crimson"], bev=0.015, parent=eng)
        add_cyl(f"C_ValveCap_{ci}", (px, 0.0, 0.90), 0.095, 0.12, mats["Brushed_Steel"], verts=14, parent=eng)
        # Live Pumping Chrome Piston + Tilting Connecting Rod + Crank Pin!
        pis = add_cyl(f"C_Piston_{ci}", (px, -0.04, 0.24), 0.115, 0.22, mats["Chrome_Rod"], verts=18, parent=eng)
        rod = add_box(f"C_ConRod_{ci}", (px, -0.04, -0.06), (0.045, 0.055, 0.50), mats["Brushed_Steel"], bev=0.005, parent=eng)
        web = add_box(f"C_CrankWeb_{ci}", (px, -0.04, -0.34), (0.05, 0.22, 0.30), mats["Machined_Brass"], bev=0.006, parent=eng)
        pistons.append((px, phase, pis, rod, web))

    # Brushed Exhaust Manifold Pipe + Spinning Orange Turbocharger + Spoked Brass Flywheel!
    add_cyl("C_ExhaustPipe", (0, -0.52, 0.72), 0.11, 2.42, mats["Brushed_Steel"], rot=(0, math.pi / 2, 0), parent=eng)
    turbo = make_empty("C_TurboHub", (1.32, -0.34, 0.72), eng)
    add_torus("C_TurboVolute", (0, 0, 0), 0.22, 0.085, mats["Safety_Orange"], rot=(0, math.pi / 2, 0), parent=turbo)
    turbo_wheel = add_cyl("C_TurboImpeller", (0, -0.04, 0), 0.16, 0.12, mats["Chrome_Rod"], verts=12, rot=(0, math.pi / 2, 0), parent=turbo)

    flywheel = make_empty("C_Flywheel", (1.38, -0.04, -0.34), eng)
    add_torus("C_FlyRim", (0, 0, 0), 0.44, 0.08, mats["Machined_Brass"], rot=(0, math.pi / 2, 0), parent=flywheel)
    for sp_i in range(4):
        add_box(f"C_FlySpoke_{sp_i}", (0, 0, 0), (0.06, 0.08, 0.80), mats["Forged_Iron"], rot=(sp_i * math.pi / 4, 0, 0), bev=0.005, parent=flywheel)

    # ---- 2) RIGHT BAY: RIVETED SAFETY-YELLOW MARINE FUEL BUNKERS + PIPING & VALVES! ----
    fuel = make_empty("C_FuelTanks", (1.72, 0.06, 0.40), root)
    add_box("C_FuelTankMain", (0, 0.05, 0.0), (1.88, 1.32, 1.52), mats["Safety_Yellow"], bev=0.03, parent=fuel)
    for rz in (-0.44, 0.0, 0.44):
        add_box(f"C_FuelRib_{rz}", (0, -0.62, rz), (1.92, 0.06, 0.085), mats["Forged_Iron"], bev=0.005, parent=fuel)
    # Glowing Amber Fuel Sight-Gauge Tube + Crimson Shutoff Valve Wheel + Feed Pipe to Engine!
    add_cyl("C_FuelSightGlass", (-0.55, -0.68, 0.0), 0.065, 1.12, mats["Glow_Gold"], verts=16, parent=fuel)
    add_torus("C_FuelValve", (0.48, -0.72, 0.35), 0.18, 0.032, mats["Safety_Crimson"], rot=(math.pi / 2, 0, 0), parent=fuel)
    add_tube_curve("C_FuelFeedPipe", [(-0.92, -0.58, -0.25), (-1.35, -0.58, -0.25), (-1.58, -0.40, 0.25)], 0.055, mats["Machined_Brass"], parent=fuel)

    # ---- 3) LOWEST DOUBLE-BOTTOM KEEL BAY: 4 STRUCTURAL BALLAST CHAMBERS + RISING BUBBLY WATER! ----
    ballast_fills = []
    ballast_bubbles = []
    for bi in range(4):
        bx = -2.14 + bi * 1.43
        add_box(f"C_BallastBayBack_{bi}", (bx, 0.65, -1.12), (1.28, 0.16, 1.08), mats["Steel_Dark"], bev=0.015, parent=root)
        add_box(f"C_BallastDiv_{bi}", (bx - 0.68, 0.05, -1.12), (0.09, 1.35, 1.08), mats["Forged_Iron"], bev=0.01, parent=root)
        # Pivot at bottom of tank (z = -1.64) so scaling Z fills cleanly UPWARD from the floor!
        b_piv = make_empty(f"C_BallastPivot_{bi}", (bx, -0.06, -1.64), root)
        add_box(f"C_BallastWater_{bi}", (0, 0, 0.50), (1.18, 1.24, 1.00), mats["Ballast_Cyan"], bev=0.018, parent=b_piv)
        ballast_fills.append(b_piv)
        for bub_i in range(4):
            bub_x = bx + (-0.36 + bub_i * 0.24)
            bub = add_sphere(f"C_Bub_{bi}_{bub_i}", (bub_x, -0.72, -1.55), 0.048, mats["Bubble_Glow"], segs=10, rings=8, parent=root)
            ballast_bubbles.append((bi * 4 + bub_i, bub_x, bub))

    return {
        "front_plate": front_plate, "crankshaft": crankshaft, "pistons": pistons,
        "flywheel": flywheel, "turbo_wheel": turbo_wheel,
        "ballast_fills": ballast_fills, "ballast_bubbles": ballast_bubbles,
    }


# ==============================================================================
# STAGE D (X = 135): DYNAMIC WAVE IMPACT & RIGHTING MOMENT PHYSICS SIMULATOR!
# Scene 3: Animated undulating ocean waves + spray burst -> 27 deg roll -> G vs B arc + GZ bar + Golden Torque rebound!
# ==============================================================================
def build_stage_d_righting_physics(mats, bf):
    cx = 135.0
    root = make_empty("StageD_RightingPhysics", (cx, 0, 0))
    add_studio_backdrop("StageD", cx, -2.9, mats, size=28.0)

    # Single Watertight Architectural Ocean Slice (Crisp cutaway front behind G/B + silky undulating wave crest!)
    dw_obj, dw_meta = add_ocean_tank_mesh(
        "D_WaveSurface", -5.1, 5.1, -0.92, 1.65, -2.75, -0.04, 28, 8, mats["Ocean_Wave"], parent=root
    )
    d_waves = (dw_obj, dw_meta)

    # Impact Water Spray Droplets bursting when wave strikes port hull flank!
    d_sprays = []
    for si in range(12):
        sp = add_sphere(f"D_Spray_{si}", (-1.6, -0.65, 0.15), 0.085 + (si % 3) * 0.03, mats["Ocean_Foam"], segs=10, rings=8, parent=root)
        d_sprays.append((si, sp))

    # SCULPTED REALISTIC CRUISE SHIP TRANSVERSE CROSS-SECTION (Curved Flared Sides + Bilge Keels + Warm Cabins!)
    hull = make_empty("D_ShipCross", (0, 0.0, 0.0), root)
    hull_pts = [
        (-1.58, 0.48), (1.58, 0.48), (1.44, -0.58), (1.12, -0.98), (0.72, -1.12),
        (-0.72, -1.12), (-1.12, -0.98), (-1.44, -0.58),
    ]
    add_extruded_xz("D_HullLower", hull_pts, 1.72, mats["Hull_Red"], bev=0.025, parent=hull)
    # Bilge Keels on lower hull corners
    for side in (-1, 1):
        add_box(f"D_BilgeKeel_{side}", (side * 1.24, 0, -0.82), (0.28, 1.55, 0.06), mats["Forged_Iron"],
                rot=(0, side * 0.65, 0), bev=0.008, parent=hull)
    add_box("D_HullNavyBand", (0, 0, 0.72), (3.18, 1.74, 0.48), mats["Hull_Navy"], bev=0.018, parent=hull)
    # Recessed Multi-Deck White Superstructure with Warm Cabin Windows + Top Pool + Sculpted Crimson Funnel!
    for ti, (w, zc) in enumerate([(2.98, 1.18), (2.78, 1.60), (2.54, 2.02), (2.26, 2.42), (1.92, 2.78)]):
        add_box(f"D_Deck_{ti}", (0, 0, zc), (w, 1.60, 0.38), mats["Ship_White"], bev=0.014, parent=hull)
        add_box(f"D_Glass_{ti}", (0, -0.81, zc + 0.02), (w - 0.16, 0.04, 0.18), mats["Glass_Blue"], bev=0.004, parent=hull)
        if ti % 2 == 0:
            add_box(f"D_Warm_{ti}", (0, -0.835, zc + 0.02), (w * 0.56, 0.02, 0.08), mats["Cabin_Warm"], bev=0.0, parent=hull)
    add_box("D_Funnel", (0, 0.05, 3.24), (0.76, 0.68, 0.62), mats["Safety_Crimson"], bev=0.025, parent=hull)
    add_box("D_FunnelCap", (0, 0.05, 3.58), (0.80, 0.72, 0.12), mats["Hull_Navy"], bev=0.012, parent=hull)
    # Heavy Forged-Iron Ballast Keel Bar
    add_box("D_BallastBar", (0, -0.88, -0.86), (1.68, 0.09, 0.36), mats["Forged_Iron"], bev=0.012, parent=hull)

    # PHYSICS MARKER 1: CENTER OF GRAVITY (G) + World-Vertical Downward Crimson Arrow!
    add_sphere("D_G_Sphere", (0.0, -0.98, -0.56), 0.22, mats["Glow_Gravity"], parent=hull)
    g_arrow_root = make_empty("D_GravityArrowWorld", (0.0, -1.00, -0.56), root)
    add_3d_arrow("D_GravityArrow", (0, 0, -0.18), 1.44, 0.088, mats["Glow_Gravity"], rot=(math.pi, 0, 0), parent=g_arrow_root)

    # PHYSICS MARKER 2: CENTER OF BUOYANCY (B) + World-Vertical Upward Cyan Arrow!
    b_marker = make_empty("D_CenterBuoyancy", (0.0, -1.00, -0.60), root)
    add_sphere("D_B_Sphere", (0, 0, 0), 0.22, mats["Glow_Buoyancy"], parent=b_marker)
    add_3d_arrow("D_BuoyancyArrow", (0, 0, 0.18), 1.72, 0.088, mats["Glow_Buoyancy"], rot=(0, 0, 0), parent=b_marker)

    # HORIZONTAL GOLDEN GZ LEVER-ARM BAR connecting G and B (visually proves WHY torque happens!)
    gz_bar = add_box("D_GZ_LeverBar", (0.45, -0.98, -0.56), (1.0, 0.06, 0.07), mats["Glow_Torque"], bev=0.01, parent=root)

    # GIANT CURVED 3D GOLDEN RIGHTING TORQUE ARROW (Rotates slightly as it drives ship upright!)
    torque_arrow = add_curved_torque_arrow("D_TorqueArrow", (0.0, -1.08, 0.45), 2.38, 0.105, mats["Glow_Torque"],
                                           start_deg=18, end_deg=144, parent=root)

    return {
        "hull": hull, "g_arrow_root": g_arrow_root, "b_marker": b_marker,
        "gz_bar": gz_bar, "torque_arrow": torque_arrow,
        "d_waves": d_waves, "d_sprays": d_sprays,
    }


# ==============================================================================
# STAGE E1 (X = 180): SCENE 4A — INSIDE-HULL HYDRAULIC FIN ACTUATOR ROOM MACRO!
# Twin crimson hydraulic cylinders + chrome pistons driving forged tiller crank + live pressure gauge!
# ==============================================================================
def build_stage_e1_hydraulic_room(mats, bf, f4_mid):
    cx = 180.0
    root = make_empty("StageE1_HydraulicRoom", (cx, 0, 0))
    add_studio_backdrop("StageE1", cx, -2.6, mats, size=24.0)

    # Heavy Bolted Watertight Steel Fin-Machinery Bulkhead Housing
    add_box("E1_BackWall", (0, 1.15, 0.0), (4.6, 0.22, 3.8), mats["Steel_Dark"], bev=0.02, parent=root)
    add_box("E1_Floor", (0, 0.0, -1.82), (4.6, 2.5, 0.24), mats["Forged_Iron"], bev=0.02, parent=root)
    add_box("E1_Ceiling", (0, 0.0, 1.82), (4.6, 2.5, 0.24), mats["Hull_Navy"], bev=0.02, parent=root)
    add_box("E1_RightHullWall", (2.15, 0.0, 0.0), (0.30, 2.5, 3.8), mats["Hull_Red"], bev=0.02, parent=root)

    # Massive Circular Forged Bearing Collar + Brass Rotary Seal + 10 Hex Bolts!
    add_cyl("E1_ShaftHousing", (1.65, 0.0, 0.0), 0.72, 0.85, mats["Forged_Iron"], verts=32, rot=(0, math.pi / 2, 0), parent=root)
    add_cyl("E1_BrassSeal", (1.22, 0.0, 0.0), 0.56, 0.22, mats["Machined_Brass"], verts=32, rot=(0, math.pi / 2, 0), parent=root)
    add_bolt_ring("E1_HousingBolts", (1.20, 0.0, 0.0), 0.62, 10, 0.042, 0.14, mats["Brushed_Steel"], axis="X", parent=root)

    # Rotating Splined Main Stainless Torque Shaft & Heavy Forged Steel Tiller Crank Arm!
    crank_pivot = make_empty("E1_CrankPivot", (0.72, 0.0, 0.0), root)
    add_cyl("E1_MainShaft", (0.75, 0.0, 0.0), 0.24, 2.4, mats["Chrome_Rod"], verts=24, rot=(0, math.pi / 2, 0), parent=crank_pivot)
    add_cyl("E1_CrankBoss", (0.0, 0.0, 0.0), 0.36, 0.42, mats["Forged_Iron"], verts=24, rot=(0, math.pi / 2, 0), parent=crank_pivot)
    add_box("E1_TillerArm", (0.0, 0.0, 0.0), (0.28, 0.34, 2.05), mats["Brushed_Steel"], bev=0.02, parent=crank_pivot)
    for side in (-1, 1):
        add_cyl(f"E1_ClevisPin_{side}", (0.0, 0.0, side * 0.86), 0.11, 0.48, mats["Machined_Brass"], verts=18, rot=(0, math.pi / 2, 0), parent=crank_pivot)

    # TWIN MASSIVE CRIMSON HYDRAULIC ACTUATOR CYLINDERS + GLEAMING CHROME PISTONS!
    pistons = []
    for side, sname in [(-1, "Bot"), (1, "Top")]:
        add_cyl(f"E1_HydBarrel_{sname}", (-1.05, 0.0, side * 0.86), 0.24, 1.55, mats["Safety_Crimson"], verts=24, rot=(0, math.pi / 2, 0), parent=root)
        add_cyl(f"E1_HydEndCap_{sname}", (-1.84, 0.0, side * 0.86), 0.28, 0.18, mats["Forged_Iron"], verts=24, rot=(0, math.pi / 2, 0), parent=root)
        add_cyl(f"E1_HydGland_{sname}", (-0.26, 0.0, side * 0.86), 0.27, 0.16, mats["Machined_Brass"], verts=24, rot=(0, math.pi / 2, 0), parent=root)
        p_rod = add_cyl(f"E1_HydPiston_{sname}", (0.18, 0.0, side * 0.86), 0.11, 1.18, mats["Chrome_Rod"], verts=20, rot=(0, math.pi / 2, 0), parent=root)
        pistons.append((side, p_rod))
        # Curved Braided Hydraulic Supply Hoses routing from pump accumulator!
        add_tube_curve(f"E1_Hose_{sname}", [
            (-1.62, 0.0, side * 1.12), (-1.45, 0.45, side * 1.38), (-0.45, 0.65, side * 1.48), (0.35, 0.85, side * 1.18)
        ], 0.048, mats["Forged_Iron"], parent=root)

    # LIVE HYDRAULIC PRESSURE GAUGE DIAL (12 crisp dial ticks + live needle swinging with hydraulic load!)
    gauge = make_empty("E1_PressureGauge", (-0.95, 0.65, 0.0), root)
    add_cyl("E1_GaugeRim", (0, 0, 0), 0.44, 0.16, mats["Machined_Brass"], verts=28, rot=(math.pi / 2, 0, 0), parent=gauge)
    add_cyl("E1_GaugeFace", (0, -0.07, 0), 0.38, 0.04, mats["Gauge_Face"], verts=28, rot=(math.pi / 2, 0, 0), parent=gauge)
    # 12 radial dial graduation ticks (-135 deg to +135 deg) with crimson high-pressure danger ticks
    for ti in range(12):
        ang = math.radians(-135.0 + ti * (270.0 / 11.0))
        is_maj = (ti % 3 == 0) or (ti == 11)
        t_r = 0.295 if is_maj else 0.312
        t_len = 0.075 if is_maj else 0.048
        t_w = 0.022 if is_maj else 0.014
        t_mat = mats["Safety_Crimson"] if ti >= 9 else mats["Forged_Iron"]
        add_box(f"E1_GaugeTick_{ti}", (math.sin(ang) * t_r, -0.096, math.cos(ang) * t_r),
                (t_w, 0.014, t_len), t_mat, rot=(0.0, ang, 0.0), bev=0.0, parent=gauge)
    gauge_needle = make_empty("E1_GaugeNeedle", (0, -0.112, 0), gauge)
    add_box("E1_NeedleBar", (0, 0, 0.125), (0.036, 0.02, 0.27), mats["Safety_Crimson"], bev=0.003, parent=gauge_needle)
    add_cyl("E1_NeedleCap", (0, -0.01, 0), 0.055, 0.04, mats["Forged_Iron"], verts=14, rot=(math.pi / 2, 0, 0), parent=gauge_needle)

    return {"crank_pivot": crank_pivot, "pistons": pistons, "gauge_needle": gauge_needle}


# ==============================================================================
# STAGE E2 (X = 225): SCENE 4B — THE MONEY SHOT! UNDERWATER SWEPT HYDROFOIL WING!
# Curved riveted submerged hull flank -> Swept safety-orange NACA wing deploys & pitches
# with independently articulating yellow trailing flap + 14 curved streamlines + 3 golden Lift Arrows!
# ==============================================================================
def build_stage_e2_hydrofoil_wing(mats, bf, f4_mid):
    cx = 225.0
    root = make_empty("StageE2_HydrofoilWing", (cx, 0, 0))
    add_studio_backdrop("StageE2", cx, -2.9, mats, size=28.0)

    # Underwater Cross-Section Tint Backdrop (Bright architectural ocean lab glow!)
    add_box("E2_OceanBackdrop", (1.4, 2.4, 0.2), (10.2, 0.14, 6.8), mats["Ocean_Deep_Wall"], bev=0.0, parent=root)

    # CURVED RIVETED SUBMERGED CRUISE HULL FLANK (Tilts slightly with wave roll -> Stabilizes flat!)
    hull_flank = make_empty("E2_HullFlank", (-1.55, 0.0, 0.0), root)
    # Curved lower-hull flank profile (sleek nautical curvature, NOT a flat pink rectangle!)
    flank_pts = [
        (-1.25, 2.2), (0.52, 2.2), (0.68, 0.9), (0.64, -0.8), (0.30, -1.95), (-1.25, -1.95)
    ]
    add_extruded_xz("E2_HullBodyRed", flank_pts, 3.6, mats["Hull_Red"], bev=0.03, parent=hull_flank)
    add_box("E2_HullUpperNavy", (-0.32, 0.0, 2.45), (1.84, 3.64, 0.65), mats["Hull_Navy"], bev=0.025, parent=hull_flank)
    # Recessed Dark Steel Fin-Box Pocket & Heavy Bolted Circular Brass Rotary Bearing!
    add_box("E2_FinBoxPocket", (0.62, 0.0, 0.0), (0.24, 2.25, 0.92), mats["Forged_Iron"], bev=0.02, parent=hull_flank)
    add_cyl("E2_RotaryCollar", (0.68, -0.05, 0.0), 0.44, 0.26, mats["Machined_Brass"], verts=32, rot=(0, math.pi / 2, 0), parent=hull_flank)
    add_bolt_ring("E2_HullBolts", (0.76, -0.05, 0.0), 0.36, 8, 0.032, 0.12, mats["Brushed_Steel"], axis="X", parent=hull_flank)

    # SLEEK SWEPT-BACK SAFETY-ORANGE HYDROFOIL WING FIN (NACA Airfoil + Articulated Yellow Trailing Flap!)
    fin_deploy = make_empty("E2_FinDeploy", (0.72, -0.05, 0.0), hull_flank)
    fin_pitch = make_empty("E2_FinPitch", (0.0, 0.0, 0.0), fin_deploy)
    add_cyl("E2_TorqueShaft", (0.48, 0.0, 0.0), 0.17, 1.15, mats["Chrome_Rod"], verts=24, rot=(0, math.pi / 2, 0), parent=fin_pitch)

    # Sculpted Swept-Back Tapered NACA Airfoil Wing Blade (X = 0.08 -> 3.05, swept back in +Y!)
    airfoil_yz = [
        (-0.88, 0.0), (-0.70, 0.17), (-0.30, 0.22), (0.18, 0.16), (0.64, 0.07),
        (0.84, 0.0), (0.64, -0.07), (0.18, -0.16), (-0.30, -0.22), (-0.70, -0.17),
    ]
    mesh = bpy.data.meshes.new("E2_HydrofoilBlade")
    wing = bpy.data.objects.new("E2_HydrofoilBlade", mesh)
    bpy.context.collection.objects.link(wing)
    bm = bmesh.new()
    v_root = [bm.verts.new((0.06, y, z)) for (y, z) in airfoil_yz]
    v_mid = [bm.verts.new((1.55, y * 0.86 + 0.18, z * 0.86)) for (y, z) in airfoil_yz]
    v_tip = [bm.verts.new((2.98, y * 0.62 + 0.48, z * 0.62)) for (y, z) in airfoil_yz]
    n = len(airfoil_yz)
    for r0, r1 in [(v_root, v_mid), (v_mid, v_tip)]:
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(reversed(v_root))
    bm.faces.new(v_tip)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    wing.data.materials.append(mats["Safety_Orange"])
    add_bevel(wing, 0.014, 2)
    set_smooth(wing)
    link_parent(wing, fin_pitch)

    # Structural Riveted Dark Seam Rib + Independently Articulated Yellow Trailing-Edge Flap!
    add_box("E2_WingSeamRib", (1.52, 0.14, 0.0), (0.06, 1.32, 0.36), mats["Forged_Iron"], bev=0.008, parent=fin_pitch)
    flap_pivot = make_empty("E2_TrailingFlapPivot", (1.42, 0.86, 0.0), fin_pitch)
    add_box("E2_YellowFlap", (0.0, 0.18, 0.0), (2.55, 0.34, 0.085), mats["Safety_Yellow"], rot=(0, 0, -0.11), bev=0.012, parent=flap_pivot)

    # 12 SILKY-SMOOTH CURVED GLOWING CYAN HYDRODYNAMIC STREAMLINES (18-point smooth airfoil camber + downwash!)
    streams = []
    for si in range(12):
        sx = -0.35 + (si % 4) * 0.82
        sz = -0.62 + (si // 4) * 0.62
        pts = []
        for pi in range(18):
            u_s = pi / 17.0
            yy = -2.6 + u_s * 5.2
            # Smooth Gaussian hump over airfoil leading edge + clean trailing-edge downwash
            camber = (0.24 if sz >= 0 else -0.10) * math.exp(-((yy + 0.15) ** 2) / 0.85)
            downwash = -0.38 * smoothstep(0.05, 2.4, yy)
            pts.append((sx, yy, sz + camber + downwash))
        st = add_tube_curve(f"E2_Stream_{si}", pts, 0.025, mats["Glow_Stream"], parent=root)
        streams.append((si, st))

    e2_bubbles = []
    for bi in range(14):
        bx = -0.3 + (bi % 5) * 0.72
        bz = -0.95 + (bi // 5) * 0.90
        bb = add_sphere(f"E2_Bubble_{bi}", (bx, -1.8, bz), 0.052, mats["Bubble_Glow"], segs=10, rings=8, parent=root)
        e2_bubbles.append((bi, bx, bz, bb))

    # 3 SCULPTED 3D GOLDEN UPWARD LIFT ARROWS SURGING UPWARD FROM THE WING!
    lift_arrows = []
    for li, lx in enumerate((0.25, 1.18, 2.08)):
        la = add_3d_arrow(f"E2_LiftArrow_{li}", (lx, -0.20, 0.45), 1.48, 0.088, mats["Glow_Torque"], rot=(0, 0, 0), parent=root)
        lift_arrows.append((li, lx, la))

    return {
        "hull_flank": hull_flank, "fin_deploy": fin_deploy, "fin_pitch": fin_pitch,
        "flap_pivot": flap_pivot, "streams": streams, "e2_bubbles": e2_bubbles,
        "lift_arrows": lift_arrows,
    }


# ==============================================================================
# CONTINUOUS FRAME-ACCURATE PHYSICS & MECHANICAL ENGINE (ZERO STIFFNESS!)
# Drives ocean waves, spinning propellers, pumping diesel pistons, damped harmonic
# oscillations, spray bursts, live pressure gauge, and active hydrofoil flapping!
# ==============================================================================
def setup_procedural_motion_and_culling(scene, bf, f4_mid, fps, rigs):
    stage_names = ("StageA", "StageB", "StageC", "StageD", "StageE1", "StageE2")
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
        if fr <= f4_mid:
            return "StageE1"
        return "StageE2"

    st_a, st_b, st_c, st_d, st_e1, st_e2 = rigs

    def update_frame(sc, _depsgraph=None):
        fr = sc.frame_current
        t = fr / float(fps)
        act = active_stage(fr)

        # 1) Collection Culling (Only active stage evaluated & shadow-rendered!)
        for sn, col in stage_cols.items():
            want_hide = (sn != act)
            if col.hide_render != want_hide:
                col.hide_render = want_hide

        # 2) Live Per-Stage Fluid & Mechanical Physics!
        if act == "StageA":
            is_closing = fr > bf[5]
            wave_amp = 0.09 if is_closing else 0.24
            wave_spd = 2.4 if is_closing else 3.8
            w_obj, w_meta = st_a["wave_strips"]
            w_verts = w_obj.data.vertices
            for v_idx, wx, wy in w_meta:
                w_verts[v_idx].co.z = (
                    0.88
                    + math.sin(wx * 0.68 - t * wave_spd) * wave_amp
                    + math.cos(wx * 1.28 + wy * 0.55 - t * wave_spd * 1.22) * (wave_amp * 0.26)
                )
            w_obj.data.update()
            # Twin bronze propellers & top radar spinning continuously!
            for idx, ph in enumerate(st_a["props"]):
                ph.rotation_euler.x = (1 if idx == 0 else -1) * t * 14.0
            st_a["radar_bar"].rotation_euler.z = t * 4.5

            if not is_closing:
                lt = (fr - bf[0]) / float(fps)
                # Natural coupled ocean heave + roll + slight pitch lag!
                roll = math.sin(lt * 2.25) * 0.28 + math.sin(lt * 4.5) * 0.04
                pitch = math.cos(lt * 1.8) * 0.045
                heave = math.cos(lt * 2.25 - 0.5) * 0.20
                st_a["ship"].location = Vector((0.0, 0.0, -0.42 + heave))
                st_a["ship"].rotation_euler = Euler((roll, pitch, 0.0))
                st_a["keel_glow"].scale = Vector((0.001, 0.001, 0.001))
                # Bow foam splashes bursting upward with swell rhythm!
                burst = max(0.0, math.sin(lt * 2.25 + 0.6))
                for si, sx, sy, sz, sp in st_a["splashes"]:
                    ph_s = (lt * 2.6 + si * 0.37) % 1.0
                    sc_v = (0.35 + burst * 0.95) * math.sin(ph_s * math.pi)
                    sp.scale = Vector((sc_v, sc_v, sc_v))
                    sp.location = Vector((sx - ph_s * 0.65, sy - ph_s * 0.45, sz + math.sin(ph_s * math.pi) * 0.52))
            else:
                lt = (fr - bf[5]) / float(fps)
                dur5 = max(1.0, (bf[6] - bf[5]) / float(fps))
                u = clamp01(lt / dur5)
                st_a["ship"].location = Vector((-0.35 + u * 0.85, 0.0, -0.38 + math.sin(lt * 1.4) * 0.04))
                st_a["ship"].rotation_euler = Euler((math.sin(lt * 1.4) * 0.025, 0.0, 0.0))
                glow_s = smoothstep(0.0, 0.25, u) * (1.04 + 0.08 * math.sin(lt * 4.0))
                st_a["keel_glow"].scale = Vector((max(0.001, glow_s), max(0.001, glow_s), max(0.001, glow_s)))
                for _, sx, sy, sz, sp in st_a["splashes"]:
                    sp.scale = Vector((0.001, 0.001, 0.001))

        elif act == "StageB":
            lt = (fr - bf[1]) / float(fps)
            dur1 = max(1.0, (bf[2] - bf[1]) / float(fps))
            # Push arrow taps Weeble right at t = 0.25s..0.95s -> launches genuine damped harmonic self-righting wobble!
            if lt < 0.75:
                u_p = smoothstep(0.0, 0.65, lt)
                st_b["push_arrow"].location = Vector((-4.2 + u_p * 1.15, 0.0, 0.65))
                st_b["push_arrow"].scale = Vector((1.0, 1.0, 1.0))
            elif lt < 1.35:
                u_r = smoothstep(0.75, 1.35, lt)
                st_b["push_arrow"].location = Vector((-3.05 - u_r * 1.5, 0.0, 0.65))
                s_p = max(0.001, 1.0 - u_r)
                st_b["push_arrow"].scale = Vector((s_p, s_p, s_p))
            else:
                st_b["push_arrow"].scale = Vector((0.001, 0.001, 0.001))

            # True damped harmonic pendulum physics (feels HEAVY at base & SPRINGY!)
            t_osc = max(0.0, lt - 0.35)
            wobble = math.exp(-0.42 * t_osc) * math.sin(t_osc * 2.85)
            st_b["weeble"].rotation_euler = Euler((0.0, wobble * 0.68, 0.0))
            st_b["ship_cs"].rotation_euler = Euler((0.0, wobble * 0.34, 0.0))

            # Front white shell glides smoothly UP & vanishes cleanly between 22%..48% of Scene 1!
            u_peel = smoothstep(dur1 * 0.22, dur1 * 0.48, lt)
            st_b["front_peel"].location = Vector((0.0, -0.78, 2.62 + u_peel * 4.2))
            s_sk = 0.001 if u_peel > 0.96 else 1.0
            st_b["front_peel"].scale = Vector((s_sk, s_sk, s_sk))

            # Airy cyan rings float gently upward inside hollow cabins & Weeble top!
            for ri, z0, ar1, ar2 in st_b["air_rings"]:
                drift = (lt * 0.42 + ri * 0.25) % 1.0
                ar1.location.z = 1.48 + drift * 2.20
                ar2.location.z = 1.02 + drift * 1.35

        elif act == "StageC":
            lt = (fr - bf[2]) / float(fps)
            dur2 = max(1.0, (bf[3] - bf[2]) / float(fps))
            # Front hull plate slides smoothly down & away!
            u_op = smoothstep(0.0, dur2 * 0.16, lt)
            st_c["front_plate"].location = Vector((0.0, -1.32, -u_op * 4.8))
            s_fp = 0.001 if u_op > 0.96 else 1.0
            st_c["front_plate"].scale = Vector((s_fp, s_fp, s_fp))

            # REAL 6-CYLINDER CRANK-SLIDER DIESEL KINEMATICS!
            theta = lt * 8.2
            st_c["crankshaft"].rotation_euler = Euler((theta, math.pi / 2, 0.0))
            st_c["flywheel"].rotation_euler = Euler((theta, 0.0, 0.0))
            st_c["turbo_wheel"].rotation_euler = Euler((theta * 3.4, math.pi / 2, 0.0))
            crank_r = 0.15
            for px, phase, pis, rod, web in st_c["pistons"]:
                ang = theta + phase
                dz = math.sin(ang) * crank_r
                dy = math.cos(ang) * crank_r
                pis.location = Vector((px, -0.04, 0.24 + dz))
                rod.location = Vector((px, -0.04 + dy * 0.45, -0.05 + dz * 0.5))
                rod.rotation_euler = Euler((-dy * 1.45, 0.0, 0.0))
                web.rotation_euler = Euler((ang, 0.0, 0.0))

            # 4 Ballast Tanks Fill Sequentially with Sloshing Micro-Ripple + Rising Bubbles!
            for bi, b_piv in enumerate(st_c["ballast_fills"]):
                u_fill = smoothstep(dur2 * (0.22 + bi * 0.08), dur2 * (0.50 + bi * 0.08), lt)
                fill_h = 0.22 + u_fill * 0.78 + math.sin(lt * 5.0 + bi) * 0.02
                b_piv.scale = Vector((1.0, 1.0, fill_h))
            for idx, bx, bub in st_c["ballast_bubbles"]:
                ph_b = (lt * 0.85 + idx * 0.19) % 1.0
                bub.location = Vector((bx + math.sin(lt * 4.0 + idx) * 0.06, -0.72, -1.58 + ph_b * 0.92))
                sb = math.sin(ph_b * math.pi) * 1.05
                bub.scale = Vector((max(0.001, sb), max(0.001, sb), max(0.001, sb)))

        elif act == "StageD":
            lt = (fr - bf[3]) / float(fps)
            dur3 = max(1.0, (bf[4] - bf[3]) / float(fps))
            # Continuous smooth rolling ocean surface wave from left to right!
            dw_obj, dw_meta = st_d["d_waves"]
            dw_verts = dw_obj.data.vertices
            for v_idx, wx, wy in dw_meta:
                dw_verts[v_idx].co.z = (
                    -0.04
                    + math.sin(wx * 0.85 - lt * 3.8) * 0.16
                    + math.cos(wx * 1.55 + wy * 0.70 - lt * 4.6) * 0.04
                )
            dw_obj.data.update()

            # Dynamic Multi-Phase Ship Roll Physics:
            # 0..32%: Wave hits -> rolls sharply to +27 deg (+0.47 rad)
            # 32..56%: Holds peak lever arm while B glides out & Torque fires
            # 56..100%: Snaps back upright with realistic damped spring rebound (+27 -> -11 -> +5 -> 0)!
            u = lt / dur3
            if u < 0.32:
                roll = smoothstep(0.0, 0.32, u) * 0.47
            elif u < 0.56:
                roll = 0.47 - smoothstep(0.32, 0.56, u) * 0.03 + math.sin(lt * 4.0) * 0.012
            else:
                ur = (u - 0.56) / 0.44
                roll = 0.44 * math.exp(-3.4 * ur) * math.cos(ur * math.pi * 2.45)

            st_d["hull"].rotation_euler = Euler((0.0, roll, 0.0))

            # Impact Water Spray Burst right at wave strike (u = 0.08..0.34)!
            for si, sp in st_d["d_sprays"]:
                if 0.06 < u < 0.36:
                    us = clamp01((u - 0.06 - (si % 4) * 0.02) / 0.22)
                    s_v = math.sin(us * math.pi) * 1.25
                    sp.scale = Vector((max(0.001, s_v), max(0.001, s_v), max(0.001, s_v)))
                    sp.location = Vector((
                        -1.55 - us * (0.4 + (si % 3) * 0.35),
                        -0.65 - (si % 2) * 0.25,
                        0.10 + math.sin(us * math.pi) * (0.65 + (si % 4) * 0.22),
                    ))
                else:
                    sp.scale = Vector((0.001, 0.001, 0.001))

            # Exact Physics Kinematics for Gravity (G), Shifted Buoyancy (B), GZ Lever Bar & Torque Arrow!
            gx = -0.56 * math.sin(roll)
            gz = -0.56 * math.cos(roll)
            st_d["g_arrow_root"].location = Vector((gx, -1.00, gz))

            bx = gx + math.sin(roll) * 2.35
            bz = -0.58 + abs(math.sin(roll)) * 0.16
            st_d["b_marker"].location = Vector((bx, -1.00, bz))

            # Golden GZ Lever-Arm Bar dynamically stretches between G and B!
            gz_len = abs(bx - gx)
            if gz_len > 0.12:
                st_d["gz_bar"].location = Vector(((gx + bx) * 0.5, -0.98, (gz + bz) * 0.5))
                st_d["gz_bar"].scale = Vector((gz_len, 1.0, 1.0))
            else:
                st_d["gz_bar"].scale = Vector((0.001, 0.001, 0.001))

            # Curved Golden Righting Torque Arrow surges ON at peak tilt & pulses while driving ship upright!
            tq_s = smoothstep(0.24, 0.38, u) * (1.0 - smoothstep(0.86, 1.0, u) * 0.22)
            pulse = 1.0 + 0.05 * math.sin(lt * 8.0)
            st_d["torque_arrow"].scale = Vector((max(0.001, tq_s * pulse), max(0.001, tq_s * pulse), max(0.001, tq_s * pulse)))
            st_d["torque_arrow"].rotation_euler = Euler((0.0, -0.08 * math.sin(lt * 5.0), 0.0))

        elif act == "StageE1":
            lt = (fr - bf[4]) / float(fps)
            # Active Twin Hydraulic Ram Reciprocation driving Forged Tiller Crank & Live Pressure Gauge!
            ang = math.sin(lt * 3.4) * 0.44
            st_e1["crank_pivot"].rotation_euler = Euler((ang, 0.0, 0.0))
            for side, p_rod in st_e1["pistons"]:
                p_rod.location.x = 0.18 + side * math.sin(ang) * 0.42
            # Pressure gauge needle kicks briskly up to red high-pressure zone with hydraulic load pulses!
            load = 0.35 + abs(math.sin(lt * 3.4)) * 0.65
            st_e1["gauge_needle"].rotation_euler = Euler((0.0, -2.1 + load * 4.1, 0.0))

        elif act == "StageE2":
            lt = (fr - f4_mid) / float(fps)
            dur4b = max(1.0, (bf[5] - f4_mid) / float(fps))
            u = lt / dur4b
            # 1) Safety-orange swept hydrofoil swings smoothly OUT from hull pocket (-78 deg -> 0 deg deployed)!
            u_dep = smoothstep(0.0, 0.28, u)
            st_e2["fin_deploy"].rotation_euler = Euler((0.0, 0.0, -1.36 * (1.0 - u_dep)))

            # 2) Active Airplane-Wing Pitch Stabilization + Independent Yellow Trailing-Edge Flap!
            u_act = smoothstep(0.24, 0.44, u)
            pitch_ang = u_act * (-0.36 * math.sin(max(0.0, u - 0.20) * math.pi * 2.1 + 0.55) - 0.18)
            st_e2["fin_pitch"].rotation_euler = Euler((pitch_ang, 0.0, 0.0))
            st_e2["flap_pivot"].rotation_euler = Euler((pitch_ang * 0.85, 0.0, 0.0))
            # Subtle hull flank stabilizing back to dead flat as lift kicks in!
            hull_roll = (1.0 - u_act) * 0.09 * math.sin(lt * 3.0)
            st_e2["hull_flank"].rotation_euler = Euler((0.0, hull_roll, 0.0))

            # 3) Silky Zero-Pop Rushing Curved Cyan Streamlines & Micro-Bubbles flowing continuously past the wing!
            for si, st in st_e2["streams"]:
                ph_st = (lt * 1.35 + si * 0.29) % 1.0
                st.location.y = -0.85 + ph_st * 1.70
                st.rotation_euler.x = pitch_ang * 0.38
                s_env = max(0.001, math.sin(ph_st * math.pi))
                st.scale = Vector((s_env, 0.72 + 0.28 * s_env, s_env))
            for bi, bx, bz, bb in st_e2["e2_bubbles"]:
                ph_b = (lt * 1.45 + bi * 0.17) % 1.0
                bb.location = Vector((bx, -2.2 + ph_b * 4.4, bz + math.sin(ph_b * math.pi) * 0.18))

            # 4) 3 Sculpted Golden Upward Lift Arrows surge upward & pulse cleanly!
            lift_s = smoothstep(0.30, 0.48, u)
            for li, lx, la in st_e2["lift_arrows"]:
                p_v = lift_s * (0.95 + 0.10 * math.sin(lt * 7.0 + li * 0.7))
                la.scale = Vector((max(0.001, p_v), max(0.001, p_v), max(0.001, p_v)))
                la.location.z = 0.34 + 0.22 * lift_s + 0.08 * math.sin(lt * 7.0 + li * 0.7)

    bpy.app.handlers.frame_change_pre.clear()
    bpy.app.handlers.frame_change_pre.append(update_frame)
    update_frame(scene)
    return update_frame


# ==============================================================================
# CINEMATIC 7-SHOT HARD-CUT CAMERA DIRECTOR (9:16 Vertical Golden Framing!)
# ==============================================================================
def setup_camera_director(bf, f4_mid):
    bpy.ops.object.camera_add(location=(0, -16, 3))
    cam = bpy.context.active_object
    cam.name = "KitaBedah_Camera"
    bpy.context.scene.camera = cam
    cam.data.lens = 44
    cam.data.clip_end = 400.0
    cam.data.shift_y = -0.05

    target = make_empty("Camera_Target", (0, 0, 1.2))
    con = cam.constraints.new(type="TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    def set_shot(f_start, f_end, cam_s, cam_e, tgt_s, tgt_e, lens=44):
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

    # Scene 0 (Stage A @ X=0): Dramatic Low-Angle Crane Rise along 18-Story Bow & Rolling Hull!
    set_shot(bf[0] + 1, bf[1],
             cam_s=(10.2, -18.8, 1.6), cam_e=(6.4, -16.4, 4.4),
             tgt_s=(0.45, 0.0, 1.35), tgt_e=(0.05, 0.0, 1.20), lens=40)

    # Scene 1 (Stage B @ X=45): Side-by-Side Weeble Toy & Detailed Multi-Deck Ship Cutaway!
    set_shot(bf[1] + 1, bf[2],
             cam_s=(45.0 + 1.0, -16.4, 1.45), cam_e=(45.0 - 0.5, -14.8, 1.15),
             tgt_s=(45.0 - 0.1, 0.0, 0.35), tgt_e=(45.0 + 0.05, 0.0, 0.35), lens=44)

    # Scene 2 (Stage C @ X=90): Living 6-Cyl Pumping Marine Diesel Engine, Fuel & Filling Ballast!
    set_shot(bf[2] + 1, bf[3],
             cam_s=(90.0 + 2.4, -15.6, 1.15), cam_e=(90.0 - 1.1, -13.0, 0.35),
             tgt_s=(90.0 + 0.0, 0.0, 0.0), tgt_e=(90.0 - 0.25, 0.0, -0.15), lens=44)

    # Scene 3 (Stage D @ X=135): Dynamic Wave Impact -> G vs B Shifted Lever Arm & Golden Torque Rebound!
    set_shot(bf[3] + 1, bf[4],
             cam_s=(135.0 + 0.8, -13.4, 1.20), cam_e=(135.0 - 0.3, -12.2, 0.92),
             tgt_s=(135.0 + 0.05, 0.0, 0.42), tgt_e=(135.0 + 0.10, 0.0, 0.42), lens=44)

    # Scene 4A (Stage E1 @ X=180): HARD-CUT Inside-Hull Twin Hydraulic Rams, Tiller Crank & Live Pressure Gauge!
    set_shot(bf[4] + 1, f4_mid,
             cam_s=(180.0 - 0.6, -10.4, 0.85), cam_e=(180.0 + 0.6, -9.2, 0.45),
             tgt_s=(180.0 + 0.10, 0.0, 0.05), tgt_e=(180.0 + 0.18, 0.0, 0.05), lens=46)

    # Scene 4B (Stage E2 @ X=225): HARD-CUT THE MONEY SHOT — Elevated 3/4 Underwater Swept Hydrofoil Wing & Flap!
    set_shot(f4_mid + 1, bf[5],
             cam_s=(225.0 + 3.8, -12.4, 3.7), cam_e=(225.0 + 1.8, -10.8, 2.9),
             tgt_s=(225.0 + 0.35, 0.0, 0.12), tgt_e=(225.0 + 0.45, 0.0, 0.18), lens=44)

    # Scene 5 (Stage A @ X=0): Majestic Steady Closing Pull-Back with Rotating Propellers & Golden Keel Aura!
    set_shot(bf[5] + 1, bf[6],
             cam_s=(5.6, -15.8, 2.4), cam_e=(9.8, -21.2, 5.2),
             tgt_s=(0.0, 0.0, 1.05), tgt_e=(0.0, 0.0, 1.35), lens=40)

    return cam


# ==============================================================================
# WORLD STUDIO SOFTBOX + CROSS-VERSION EEVEE SETUP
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
        ("gtao_factor", 1.30),
        ("use_bloom", True),
        ("bloom_threshold", 1.25),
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

    # Bright High-Contrast Studio Softbox World (Gives crisp metallic reflections just like Ep 3!)
    world = bpy.data.worlds.new("KitaBedahMaritimeProWorld")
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
    ramp.color_ramp.elements[0].color = (0.24, 0.30, 0.38, 1.0)
    e1 = ramp.color_ramp.elements.new(0.42)
    e1.color = (0.76, 0.83, 0.90, 1.0)
    e2 = ramp.color_ramp.elements.new(0.64)
    e2.color = (1.68, 1.74, 1.84, 1.0)
    ramp.color_ramp.elements[-1].position = 0.95
    ramp.color_ramp.elements[-1].color = (0.70, 0.82, 0.95, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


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

    # Mid-beat hard-cut inside Scene 4: 4A (Inside Hydraulic Rams, 40%) -> 4B (Outside Hydrofoil Wing, 60%)!
    f4_mid = bf[4] + int((bf[5] - bf[4]) * 0.40)

    print(f"[Blender Ep4 Pro] Building 7-Shot Cruise Ship Stability @ {fps} FPS, {duration_frames} frames, beats={bf}, f4_mid={f4_mid}")

    setup_world_and_render(scene, fps, duration_frames, args.samples, args.res_pct)
    mats = build_materials()
    st_a = build_stage_a_ship_hero(mats, bf)
    st_b = build_stage_b_weeble_comparison(mats, bf)
    st_c = build_stage_c_keel_machinery(mats, bf)
    st_d = build_stage_d_righting_physics(mats, bf)
    st_e1 = build_stage_e1_hydraulic_room(mats, bf, f4_mid)
    st_e2 = build_stage_e2_hydrofoil_wing(mats, bf, f4_mid)
    build_traveling_light_rig(bf, f4_mid)
    setup_camera_director(bf, f4_mid)
    update_frame = setup_procedural_motion_and_culling(scene, bf, f4_mid, fps, (st_a, st_b, st_c, st_d, st_e1, st_e2))

    if args.qa_stills:
        os.makedirs(args.qa_stills, exist_ok=True)
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        qa_shots = [
            ("01_s0_ship_hero", bf[0] + int((bf[1] - bf[0]) * 0.25)),
            ("02_s0_ship_swell", bf[0] + int((bf[1] - bf[0]) * 0.72)),
            ("03_s1_weeble_push", bf[1] + int((bf[2] - bf[1]) * 0.16)),
            ("04_s1_cabins_xray", bf[1] + int((bf[2] - bf[1]) * 0.70)),
            ("05_s2_diesel_pistons", bf[2] + int((bf[3] - bf[2]) * 0.62)),
            ("06_s3_wave_tilt_gz", bf[3] + int((bf[4] - bf[3]) * 0.44)),
            ("07_s3_torque_rebound", bf[3] + int((bf[4] - bf[3]) * 0.70)),
            ("08_s4a_hydraulic_rams", bf[4] + int((f4_mid - bf[4]) * 0.60)),
            ("09_s4b_hydrofoil_lift", f4_mid + int((bf[5] - f4_mid) * 0.68)),
            ("10_s5_closing_steady", bf[5] + int((bf[6] - bf[5]) * 0.72)),
        ]
        t0 = time.time()
        for name, fr in qa_shots:
            fr = max(1, min(duration_frames, fr))
            scene.frame_set(fr)
            update_frame(scene)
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
    update_frame(scene)

    t0 = time.time()
    print(f"[Blender Ep4 Pro] Rendering frames {scene.frame_start}..{scene.frame_end} -> {args.out}", flush=True)
    bpy.ops.render.render(animation=True)
    dt = time.time() - t0
    n_f = scene.frame_end - scene.frame_start + 1
    print(f"[Blender Ep4 Pro] DONE! {n_f} frames rendered in {dt:.1f}s ({dt / max(1, n_f):.2f}s/frame) -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
