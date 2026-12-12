#!/usr/bin/env python3
"""
Native Blender 4.0 Headless Kita Bedah Cycles + Freestyle Ink-Outline Renderer.
Loads public/models/airliner-kitabedah.glb, lifts the solid-walled cutaway hatch,
sets up Kita Bedah studio lighting + orthographic-style 3/4 camera + Freestyle black ink edges,
and renders a studio-grade 9:16 thumbnail / hero frame!
"""
import math
import os
import bpy

GLB_PATH = os.environ.get("STUDIO_GLB_PATH", os.path.join(os.getcwd(), "public", "models", "airliner-kitabedah.glb"))
OUT_IMG = os.environ.get("STUDIO_OUT_IMG", os.path.join(os.getcwd(), "out", "kitabedah-thumbnail.png"))
os.makedirs(os.path.dirname(OUT_IMG), exist_ok=True)


def render_kitabedah_cycles():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Import our sculpted CAD airliner GLB
    bpy.ops.import_scene.gltf(filepath=GLB_PATH)

    # Lift the solid-walled cutaway roof hatch & copper Faraday cage cleanly for hero thumbnail
    upper = bpy.data.objects.get("Fuselage_Upper_Cutaway")
    if upper:
        upper.location.z += 1.45
        upper.rotation_euler.x += 0.14
    faraday = bpy.data.objects.get("Faraday_Cage")
    if faraday:
        faraday.location.z += 0.35

    # Clean warm Kita Bedah studio floor plane
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -1.65))
    floor = bpy.context.active_object
    mat_floor = bpy.data.materials.new("Studio_Paper")
    mat_floor.use_nodes = True
    bsdf = mat_floor.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.93, 0.92, 0.88, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.92
    floor.data.materials.append(mat_floor)

    # Bright soft studio world illumination (no crushed black shadows!)
    world = bpy.data.worlds.new("KitaBedahWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.82, 0.89, 0.96, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    # Soft Area Key Light + Cool Rim Light
    bpy.ops.object.light_add(type="AREA", location=(6.5, -7.5, 9.5))
    key = bpy.context.active_object
    key.data.energy = 1400
    key.data.size = 5.5
    key.rotation_euler = (math.radians(42), 0, math.radians(38))

    bpy.ops.object.light_add(type="AREA", location=(-7.0, 6.0, 6.0))
    rim = bpy.context.active_object
    rim.data.energy = 600
    rim.data.size = 4.0
    rim.data.color = (0.75, 0.9, 1.0)
    rim.rotation_euler = (math.radians(-45), 0, math.radians(-135))

    # Crisp 3/4 Elevated Camera (9:16 portrait)
    bpy.ops.object.camera_add(location=(5.4, -7.2, 4.4))
    cam = bpy.context.active_object
    scene.camera = cam
    cam.data.lens = 52
    direction = bpy.data.objects.get("Cabin_Skeleton").location - cam.location if bpy.data.objects.get("Cabin_Skeleton") else (0, 0, 0)
    from mathutils import Vector
    look_vec = Vector((0.1, 0.0, 0.35)) - cam.location
    cam.rotation_euler = look_vec.to_track_quat("-Z", "Y").to_euler()

    # Cycles CPU + OpenImageDenoise + Freestyle Ink Outlines (True Kita Bedah look!)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 720
    scene.render.resolution_y = 1280
    scene.render.resolution_percentage = 100
    scene.render.filepath = OUT_IMG

    # Enable Freestyle crisp dark technical ink contour outlines!
    scene.render.use_freestyle = True
    scene.render.line_thickness = 1.35
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    if len(vl.freestyle_settings.linesets) == 0:
        vl.freestyle_settings.linesets.new("KitaBedahInk")
    ls = vl.freestyle_settings.linesets[0]
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("KitaBedahLine")
    ls.select_silhouette = True
    ls.select_crease = True
    ls.select_border = True
    ls.linestyle.color = (0.06, 0.09, 0.16)
    ls.linestyle.thickness = 1.4

    bpy.ops.render.render(write_still=True)
    print(f"Rendered native Blender 4.0 Cycles+Freestyle Kita Bedah hero -> {OUT_IMG}")


if __name__ == "__main__":
    render_kitabedah_cycles()
