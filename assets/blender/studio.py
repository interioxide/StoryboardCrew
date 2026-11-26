"""Reusable headless Blender 5.x PBR studio helpers for vertical 9:16 shorts.

Inspired by semi-realistic PBR explainer shorts: AgX tone mapping, 3-point
studio/cinematic lighting, Principled BSDF materials (subsurface skin, marble,
glass, brushed metal, terracotta), smooth camera rigs, and articulated 3D human figures.
"""

import argparse
import math
import os
import sys
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--frames", type=int, default=90)
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--out", required=True)
    p.add_argument("--still", default="")
    p.add_argument("--engine", default="eevee", choices=["eevee", "cycles"])
    p.add_argument("--samples", type=int, default=24)
    return p.parse_args(argv)


def reset_scene(frames=90, fps=30, width=1080, height=1920, engine="eevee", samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = max(1, frames)
    scene.render.fps = fps
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100

    # Blender 5.x uses BLENDER_EEVEE (EEVEE Next); fall back gracefully if needed.
    avail = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
    if engine == "cycles" and "CYCLES" in avail:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
    elif "BLENDER_EEVEE" in avail:
        scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = samples
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = False
    elif "BLENDER_EEVEE_NEXT" in avail:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.eevee.taa_render_samples = samples

    # Filmic / AgX color management for crisp PBR contrast
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.0
    return scene


def setup_world(mood="studio"):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")

    palettes = {
        "studio": ((0.18, 0.34, 0.54, 1.0), (0.48, 0.74, 0.94, 1.0), 0.9),
        "golden": ((0.42, 0.24, 0.14, 1.0), (0.96, 0.68, 0.40, 1.0), 1.0),
        "daylight": ((0.35, 0.56, 0.82, 1.0), (0.78, 0.88, 0.98, 1.0), 1.0),
        "dramatic": ((0.03, 0.05, 0.10, 1.0), (0.14, 0.20, 0.32, 1.0), 0.7),
    }
    lo, hi, strength = palettes.get(mood, palettes["studio"])
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = lo
    ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[1].color = hi
    bg.inputs["Strength"].default_value = strength

    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # 3-point PBR studio lighting
    def area_light(name, loc, target, energy, size, color):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo_obj = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo_obj)
        lo_obj.location = loc
        direction = Vector(target) - Vector(loc)
        lo_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lo_obj

    if mood == "golden":
        area_light("KeyLight", (6, -5, 7), (0, 0, 1.5), 1100, 4.0, (1.0, 0.86, 0.68))
        area_light("FillLight", (-6, -3, 4), (0, 0, 1.5), 260, 5.0, (0.72, 0.84, 1.0))
        area_light("RimLight", (-3, 7, 5), (0, 0, 1.8), 650, 3.0, (1.0, 0.75, 0.48))
    elif mood == "dramatic":
        area_light("KeyLight", (5, -4, 6), (0, 0, 1.5), 950, 2.6, (0.95, 0.90, 1.0))
        area_light("FillLight", (-6, -2, 3), (0, 0, 1.2), 140, 4.5, (0.45, 0.62, 1.0))
        area_light("RimLight", (0, 7, 5), (0, 0, 1.8), 800, 2.5, (1.0, 0.72, 0.45))
    else:
        area_light("KeyLight", (5.5, -5.5, 7.0), (0, 0, 1.5), 950, 4.5, (1.0, 0.97, 0.92))
        area_light("FillLight", (-6.0, -3.5, 4.5), (0, 0, 1.5), 340, 5.5, (0.82, 0.90, 1.0))
        area_light("RimLight", (-2.0, 6.5, 5.5), (0, 0, 1.8), 520, 3.5, (1.0, 0.98, 0.95))


def hex_to_rgba(h, alpha=1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    # Convert sRGB to linear for Blender Principled BSDF
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def make_pbr_material(
    name,
    color="#CCCCCC",
    roughness=0.45,
    metallic=0.0,
    subsurface=0.0,
    transmission=0.0,
    ior=1.45,
    noise_bump=0.0,
    noise_scale=12.0,
    emission=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(color) if isinstance(color, str) else color
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Subsurface Weight" in bsdf.inputs and subsurface > 0:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
        if "Subsurface Scale" in bsdf.inputs:
            bsdf.inputs["Subsurface Scale"].default_value = 0.04
    if "Transmission Weight" in bsdf.inputs and transmission > 0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Emission Strength" in bsdf.inputs and emission > 0:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = emission

    if noise_bump > 0:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = noise_scale
        tex.inputs["Detail"].default_value = 6.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = noise_bump
        nt.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def set_smooth(obj, subdiv=0):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True
        if subdiv > 0:
            mod = obj.modifiers.new("Subsurf", "SUBSURF")
            mod.levels = subdiv
            mod.render_levels = subdiv


def add_box(name, loc, scale, mat, bevel=0.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, loc, radius, depth, mat, vertices=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_ground(color="#A6825B", roughness=0.78, noise_bump=0.14, size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.active_object
    g.name = "Ground"
    mat = make_pbr_material("GroundMat", color=color, roughness=roughness, noise_bump=noise_bump, noise_scale=8.0)
    g.data.materials.append(mat)
    return g


def add_human_figure(
    name="Person",
    loc=(0, 0, 0),
    rot_z=0.0,
    skin="#E2B18C",
    outfit="#8B2635",
    pants="#3B342E",
    hair="#2C221E",
    pose="standing",
    frames=90,
):
    """Articulated semi-realistic stylized 3D human with subsurface skin and subtle animation."""
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)

    m_skin = make_pbr_material(f"{name}_Skin", color=skin, roughness=0.48, subsurface=0.35)
    m_outfit = make_pbr_material(f"{name}_Outfit", color=outfit, roughness=0.78, noise_bump=0.06, noise_scale=28)
    m_pants = make_pbr_material(f"{name}_Pants", color=pants, roughness=0.82)
    m_hair = make_pbr_material(f"{name}_Hair", color=hair, roughness=0.62)
    m_eye = make_pbr_material(f"{name}_Eye", color="#141418", roughness=0.12)
    m_sclera = make_pbr_material(f"{name}_Sclera", color="#F4F4F0", roughness=0.2)

    def part(obj, parent=root):
        obj.parent = parent
        return obj

    # Legs + Pelvis (connected cleanly with no gaps)
    part(add_sphere(f"{name}_Pelvis", (0, 0, 0.84), 0.21, m_pants, scale=(1.05, 0.72, 0.78)))
    for sx, tag in ((-0.105, "L"), (0.105, "R")):
        part(add_cylinder(f"{name}_Leg_{tag}", (sx, 0, 0.46), 0.082, 0.78, m_pants, 24))
        part(add_box(f"{name}_Shoe_{tag}", (sx, -0.045, 0.06), (0.088, 0.14, 0.06), m_hair, bevel=0.025))

    # Torso (clean beveled rounded chest/waist + shoulders so arms connect seamlessly)
    torso = part(add_box(f"{name}_Torso", (0, 0, 1.15), (0.23, 0.145, 0.31), m_outfit, bevel=0.075))
    part(add_sphere(f"{name}_ShoulderL", (-0.23, 0, 1.36), 0.085, m_outfit))
    part(add_sphere(f"{name}_ShoulderR", (0.23, 0, 1.36), 0.085, m_outfit))

    # Neck & Head (smooth sculpted oval with facial features)
    part(add_cylinder(f"{name}_Neck", (0, 0, 1.49), 0.068, 0.16, m_skin, 20))
    head = part(add_sphere(f"{name}_Head", (0, 0, 1.67), 0.175, m_skin, scale=(0.88, 0.94, 1.08)))
    # Nose, Ears, Eyes, Eyebrows, Mouth parented to head so head turns smoothly
    part(add_sphere(f"{name}_Nose", (0, -0.165, -0.01), 0.025, m_skin, scale=(0.8, 1.25, 1.1)), head)
    for sx, tag in ((-0.15, "L"), (0.15, "R")):
        part(add_sphere(f"{name}_Ear_{tag}", (sx, 0.0, 0.0), 0.032, m_skin, scale=(0.55, 0.85, 1.2)), head)
    for sx, tag in ((-0.055, "L"), (0.055, "R")):
        part(add_sphere(f"{name}_EyeW_{tag}", (sx, -0.140, 0.025), 0.024, m_sclera), head)
        part(add_sphere(f"{name}_EyeP_{tag}", (sx, -0.158, 0.025), 0.013, m_eye), head)
        part(add_box(f"{name}_Brow_{tag}", (sx, -0.152, 0.062), (0.030, 0.012, 0.009), m_hair, bevel=0.004), head)
    part(add_box(f"{name}_Mouth", (0, -0.155, -0.065), (0.042, 0.012, 0.010), m_eye, bevel=0.004), head)
    part(add_sphere(f"{name}_Hair", (0, 0.018, 0.055), 0.182, m_hair, scale=(0.91, 0.97, 0.86)), head)

    # Articulated Arms pivoted at shoulders (hands parented to arms so they never float)
    def make_arm(side_x, tag, rot_x, rot_y):
        pivot = bpy.data.objects.new(f"{name}_ArmPivot_{tag}", None)
        bpy.context.collection.objects.link(pivot)
        pivot.parent = root
        pivot.location = (side_x, 0, 1.36)
        pivot.rotation_euler = (rot_x, rot_y, 0)
        part(add_cylinder(f"{name}_Arm_{tag}", (0, 0, -0.25), 0.062, 0.50, m_outfit, 20), pivot)
        part(add_sphere(f"{name}_Hand_{tag}", (0, 0, -0.52), 0.056, m_skin), pivot)
        return pivot

    arm_l = make_arm(-0.26, "L", 0.05, 0.12)
    r_rx, r_ry = (-0.95, -0.25) if pose in ("pointing", "holding") else (0.05, -0.12)
    arm_r = make_arm(0.26, "R", r_rx, r_ry)

    # Subtle life animation: breathing + head turn + arm gesture
    for f, dz, rz in ((1, 0.0, 0.0), (max(2, frames // 2), 0.012, 0.09), (max(3, frames), 0.0, -0.04)):
        head.location.z = 1.67 + dz
        head.rotation_euler.z = rz
        head.keyframe_insert("location", frame=f)
        head.keyframe_insert("rotation_euler", frame=f)
        arm_l.rotation_euler.x = 0.05 + dz * 4.0
        arm_l.keyframe_insert("rotation_euler", frame=f)
        arm_r.rotation_euler.x = r_rx - dz * 6.0
        arm_r.keyframe_insert("rotation_euler", frame=f)

    return root


def add_camera(loc_start, loc_end, target_start, target_end, frames=90, lens=45, dof_dist=None, fstop=2.8):
    cam_data = bpy.data.cameras.new("MainCam")
    cam_data.lens = lens
    cam_data.clip_start = 0.1
    cam_data.clip_end = 250.0
    if dof_dist:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = dof_dist
        cam_data.dof.aperture_fstop = fstop

    cam = bpy.data.objects.new("MainCam", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    target = bpy.data.objects.new("CamTarget", None)
    bpy.context.collection.objects.link(target)
    c = cam.constraints.new("TRACK_TO")
    c.target = target
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"

    cam.location = loc_start
    cam.keyframe_insert("location", frame=1)
    cam.location = loc_end
    cam.keyframe_insert("location", frame=max(2, frames))

    target.location = target_start
    target.keyframe_insert("location", frame=1)
    target.location = target_end
    target.keyframe_insert("location", frame=max(2, frames))
    return cam


def render_scene(out_mp4, still_png=""):
    scene = bpy.context.scene
    os.makedirs(os.path.dirname(os.path.abspath(out_mp4)), exist_ok=True)

    # Render optional full-res raytraced still frame for thumbnail at midpoint
    if still_png:
        os.makedirs(os.path.dirname(os.path.abspath(still_png)), exist_ok=True)
        mid = max(1, (scene.frame_start + scene.frame_end) // 2)
        scene.frame_set(mid)
        prev_x, prev_y = scene.render.resolution_x, scene.render.resolution_y
        scene.render.resolution_x, scene.render.resolution_y = 1080, 1920
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = os.path.abspath(still_png)
        bpy.ops.render.render(write_still=True)
        scene.render.resolution_x, scene.render.resolution_y = prev_x, prev_y
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = False

    # Render H.264 MP4 animation (720x1280 for fast M1 Metal EEVEE; Remotion upscales cleanly to 1080x1920)
    scene.render.resolution_x, scene.render.resolution_y = 720, 1280
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.ffmpeg.audio_codec = "NONE"
    scene.render.filepath = os.path.abspath(out_mp4)
    bpy.ops.render.render(animation=True)
