"""Reusable headless Blender 5.x PBR studio helpers for story-driven 9:16 shorts and 16:9 videos.

The frame size comes from --width/--height (default 1080x1920, 9:16).

Provides AgX Filmic color management, story-matched lighting moods, Principled BSDF
PBR materials (subsurface skin, marble, metal, glass/water, translucent steam/smoke,
emissive fire), architectural & prop builders (columns, arches, vessels, coins, trees),
expressive costumed 3D characters with hand-held prop sockets, and smooth DOF cameras.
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
    p.add_argument("--resolution", default="720p", choices=["720p", "1080p"])
    p.add_argument("--width", type=int, default=1080, help="full frame width (1080 for 9:16, 1920 for 16:9)")
    p.add_argument("--height", type=int, default=1920, help="full frame height (1920 for 9:16, 1080 for 16:9)")
    p.add_argument("--audit-only", action="store_true", help="run studio.audit() and exit without rendering")
    p.add_argument("--review-dir", default="", help="render 3 small review stills (first/mid/last) here instead of the video")
    p.add_argument("--stickers", default="", help="directory containing compiled 2.5D sticker PNGs")
    global _ARGS
    _ARGS = p.parse_args(argv)
    return _ARGS


_ARGS = None


def frame_size():
    """Full frame (width, height) from --width/--height; 1080x1920 (9:16) when not given."""
    w = getattr(_ARGS, "width", None) if _ARGS is not None else None
    h = getattr(_ARGS, "height", None) if _ARGS is not None else None
    return (int(w or 1080), int(h or 1920))


def _scaled(size, short_side):
    """(width, height) scaled so the short side is short_side (720p draft: 720x1280 or 1280x720)."""
    w, h = size
    k = short_side / min(w, h)
    return (int(round(w * k)), int(round(h * k)))


def _enable_cycles_gpu(scene) -> str:
    """Auto-enables the fastest available Cycles GPU backend (METAL/OPTIX/CUDA/HIP/ONEAPI) with safe CPU fallback."""
    try:
        addon = bpy.context.preferences.addons.get("cycles")
        if addon is None:
            scene.cycles.device = "CPU"
            return "CPU"
        prefs = addon.preferences
        for backend in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
            try:
                prefs.compute_device_type = backend
                if hasattr(prefs, "refresh_devices"):
                    prefs.refresh_devices()
                elif hasattr(prefs, "get_devices"):
                    prefs.get_devices()
                devs = prefs.get_devices_for_type(backend) if hasattr(prefs, "get_devices_for_type") else list(prefs.devices)
                gpu_devs = [d for d in devs if getattr(d, "type", "CPU") != "CPU"]
                if gpu_devs:
                    for d in prefs.devices:
                        d.use = getattr(d, "type", "CPU") == backend
                    scene.cycles.device = "GPU"
                    return backend
            except Exception:
                continue
    except Exception:
        pass
    scene.cycles.device = "CPU"
    return "CPU"


def reset_scene(frames=90, fps=30, width=None, height=None, engine="eevee", samples=24, motion_blur=True, raytracing=None):
    if width is None or height is None:
        fw, fh = frame_size()
        width = fw if width is None else width
        height = fh if height is None else height
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = max(1, frames)
    scene.render.fps = fps
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100

    # Auto-optimize stylized 2.5D Paper-Diorama renders: disable screen-space raytracing & motion blur
    # (2D-on-2s stickers & painterly matte sets look crisper and render ~2-3x faster on EEVEE!)
    is_25d = bool(_ARGS and getattr(_ARGS, "stickers", ""))
    use_rt = (not is_25d and samples > 16) if raytracing is None else bool(raytracing)
    use_mb = False if is_25d else bool(motion_blur)

    avail = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
    cycles_ok = False
    if engine == "cycles":
        try:
            scene.render.engine = "CYCLES"
            scene.cycles.samples = samples
            scene.cycles.use_denoising = True
            _enable_cycles_gpu(scene)
            cycles_ok = True
        except Exception:
            cycles_ok = False
    if cycles_ok:
        pass
    elif "BLENDER_EEVEE" in avail:
        scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = samples
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = use_rt
            if use_rt:
                rto = getattr(scene.eevee, "ray_tracing_options", None)
                if rto is not None and hasattr(rto, "resolution_scale"):
                    try:
                        rto.resolution_scale = "4"
                    except Exception:
                        pass
    elif "BLENDER_EEVEE_NEXT" in avail:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.eevee.taa_render_samples = samples

    if use_mb and hasattr(scene.render, "use_motion_blur"):
        scene.render.use_motion_blur = True
        if hasattr(scene.render, "motion_blur_shutter"):
            scene.render.motion_blur_shutter = 0.25

    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.0
    return scene


def setup_world(mood="studio"):
    """Story-matched physical sky with clouds + crisp SUN shadows, or studio/dramatic 3-point lighting."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")

    def sun_light(name, elev_deg, azim_deg, energy, color, angle_deg=1.4):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        if hasattr(ld, "angle"):
            ld.angle = math.radians(angle_deg)
        obj = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(obj)
        obj.rotation_euler = (math.radians(90 - elev_deg), 0.0, math.radians(azim_deg))
        return obj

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

    if mood in ("daylight", "golden", "test-grid"):
        # Physical blue sky + procedural 3D cumulus clouds so steel, glass & glossy floors catch real reflections
        sky = nt.nodes.new("ShaderNodeTexSky")
        sky_types = {e.identifier for e in sky.bl_rna.properties["sky_type"].enum_items}
        if "MULTIPLE_SCATTERING" in sky_types:
            sky.sky_type = "MULTIPLE_SCATTERING"
        elif "HOSEK_WILKIE" in sky_types:
            sky.sky_type = "HOSEK_WILKIE"
        elev = 16.0 if mood == "golden" else 48.0
        if hasattr(sky, "sun_elevation"):
            sky.sun_elevation = math.radians(elev)
        if hasattr(sky, "sun_rotation"):
            sky.sun_rotation = math.radians(38.0)
        if hasattr(sky, "air_density"):
            sky.air_density = 1.4 if mood == "golden" else 1.0
        if hasattr(sky, "sun_intensity"):
            sky.sun_intensity = 0.22 if mood == "golden" else 0.15

        # Procedural cumulus clouds blended onto upper sky hemisphere
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (1.6, 1.6, 5.5)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 3.2
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.58
        cloud_ramp = nt.nodes.new("ShaderNodeValToRGB")
        cloud_ramp.color_ramp.elements[0].position = 0.52
        cloud_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        cloud_ramp.color_ramp.elements[1].position = 0.78
        cloud_ramp.color_ramp.elements[1].color = (0.88, 0.88, 0.88, 1.0)

        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        horiz = nt.nodes.new("ShaderNodeValToRGB")
        horiz.color_ramp.elements[0].position = 0.04
        horiz.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        horiz.color_ramp.elements[1].position = 0.25
        horiz.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

        mask = nt.nodes.new("ShaderNodeMath")
        mask.operation = "MULTIPLY"

        # Scale physical sky radiance down to sRGB-friendly studio range before mixing clouds
        sky_gain = nt.nodes.new("ShaderNodeVectorMath")
        sky_gain.operation = "SCALE"
        sky_gain.inputs["Scale"].default_value = 0.08 if mood == "golden" else 0.06

        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        cloud_tint = (1.0, 0.82, 0.62, 1.0) if mood == "golden" else (0.96, 0.98, 1.0, 1.0)
        mix.inputs[7].default_value = cloud_tint

        nt.links.new(tex_coord.outputs["Generated"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], cloud_ramp.inputs["Fac"])
        nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
        nt.links.new(sep.outputs["Z"], horiz.inputs["Fac"])
        nt.links.new(cloud_ramp.outputs["Color"], mask.inputs[0])
        nt.links.new(horiz.outputs["Color"], mask.inputs[1])
        nt.links.new(mask.outputs["Value"], mix.inputs[0])
        nt.links.new(sky.outputs["Color"], sky_gain.inputs[0])
        nt.links.new(sky_gain.outputs["Vector"], mix.inputs[6])
        nt.links.new(mix.outputs[2], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.85 if mood == "golden" else 0.95
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

        if mood == "golden":
            sun_light("KeySun", 24, 38, 2.6, (1.0, 0.84, 0.62), angle_deg=2.2)
            area_light("FillLight", (-6, -3, 4), (0, 0, 1.5), 140, 5.0, (0.72, 0.84, 1.0))
            area_light("RimLight", (-3, 7, 5), (0, 0, 1.8), 320, 3.0, (1.0, 0.78, 0.50))
        else:
            sun_light("KeySun", 48, 34, 2.4, (1.0, 0.98, 0.94), angle_deg=1.4)
            area_light("FillLight", (-6, -4, 4.5), (0, 0, 1.4), 120, 5.5, (0.74, 0.88, 1.0))
            area_light("RimLight", (-2, 7, 5.5), (0, 0, 1.8), 240, 3.5, (0.98, 0.99, 1.0))
        return

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    palettes = {
        "studio": ((0.18, 0.34, 0.54, 1.0), (0.48, 0.74, 0.94, 1.0), 0.9),
        "dramatic": ((0.03, 0.05, 0.10, 1.0), (0.14, 0.20, 0.32, 1.0), 0.7),
        "night": ((0.01, 0.02, 0.05, 1.0), (0.06, 0.10, 0.22, 1.0), 0.55),
        "interior-warm": ((0.14, 0.08, 0.04, 1.0), (0.36, 0.22, 0.12, 1.0), 0.65),
        "space": ((0.003, 0.005, 0.012, 1.0), (0.015, 0.025, 0.06, 1.0), 0.4),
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

    if mood in ("dramatic", "night", "space"):
        area_light("KeyLight", (5, -4, 6), (0, 0, 1.5), 950, 2.4, (0.95, 0.90, 1.0))
        area_light("FillLight", (-6, -2, 3), (0, 0, 1.2), 140, 4.5, (0.42, 0.60, 1.0))
        area_light("RimLight", (0, 7, 5), (0, 0, 1.8), 850, 2.2, (1.0, 0.72, 0.45))
    elif mood == "interior-warm":
        area_light("KeyLight", (4, -4, 5), (0, 0, 1.4), 780, 3.2, (1.0, 0.78, 0.52))
        area_light("FillLight", (-5, -3, 3.5), (0, 0, 1.4), 220, 4.5, (0.76, 0.82, 0.96))
        area_light("RimLight", (-2, 6, 4.5), (0, 0, 1.6), 420, 2.8, (1.0, 0.68, 0.38))
    else:
        area_light("KeyLight", (5.5, -5.5, 7.0), (0, 0, 1.5), 950, 4.5, (1.0, 0.97, 0.92))
        area_light("FillLight", (-6.0, -3.5, 4.5), (0, 0, 1.5), 340, 5.5, (0.82, 0.90, 1.0))
        area_light("RimLight", (-2.0, 6.5, 5.5), (0, 0, 1.8), 520, 3.5, (1.0, 0.98, 0.95))


def hex_to_rgba(h, alpha=1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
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
    alpha=1.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(color) if isinstance(color, str) else color
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Alpha" in bsdf.inputs and alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        # Smooth blended transparency (the default dithered mode renders as grainy speckles in EEVEE)
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
        if hasattr(mat, "use_transparency_overlap"):
            mat.use_transparency_overlap = False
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


def make_steam_material(name="SteamMat", color="#F5F3EE", alpha=0.22):
    """Soft feathered translucent steam/smoke material (edge-faded via Layer Weight so it never looks like solid ovals)."""
    mat = make_pbr_material(name, color=color, roughness=0.95, alpha=alpha)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf and "Alpha" in bsdf.inputs:
        lw = nt.nodes.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.45
        inv = nt.nodes.new("ShaderNodeMath")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        pow_n = nt.nodes.new("ShaderNodeMath")
        pow_n.operation = "POWER"
        pow_n.inputs[1].default_value = 2.2
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = alpha
        nt.links.new(lw.outputs["Facing"], inv.inputs[1])
        nt.links.new(inv.outputs["Value"], pow_n.inputs[0])
        nt.links.new(pow_n.outputs["Value"], mul.inputs[0])
        nt.links.new(mul.outputs["Value"], bsdf.inputs["Alpha"])
    return mat


def make_water_material(name="WaterMat", color="#2B8FA8", roughness=0.08, alpha=0.78):
    """Glossy rippled water/liquid material."""
    return make_pbr_material(name, color=color, roughness=roughness, transmission=0.65, ior=1.333, noise_bump=0.06, noise_scale=24, alpha=alpha)


def make_fire_material(name="FireMat", color="#FF7A1A", strength=4.5):
    """Warm glowing ember/flame material."""
    return make_pbr_material(name, color=color, roughness=0.4, emission=strength)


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


def add_cone(name, loc, radius1, radius2, depth, mat, vertices=28, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_torus(name, loc, major_radius, minor_radius, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major_radius, minor_radius=minor_radius, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_ground(color="#A6825B", roughness=0.78, noise_bump=0.14, size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.active_object
    g.name = "Ground"
    g["kind"] = "ground"
    mat = make_pbr_material("GroundMat", color=color, roughness=roughness, noise_bump=noise_bump, noise_scale=8.0)
    g.data.materials.append(mat)
    return g


def add_test_grid_floor(
    name="Ground",
    color="#15A4E6",
    line_color="#B9EDFF",
    center_color="#FFFFFF",
    size=120,
    roughness=0.18,
    cell=1.0,
):
    """Glossy reflective cyan measurement-grid floor with bold white centerline (Zack D. experiment style)."""
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.active_object
    g.name = name
    g["kind"] = "ground"

    mat = bpy.data.materials.new(name=f"{name}_GridMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.08
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.45
        bsdf.inputs["Coat Roughness"].default_value = 0.12

    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Color1"].default_value = hex_to_rgba(color)
    brick.inputs["Color2"].default_value = hex_to_rgba(color)
    brick.inputs["Mortar"].default_value = hex_to_rgba(line_color)
    brick.inputs["Scale"].default_value = 1.0 / max(0.1, cell)
    brick.inputs["Mortar Size"].default_value = 0.035
    brick.inputs["Mortar Smooth"].default_value = 0.08
    brick.inputs["Brick Width"].default_value = 1.0
    brick.inputs["Row Height"].default_value = 1.0

    # Bold white centerline stripe along X = 0 (running forward along Y)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    abs_x = nt.nodes.new("ShaderNodeMath")
    abs_x.operation = "ABSOLUTE"
    lt = nt.nodes.new("ShaderNodeMath")
    lt.operation = "LESS_THAN"
    lt.inputs[1].default_value = 0.09
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs[7].default_value = hex_to_rgba(center_color)

    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], abs_x.inputs[0])
    nt.links.new(abs_x.outputs["Value"], lt.inputs[0])
    nt.links.new(lt.outputs["Value"], mix.inputs[0])
    nt.links.new(brick.outputs["Color"], mix.inputs[6])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    g.data.materials.append(mat)
    return g


def add_rope(name, start, end, sag=0.0, radius=0.024, color="#E03A2B"):
    """Tensioned 3D beveled rope/strap/cable connecting two world points (tagged fx so audit allows mid-air span)."""
    curve = bpy.data.curves.new(f"{name}_Curve", type="CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new("POLY")
    steps = 12
    spline.points.add(steps)
    p0, p1 = Vector(start), Vector(end)
    for i in range(steps + 1):
        t = i / steps
        pt = p0.lerp(p1, t)
        pt.z -= 4.0 * sag * t * (1.0 - t)
        spline.points[i].co = (pt.x, pt.y, pt.z, 1.0)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj["kind"] = "fx"
    mat = make_pbr_material(f"{name}_Mat", color=color, roughness=0.62, noise_bump=0.08, noise_scale=30)
    obj.data.materials.append(mat)
    return obj


def enable_rigid_body(obj, body_type="ACTIVE", mass=1.0, friction=0.5, bounciness=0.2):
    """Enable Blender Rigid Body physics on an object (call bake_physics() after adding all rigid bodies)."""
    scene = bpy.context.scene
    if scene.rigidbody_world is None:
        bpy.ops.rigidbody.world_add()
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.rigidbody.object_add(type=body_type)
    if obj.rigid_body:
        obj.rigid_body.mass = mass
        obj.rigid_body.friction = friction
        obj.rigid_body.restitution = bounciness
    obj.select_set(False)
    return obj


def bake_physics(frames=90):
    """Deterministically bake all rigid body physics across 1..frames."""
    scene = bpy.context.scene
    if scene.rigidbody_world and scene.rigidbody_world.point_cache:
        scene.rigidbody_world.point_cache.frame_start = 1
        scene.rigidbody_world.point_cache.frame_end = max(2, frames)
        try:
            bpy.ops.ptcache.bake_all(bake=True)
        except Exception:
            pass


def add_column(name, loc, height=3.4, radius=0.22, mat=None):
    """Classical architectural column with plinth, torus base, shaft, and Doric/Tuscan capital."""
    m = mat or make_pbr_material(f"{name}_Marble", "#EAE3D5", roughness=0.24, noise_bump=0.04)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root["kind"] = "set"
    for o in (
        add_box(f"{name}_Plinth", (0, 0, 0.10), (radius * 1.45, radius * 1.45, 0.10), m, bevel=0.02),
        add_torus(f"{name}_BaseRing", (0, 0, 0.22), radius * 1.12, radius * 0.22, m),
        add_cone(f"{name}_Shaft", (0, 0, 0.22 + (height - 0.48) / 2), radius, radius * 0.88, height - 0.48, m, 28),
        add_torus(f"{name}_NeckRing", (0, 0, height - 0.24), radius * 0.98, radius * 0.18, m),
        add_box(f"{name}_Cap", (0, 0, height - 0.10), (radius * 1.5, radius * 1.5, 0.10), m, bevel=0.02),
    ):
        o.parent = root
    return root


def add_coin(name, loc, radius=0.09, thickness=0.018, color="#E8BC4A", rot=(math.pi / 2, 0, 0)):
    """Realistic flat metallic coin with raised rim (never a sphere)."""
    m = make_pbr_material(f"{name}_Gold", color=color, roughness=0.18, metallic=0.94)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = rot
    root["kind"] = "prop"
    disc = add_cylinder(f"{name}_Disc", (0, 0, 0), radius, thickness, m, 32)
    rim = add_torus(f"{name}_Rim", (0, 0, 0), radius * 0.96, thickness * 0.55, m)
    disc.parent = root
    rim.parent = root
    return root


def add_vessel(name, loc, scale=1.0, color="#B85D3B", kind="amphora"):
    """Curved terracotta/ceramic vessel (amphora, bowl, or goblet)."""
    m = make_pbr_material(f"{name}_Clay", color=color, roughness=0.58, noise_bump=0.10, noise_scale=18)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.scale = (scale, scale, scale)
    root["kind"] = "prop"
    root["vessel"] = True
    if kind == "bowl":
        body = add_sphere(f"{name}_Body", (0, 0, 0.18), 0.24, m, scale=(1.0, 1.0, 0.55))
        rim = add_torus(f"{name}_Rim", (0, 0, 0.26), 0.22, 0.025, m)
        body.parent = root
        rim.parent = root
    else:
        foot = add_cone(f"{name}_Foot", (0, 0, 0.16), 0.06, 0.16, 0.32, m, 24)
        belly = add_sphere(f"{name}_Belly", (0, 0, 0.42), 0.20, m, scale=(1.0, 1.0, 1.25))
        neck = add_cylinder(f"{name}_Neck", (0, 0, 0.68), 0.075, 0.22, m, 24)
        lip = add_torus(f"{name}_Lip", (0, 0, 0.79), 0.09, 0.022, m)
        for o in (foot, belly, neck, lip):
            o.parent = root
    return root


def add_steam_plume(name, loc, frames=90, count=4, height=0.9, scale=0.12):
    """Soft translucent rising steam wisps (replaces opaque floating balls)."""
    mat = make_steam_material(f"{name}_Mat", alpha=0.12)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root["kind"] = "fx"
    for i in range(count):
        s = add_sphere(f"{name}_Wisp_{i}", (0, 0, 0), scale * (0.8 + i * 0.22), mat, scale=(0.8, 0.8, 1.4))
        s.parent = root
        if hasattr(s, "visible_shadow"):
            s.visible_shadow = False
        phase = i / max(1, count)
        for f in (1, max(2, frames // 2), max(3, frames)):
            t = ((f - 1) / max(1, frames - 1) + phase) % 1.0
            s.location = (math.sin(t * math.pi * 2 + i) * 0.06, 0, t * height)
            sc = 0.6 + t * 0.9
            s.scale = (sc * 1.2, sc, sc * 0.75)
            s.keyframe_insert("location", frame=f)
            s.keyframe_insert("scale", frame=f)
    return root


def add_tree(name, loc, height=2.6, kind="cypress"):
    """Story-ready PBR tree (Mediterranean cypress or leafy oak)."""
    m_bark = make_pbr_material(f"{name}_Bark", "#4B3624", roughness=0.85, noise_bump=0.20)
    m_leaf = make_pbr_material(f"{name}_Leaf", "#2E5A2C", roughness=0.72, noise_bump=0.16)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root["kind"] = "set"
    trunk = add_cylinder(f"{name}_Trunk", (0, 0, height * 0.22), 0.11, height * 0.44, m_bark, 16)
    trunk.parent = root
    if kind == "cypress":
        fol = add_cone(f"{name}_Crown", (0, 0, height * 0.62), 0.42, 0.06, height * 0.76, m_leaf, 20)
        fol.parent = root
    else:
        for ox, oy, oz, r in ((0, 0, height * 0.68, 0.58), (-0.34, 0.12, height * 0.56, 0.40), (0.34, -0.10, height * 0.58, 0.42)):
            c = add_sphere(f"{name}_Canopy_{oz:.2f}", (ox, oy, oz), r, m_leaf)
            c.parent = root
    return root


def add_human_figure(
    name="Person",
    loc=(0, 0, 0),
    rot_z=0.0,
    skin="#E2B18C",
    outfit="#8B2635",
    pants="#3B342E",
    hair="#2C221E",
    pose="standing",
    expression="neutral",
    costume="tunic",
    accent="#D9A441",
    frames=90,
    stand_on=None,
):
    """Expressive, costumed 3D human figure with subsurface skin and hand socket (`root['hand_r']`).

    Expressions: neutral | happy | surprised | worried | disgusted | determined | angry
    Costumes: tunic | toga | suit | labcoat | armor | casual
    Poses: standing | pointing | holding | surprised | thinking | stomping | carrying | serving | waving
    stand_on: a surface object (or a z height) the feet are placed on, e.g. the floor of an add_tub().
    """
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    root["kind"] = "character"

    m_skin = make_pbr_material(f"{name}_Skin", color=skin, roughness=0.46, subsurface=0.38)
    m_outfit = make_pbr_material(f"{name}_Outfit", color=outfit, roughness=0.76, noise_bump=0.06, noise_scale=28)
    m_accent = make_pbr_material(f"{name}_Accent", color=accent, roughness=0.35, metallic=0.5 if costume in ("toga", "armor") else 0.0)
    m_pants = make_pbr_material(f"{name}_Pants", color=pants, roughness=0.80)
    m_hair = make_pbr_material(f"{name}_Hair", color=hair, roughness=0.60)
    m_eye = make_pbr_material(f"{name}_Eye", color="#141418", roughness=0.10)
    m_sclera = make_pbr_material(f"{name}_Sclera", color="#F6F6F2", roughness=0.18)

    def part(obj, parent=root):
        obj.parent = parent
        return obj

    # Legs + Pelvis
    part(add_sphere(f"{name}_Pelvis", (0, 0, 0.84), 0.20, m_pants, scale=(1.05, 0.72, 0.78)))
    for sx, tag in ((-0.10, "L"), (0.10, "R")):
        part(add_cylinder(f"{name}_Leg_{tag}", (sx, 0, 0.45), 0.078, 0.78, m_pants, 24))
        part(add_box(f"{name}_Shoe_{tag}", (sx, -0.045, 0.055), (0.085, 0.135, 0.055), m_hair, bevel=0.025))

    # Torso + Costume details
    part(add_box(f"{name}_Torso", (0, 0, 1.15), (0.22, 0.14, 0.31), m_outfit, bevel=0.075))
    part(add_sphere(f"{name}_ShoulderL", (-0.22, 0, 1.36), 0.082, m_outfit))
    part(add_sphere(f"{name}_ShoulderR", (0.22, 0, 1.36), 0.082, m_outfit))
    if costume == "toga":
        # Draped imperial sash + laurel/gold trim
        part(add_box(f"{name}_Sash", (0.02, -0.13, 1.15), (0.085, 0.03, 0.34), m_accent, bevel=0.015, rot=(0, 0.55, 0)))
        part(add_cylinder(f"{name}_TunicSkirt", (0, 0, 0.76), 0.23, 0.32, m_outfit, 24))
    elif costume == "suit":
        part(add_box(f"{name}_Tie", (0, -0.145, 1.16), (0.032, 0.015, 0.20), m_accent, bevel=0.008))
    elif costume == "labcoat":
        part(add_box(f"{name}_CoatHem", (0, 0.01, 0.78), (0.23, 0.15, 0.24), m_outfit, bevel=0.04))
    elif costume == "armor":
        part(add_box(f"{name}_Chestplate", (0, -0.02, 1.20), (0.23, 0.155, 0.22), m_accent, bevel=0.04))

    # Neck & Head with expressive face
    part(add_cylinder(f"{name}_Neck", (0, 0, 1.49), 0.065, 0.15, m_skin, 20))
    head = part(add_sphere(f"{name}_Head", (0, 0, 1.67), 0.172, m_skin, scale=(0.88, 0.94, 1.08)))
    part(add_sphere(f"{name}_Nose", (0, -0.162, -0.01), 0.024, m_skin, scale=(0.8, 1.25, 1.1)), head)
    for sx, tag in ((-0.148, "L"), (0.148, "R")):
        part(add_sphere(f"{name}_Ear_{tag}", (sx, 0.0, 0.0), 0.030, m_skin, scale=(0.55, 0.85, 1.2)), head)

    brow_tilt = {
        "worried": 0.26, "disgusted": -0.22, "angry": -0.32, "determined": -0.18, "surprised": 0.12,
    }.get(expression, 0.0)
    brow_z = 0.072 if expression == "surprised" else 0.062
    for sx, tag in ((-0.054, "L"), (0.054, "R")):
        eye_s = 1.18 if expression == "surprised" else 1.0
        part(add_sphere(f"{name}_EyeW_{tag}", (sx, -0.138, 0.025), 0.024 * eye_s, m_sclera), head)
        part(add_sphere(f"{name}_EyeP_{tag}", (sx, -0.157, 0.025), 0.013 * eye_s, m_eye), head)
        tilt = brow_tilt if sx < 0 else -brow_tilt
        part(add_box(f"{name}_Brow_{tag}", (sx, -0.150, brow_z), (0.030, 0.011, 0.008), m_hair, bevel=0.003, rot=(0, tilt, 0)), head)

    # Expressive mouth
    if expression == "surprised":
        part(add_sphere(f"{name}_Mouth", (0, -0.153, -0.065), 0.024, m_eye, scale=(0.85, 0.5, 1.2)), head)
    elif expression == "happy":
        part(add_torus(f"{name}_Mouth", (0, -0.152, -0.052), 0.034, 0.008, m_eye, rot=(math.pi / 2, 0, 0)), head)
    elif expression in ("worried", "disgusted"):
        part(add_box(f"{name}_Mouth", (0, -0.154, -0.068), (0.038, 0.011, 0.008), m_eye, bevel=0.004, rot=(0, 0.12, 0)), head)
    else:
        part(add_box(f"{name}_Mouth", (0, -0.154, -0.066), (0.036, 0.010, 0.008), m_eye, bevel=0.004), head)

    part(add_sphere(f"{name}_Hair", (0, 0.018, 0.055), 0.180, m_hair, scale=(0.91, 0.97, 0.86)), head)
    if costume == "toga":
        part(add_torus(f"{name}_Wreath", (0, 0.0, 0.085), 0.165, 0.016, m_accent), head)

    # Articulated Arms pivoted at shoulders with hand sockets
    def make_arm(side_x, tag, rot_x, rot_y):
        pivot = bpy.data.objects.new(f"{name}_ArmPivot_{tag}", None)
        bpy.context.collection.objects.link(pivot)
        pivot.parent = root
        pivot.location = (side_x, 0, 1.36)
        pivot.rotation_euler = (rot_x, rot_y, 0)
        part(add_cylinder(f"{name}_Arm_{tag}", (0, 0, -0.24), 0.058, 0.48, m_outfit, 20), pivot)
        hand = part(add_sphere(f"{name}_Hand_{tag}", (0, 0, -0.50), 0.054, m_skin), pivot)
        return pivot, hand

    l_rx, l_ry = (
        (-0.55, 0.25) if pose == "surprised"
        else (0.0, 1.15) if pose == "stomping"
        else (-1.3, 0.12) if pose == "serving"
        else (0.05, 0.12)
    )
    r_rx, r_ry = (
        (0.0, -1.15) if pose == "stomping"
        else (-1.3, -0.12) if pose == "serving"
        else (0.0, -2.7) if pose in ("carrying", "waving")
        else (-1.15, -0.18) if pose in ("pointing", "holding")
        else (-0.55, -0.25) if pose == "surprised"
        else (-0.75, 0.35) if pose == "thinking"
        else (0.05, -0.12)
    )
    arm_l, _ = make_arm(-0.25, "L", l_rx, l_ry)
    arm_r, hand_r = make_arm(0.25, "R", r_rx, r_ry)

    # Subtle life animation: breathing + head turn + arm gesture
    for f, dz, rz in ((1, 0.0, 0.0), (max(2, frames // 2), 0.012, 0.08), (max(3, frames), 0.0, -0.04)):
        head.location.z = 1.67 + dz
        head.rotation_euler.z = rz
        head.keyframe_insert("location", frame=f)
        head.keyframe_insert("rotation_euler", frame=f)
        arm_l.rotation_euler.x = l_rx + dz * 4.0
        arm_l.keyframe_insert("rotation_euler", frame=f)
        arm_r.rotation_euler.x = r_rx - dz * 5.0
        arm_r.keyframe_insert("rotation_euler", frame=f)

    if pose == "waving":
        # Friendly wave for the outro: the raised hand swings side to side about twice a second
        arm_r.animation_data_clear()
        for k, f in enumerate(range(1, max(2, frames) + 1, 8)):
            arm_r.rotation_euler = (0.0, -2.45 if k % 2 else -2.9, 0)
            arm_r.keyframe_insert("rotation_euler", frame=f)
    elif pose == "pulling":
        # Leaning forward straining against a harness/rope
        root.rotation_euler.x = -0.32
        arm_l.rotation_euler = (-1.15, 0.18, 0)
        arm_r.rotation_euler = (-1.15, -0.18, 0)
        for k, f in enumerate(range(1, max(2, frames) + 1, 12)):
            root.rotation_euler.x = -0.28 if k % 2 else -0.38
            root.keyframe_insert("rotation_euler", frame=f)
    elif pose == "crawling":
        # Low straining crawl pose
        root.rotation_euler.x = -1.15
        arm_l.rotation_euler = (-0.9, 0.12, 0)
        arm_r.rotation_euler = (-1.4, -0.12, 0)
        for k, f in enumerate(range(1, max(2, frames) + 1, 10)):
            arm_l.rotation_euler.x = -0.8 if k % 2 else -1.45
            arm_r.rotation_euler.x = -1.45 if k % 2 else -0.8
            arm_l.keyframe_insert("rotation_euler", frame=f)
            arm_r.keyframe_insert("rotation_euler", frame=f)
    elif pose == "running":
        root.rotation_euler.x = -0.22
        for k, f in enumerate(range(1, max(2, frames) + 1, 8)):
            arm_l.rotation_euler.x = 0.75 if k % 2 else -0.75
            arm_r.rotation_euler.x = -0.75 if k % 2 else 0.75
            arm_l.keyframe_insert("rotation_euler", frame=f)
            arm_r.keyframe_insert("rotation_euler", frame=f)
    elif pose == "falling":
        root.rotation_euler.x = 0.65
        arm_l.rotation_euler = (-2.2, 0.5, 0)
        arm_r.rotation_euler = (-2.2, -0.5, 0)

    # Store hand_r reference name for scripts that want to parent a held prop directly to the hand
    root["hand_r_name"] = hand_r.name
    root["head_name"] = head.name
    root["arm_r_name"] = arm_r.name
    if stand_on is not None:
        place_on(root, stand_on)
    return root


def attach_to_hand(person_root, prop_obj, offset=(0.0, -0.06, -0.02)):
    """Old name for hold(person, prop, at="hand")."""
    hold(person_root, prop_obj, at="hand", offset=offset)


def add_camera(
    loc_start,
    loc_end,
    target_start,
    target_end,
    frames=90,
    lens=45,
    dof_dist=None,
    fstop=2.8,
    easing="ease-out",
    shake=0.0,
    focus_obj=None,
):
    cam_data = bpy.data.cameras.new("MainCam")
    cam_data.lens = lens
    scene = bpy.context.scene
    if scene.render.resolution_x > scene.render.resolution_y:
        # 16:9: keep the vertical field of view a 9:16 shot has at this lens (sensor fits the
        # height), so the subject framed for 9:16 isn't cropped and the frame widens to the sides.
        cam_data.sensor_fit = "VERTICAL"
        cam_data.sensor_height = cam_data.sensor_width
    cam_data.clip_start = 0.1
    cam_data.clip_end = 350.0
    if focus_obj is not None:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_object = focus_obj
        cam_data.dof.aperture_fstop = fstop
    elif dof_dist:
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

    p0, p1 = Vector(loc_start), Vector(loc_end)
    t0, t1 = Vector(target_start), Vector(target_end)
    n = max(2, frames)

    if easing in ("ease-out", "whip") or shake > 0:
        steps = min(n, 24)
        for i in range(steps + 1):
            u = i / steps
            f = 1 + round(u * (n - 1))
            if easing == "whip":
                k = 1.0 - (1.0 - u) ** 4
            elif easing == "ease-out":
                k = 1.0 - (1.0 - u) ** 3
            else:
                k = u
            pos = p0.lerp(p1, k)
            if shake > 0:
                decay = max(0.0, 1.0 - u * 2.2)
                pos.x += math.sin(f * 1.9) * shake * decay
                pos.z += math.cos(f * 2.3) * shake * 0.7 * decay
            cam.location = pos
            cam.keyframe_insert("location", frame=f)
            target.location = t0.lerp(t1, k)
            target.keyframe_insert("location", frame=f)
    else:
        cam.location = p0
        cam.keyframe_insert("location", frame=1)
        cam.location = p1
        cam.keyframe_insert("location", frame=n)
        target.location = t0
        target.keyframe_insert("location", frame=1)
        target.location = t1
        target.keyframe_insert("location", frame=n)
    return cam


def camera_preset(kind, target_obj, frames=90, fstop=2.4):
    """Cinematic camera framing presets (worms-eye, bust, wide-grid, overhead) aimed at target_obj."""
    lo, hi = _world_bbox(target_obj)
    if lo is None:
        center = Vector(target_obj.location) + Vector((0, 0, 1.0))
        h = 1.7
    else:
        center = (lo + hi) * 0.5
        h = max(0.4, hi.z - lo.z)
    if kind == "worms-eye":
        return add_camera(
            (center.x, center.y - h * 2.2, max(0.22, h * 0.2)),
            (center.x, center.y - h * 1.7, max(0.28, h * 0.26)),
            (center.x, center.y, center.z + h * 0.15),
            (center.x, center.y, center.z + h * 0.18),
            frames=frames, lens=28, fstop=fstop, easing="ease-out", focus_obj=target_obj,
        )
    if kind == "bust":
        top_z = (hi.z if hi is not None else center.z + 0.8) - h * 0.18
        return add_camera(
            (center.x + 0.25, center.y - h * 1.5, top_z - 0.05),
            (center.x - 0.15, center.y - h * 1.35, top_z),
            (center.x, center.y, top_z - 0.08),
            (center.x, center.y, top_z - 0.06),
            frames=frames, lens=55, fstop=fstop, easing="ease-out", focus_obj=target_obj,
        )
    if kind == "overhead":
        return add_camera(
            (center.x - 0.4, center.y - h * 1.6, center.z + h * 2.6),
            (center.x + 0.4, center.y - h * 1.3, center.z + h * 2.2),
            center, center, frames=frames, lens=35, fstop=4.0, easing="ease-out", focus_obj=target_obj,
        )
    return add_camera(
        (center.x - 0.5, center.y - h * 3.0, center.z + h * 0.6),
        (center.x + 0.3, center.y - h * 2.5, center.z + h * 0.5),
        center, center, frames=frames, lens=40, fstop=3.2, easing="ease-out", focus_obj=target_obj,
    )


MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")


def import_model(
    model_id,
    name=None,
    loc=(0, 0, 0),
    rot_z=0.0,
    height=None,
    stand_on=None,
    action=None,
    action_speed=1.0,
    kind=None,
    fallback=None,
):
    """Import a rigged/sculpted .glb/.gltf/.fbx asset strictly from assets/blender/models/ via catalog.json.

    Normalizes real-world height, snaps onto `stand_on`, plays named skeletal `action`, and tags for studio.audit().
    Falls back cleanly if the model is not installed locally yet.
    """
    import json

    obj_name = name or model_id
    catalog_path = os.path.join(MODELS_DIR, "catalog.json")
    entry = None
    if os.path.isfile(catalog_path):
        try:
            with open(catalog_path, "r", encoding="utf-8") as fh:
                data = json.load(fh)
            for m in data.get("models", []):
                if m.get("id") == model_id:
                    entry = m
                    break
        except Exception:
            entry = None

    rel_file = entry.get("file") if entry else None
    model_path = None
    if rel_file and not os.path.isabs(rel_file) and ".." not in rel_file.replace("\\", "/").split("/"):
        cand = os.path.abspath(os.path.join(MODELS_DIR, rel_file))
        if cand.startswith(os.path.abspath(MODELS_DIR) + os.sep) and os.path.isfile(cand):
            model_path = cand

    if model_path is None:
        print(f"AUDIT WARNING import_model: model '{model_id}' not installed under assets/blender/models/; using fallback", file=sys.stderr)
        if callable(fallback):
            return fallback()
        if (kind or (entry.get("kind") if entry else "prop")) == "character":
            return add_human_figure(name=obj_name, loc=loc, rot_z=rot_z, stand_on=stand_on)
        m = make_pbr_material(f"{obj_name}_Fallback", "#7C8A99", roughness=0.45, metallic=0.2)
        h = height or 1.0
        box = add_box(obj_name, (loc[0], loc[1], loc[2] + h / 2), (h * 0.4, h * 0.4, h / 2), m)
        box["kind"] = kind or "prop"
        if stand_on is not None:
            place_on(box, stand_on)
        return box

    before = set(bpy.data.objects)
    ext = os.path.splitext(model_path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=model_path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=model_path)
    else:
        raise ValueError(f"Unsupported model extension '{ext}' for {model_id}")

    imported = [o for o in bpy.data.objects if o not in before]
    top_imported = [o for o in imported if o.parent is None or o.parent not in imported]

    root = bpy.data.objects.new(obj_name, None)
    bpy.context.collection.objects.link(root)
    for o in top_imported:
        o.parent = root

    # Normalize real-world height in meters
    target_h = height if height is not None else (entry.get("defaultHeight") if entry else None)
    if target_h:
        lo, hi = _world_bbox(root)
        if lo is not None and hi is not None and (hi.z - lo.z) > 1e-4:
            s = float(target_h) / (hi.z - lo.z)
            root.scale = (s, s, s)
            bpy.context.view_layer.update()

    # Center bottom on origin before moving to loc
    lo, hi = _world_bbox(root)
    if lo is not None and hi is not None:
        cx, cy = (lo.x + hi.x) / 2.0, (lo.y + hi.y) / 2.0
        for o in top_imported:
            o.location.x -= cx / max(1e-5, root.scale.x)
            o.location.y -= cy / max(1e-5, root.scale.y)
            o.location.z -= lo.z / max(1e-5, root.scale.z)
        bpy.context.view_layer.update()

    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    resolved_kind = kind or (entry.get("kind") if entry else "prop")
    root["kind"] = resolved_kind
    root["imported"] = True

    # Play matching armature action if present
    armatures = [o for o in imported if o.type == "ARMATURE"]
    if armatures and bpy.data.actions:
        arm = armatures[0]
        chosen = None
        if action:
            low = action.lower()
            for a in bpy.data.actions:
                if low in a.name.lower():
                    chosen = a
                    break
        if chosen is None and arm.animation_data and arm.animation_data.action:
            chosen = arm.animation_data.action
        if chosen is not None:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = chosen
            if action_speed != 1.0 and hasattr(arm.animation_data, "nla_tracks"):
                track = arm.animation_data.nla_tracks.new()
                strip = track.strips.new(chosen.name, 1, chosen)
                strip.scale = 1.0 / max(0.1, action_speed)
                strip.repeat = 4.0

    if stand_on is not None:
        place_on(root, stand_on)
    return root


def _run_audit(out_mp4):
    """Audit before rendering: writes <out>.audit.json, prints problems, exits 1 on errors."""
    import json
    stem = os.path.splitext(os.path.basename(out_mp4))[0]
    report = audit(name=stem)
    path = os.path.splitext(os.path.abspath(out_mp4))[0] + ".audit.json"
    with open(path, "w") as fh:
        json.dump(report, fh, indent=1)
    for w in report["warnings"]:
        print(f"AUDIT WARNING {stem}: {w}", file=sys.stderr)
    for e in report["errors"]:
        print(f"AUDIT FAILED {stem}: {e}", file=sys.stderr)
    sys.stderr.flush()
    if report["errors"]:
        sys.exit(1)


def _render_review_stills(review_dir, stem):
    """3 small, fast stills (first / middle / last frame) for the visual review sheet."""
    scene = bpy.context.scene
    os.makedirs(review_dir, exist_ok=True)
    w, h = frame_size()
    scene.render.resolution_x, scene.render.resolution_y = w // 4, h // 4  # 270x480, or 480x270 for 16:9
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 4
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "IMAGE"
    scene.render.image_settings.file_format = "PNG"
    frames = [scene.frame_start, (scene.frame_start + scene.frame_end) // 2, scene.frame_end]
    for i, f in enumerate(frames):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(os.path.abspath(review_dir), f"{stem}_{i}.png")
        bpy.ops.render.render(write_still=True)


def render_scene(out_mp4, still_png=""):
    scene = bpy.context.scene
    os.makedirs(os.path.dirname(os.path.abspath(out_mp4)), exist_ok=True)
    _run_audit(out_mp4)
    if _ARGS is not None and _ARGS.audit_only:
        return
    if _ARGS is not None and _ARGS.review_dir:
        _render_review_stills(_ARGS.review_dir, os.path.splitext(os.path.basename(out_mp4))[0])
        return

    # Render optional full-res raytraced still frame for thumbnail at midpoint
    if still_png:
        os.makedirs(os.path.dirname(os.path.abspath(still_png)), exist_ok=True)
        mid = max(1, (scene.frame_start + scene.frame_end) // 2)
        scene.frame_set(mid)
        prev_x, prev_y = scene.render.resolution_x, scene.render.resolution_y
        prev_rt = getattr(scene.eevee, "use_raytracing", False)
        scene.render.resolution_x, scene.render.resolution_y = frame_size()
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = os.path.abspath(still_png)
        bpy.ops.render.render(write_still=True)
        scene.render.resolution_x, scene.render.resolution_y = prev_x, prev_y
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = prev_rt

    # Render H.264 MP4 animation (720p draft default for fast M1 Metal EEVEE: 720x1280, or 1280x720
    # for 16:9; full frame optional via --resolution 1080p)
    res_flag = _ARGS.resolution if _ARGS is not None and hasattr(_ARGS, "resolution") else "720p"
    full = frame_size()
    scene.render.resolution_x, scene.render.resolution_y = full if res_flag == "1080p" else _scaled(full, 720)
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


# ---------------------------------------------------------------------------
# Placement, holding, story-specific props
# ---------------------------------------------------------------------------

def tag(obj, kind, container=False):
    """Mark a top-level object for the audit: kind is character | prop | set | fx | ground.

    fx (steam, smoke, flames, sparks, birds) may float. container=True means characters and fills may sit inside it.
    Untagged top-level objects count as "set" (architecture, furniture, terrain)."""
    obj["kind"] = kind
    if container:
        obj["container"] = True
    return obj


def _descendants(obj):
    out = [obj]
    for c in obj.children:
        out.extend(_descendants(c))
    return out


def _world_bbox(obj):
    """(min Vector, max Vector) over every mesh in obj and its children, in world space (with modifiers)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    found = False
    for o in _descendants(obj):
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c)
            lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)))
            hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
            found = True
    return (lo, hi) if found else (None, None)


def _surface_top(surface):
    if isinstance(surface, (int, float)):
        return float(surface)
    if surface.get("floor_z") is not None:
        return float(surface["floor_z"])
    _, hi = _world_bbox(surface)
    return hi.z if hi is not None else 0.0


def place_on(obj, surface):
    """Move obj up or down so its lowest point rests on top of `surface` (an object, or a z height).

    For a container made with add_tub()/add_fountain(), the object stands on the inside floor."""
    lo, _ = _world_bbox(obj)
    if lo is None:
        return obj
    obj.location.z += _surface_top(surface) - lo.z
    bpy.context.view_layer.update()
    return obj


def _set_arm(person_root, rot_x, rot_y):
    arm = bpy.data.objects.get(person_root.get("arm_r_name", ""))
    if not arm:
        return
    arm.animation_data_clear()
    for f, d in ((1, 0.0), (60, 0.05), (120, 0.0)):
        arm.rotation_euler = (rot_x + d, rot_y, 0)
        arm.keyframe_insert("rotation_euler", frame=f)


def hold(person_root, prop_obj, at="hand", offset=None):
    """Put a prop where the story needs it, attached to the character so it never floats.

    at="hand":     in the right hand (arm keeps its pose)
    at="nose":     right hand raised in front of the face, prop held at the nose (e.g. sniffing a coin)
    at="mouth":    like nose, slightly lower (eating, drinking)
    at="shoulder": carried on the right shoulder (a jug, a sack), arm raised to steady it
    """
    hand = bpy.data.objects.get(person_root.get("hand_r_name", ""))
    prop_obj["held"] = True
    if at in ("nose", "mouth"):
        _set_arm(person_root, -2.5, -0.52 if at == "nose" else -0.45)
        if hand:
            prop_obj.parent = hand
            prop_obj.location = offset or (0.0, -0.04, -0.03)
        return prop_obj
    if at == "shoulder":
        _set_arm(person_root, 0.0, -2.7)
        prop_obj.parent = person_root
        prop_obj.location = offset or (0.30, 0.02, 1.44)
        return prop_obj
    if hand:
        prop_obj.parent = hand
        prop_obj.location = offset or (0.0, -0.06, -0.02)
    return prop_obj


def add_tub(name, loc, inner_w=0.9, inner_d=0.8, depth=0.45, wall=0.08, color="#BFB3A0", fill_mat=None):
    """Open-topped hollow stone/wood tub a character can stand inside (stand_on=tub puts feet on its inner floor)."""
    m = make_pbr_material(f"{name}_Stone", color=color, roughness=0.8, noise_bump=0.12)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    tag(root, "set", container=True)
    ow, od = inner_w / 2 + wall, inner_d / 2 + wall
    parts = [
        add_box(f"{name}_Floor", (0, 0, wall / 2), (ow, od, wall / 2), m, bevel=0.01),
        add_box(f"{name}_WallF", (0, -od + wall / 2, depth / 2), (ow, wall / 2, depth / 2), m, bevel=0.01),
        add_box(f"{name}_WallB", (0, od - wall / 2, depth / 2), (ow, wall / 2, depth / 2), m, bevel=0.01),
        add_box(f"{name}_WallL", (-ow + wall / 2, 0, depth / 2), (wall / 2, od, depth / 2), m, bevel=0.01),
        add_box(f"{name}_WallR", (ow - wall / 2, 0, depth / 2), (wall / 2, od, depth / 2), m, bevel=0.01),
    ]
    if fill_mat:
        fill = add_box(f"{name}_Fill", (0, 0, depth * 0.45), (inner_w / 2, inner_d / 2, 0.01), fill_mat, bevel=0)
        fill["liquid"] = True
        parts.append(fill)
    for o in parts:
        o.parent = root
    root["floor_z"] = loc[2] + wall
    return root


def add_dolium(name, loc, fill_mat, radius=0.19, color="#B85D3B"):
    """A terracotta jar sunk into a counter top (Roman thermopolium): only the rim, a dark mouth and the food show.

    loc is the centre of the jar mouth on the counter surface."""
    m = make_pbr_material(f"{name}_Clay", color=color, roughness=0.58, noise_bump=0.1)
    dark = make_pbr_material(f"{name}_Inside", color="#2A1A12", roughness=0.9)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    tag(root, "prop", container=True)
    for o in (
        add_torus(f"{name}_Rim", (0, 0, 0.012), radius, 0.03, m),
        add_cylinder(f"{name}_Mouth", (0, 0, -0.04), radius * 0.97, 0.08, dark, 32),
        add_cylinder(f"{name}_Food", (0, 0, -0.012), radius * 0.92, 0.012, fill_mat, 32),
    ):
        o.parent = root
    return root


def add_fountain(name, loc, basin_r=0.7, color="#D9D2C3"):
    """Roman street fountain: a round stone basin with water, a pillar and a spout pouring into it."""
    m = make_pbr_material(f"{name}_Stone", color=color, roughness=0.7, noise_bump=0.1)
    water = make_water_material(f"{name}_Water")
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    tag(root, "set", container=True)
    parts = [
        add_cylinder(f"{name}_BasinFloor", (0, 0, 0.05), basin_r, 0.1, m, 40),
        add_torus(f"{name}_BasinWall", (0, 0, 0.35), basin_r, 0.09, m),
        add_cylinder(f"{name}_BasinSide", (0, 0, 0.2), basin_r + 0.02, 0.3, m, 40),
        add_cylinder(f"{name}_Water", (0, 0, 0.3), basin_r - 0.05, 0.02, water, 40),
        add_box(f"{name}_Pillar", (0, basin_r - 0.1, 0.75), (0.18, 0.12, 0.75), m, bevel=0.02),
        add_cylinder(f"{name}_Spout", (0, basin_r - 0.3, 1.05), 0.035, 0.3, m, 16, rot=(math.pi / 2, 0, 0)),
        add_cylinder(f"{name}_Stream", (0, basin_r - 0.44, 0.68), 0.025, 0.72, water, 12),
    ]
    for o in parts:
        o.parent = root
        if o.name.endswith(("_Water", "_Stream")):
            o["liquid"] = True
    root["floor_z"] = loc[2] + 0.1
    return root


def story(beat, shows):
    """Declare what this scene shows for its line: `shows` names the objects that carry the beat.

    The audit checks they exist and stay in frame, and warns about extra props the line doesn't need."""
    bpy.context.scene["story"] = {"beat": beat, "shows": list(shows)}


# ---------------------------------------------------------------------------
# Audit: catches floating/sunk/clipping/off-frame mistakes before anything renders
# ---------------------------------------------------------------------------

GAP_TOL = 0.03          # m: feet or prop bottom farther than this from the surface below = floating / sunk
LEG_OVERLAP_MAX = 0.30  # share of the lower-leg box inside a solid object
FRAME_MARGIN = 0.02     # share of frame width a subject may poke out of the sides
TITLE_BAND = 0.78       # head centre above this height (0 bottom … 1 top) sits under the headline
CAPTION_BAND = 0.24     # head centre below this sits under the captions
MAX_EXTRA_PROPS = 4
MAX_EXTRA_VESSELS = 2


def _roots():
    skip = {"CAMERA", "LIGHT"}
    out = []
    for o in bpy.context.scene.objects:
        if o.parent is None and o.type not in skip and o.name != "CamTarget":
            if o.type == "MESH" or any(d.type == "MESH" for d in _descendants(o)):
                out.append(o)
    return out


def _kind(o):
    return o.get("kind") or ("ground" if o.name == "Ground" else "set")


class _Hidden:
    """Temporarily remove objects (the one being checked, plus liquids) from ray casts."""

    def __init__(self, names):
        self.objs = [o for o in bpy.context.scene.objects if o.name in names or o.get("liquid")]

    def __enter__(self):
        for o in self.objs:
            o.hide_viewport = True
        bpy.context.view_layer.update()

    def __exit__(self, *exc):
        for o in self.objs:
            o.hide_viewport = False
        bpy.context.view_layer.update()


def _ray_down(origin, exclude):
    """First surface straight below origin, ignoring `exclude` and liquids: (z, object name) or (None, None)."""
    scene = bpy.context.scene
    with _Hidden(exclude):
        dg = bpy.context.evaluated_depsgraph_get()
        hit, loc, _n, _i, obj, _m = scene.ray_cast(dg, Vector(origin), Vector((0, 0, -1)))
    return (loc.z, obj.name) if hit else (None, None)


def _root(o):
    while o.parent is not None:
        o = o.parent
    return o


def _embedded(point, exclude):
    """True if `point` sits inside the bounding box of another solid mesh (a jar sunk into a counter)."""
    p = Vector(point)
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.name in exclude or o.get("liquid"):
            continue
        if _kind(_root(o)) in ("fx", "ground"):
            continue
        lo, hi = _world_bbox_single(o)
        if lo is not None and all(lo[i] <= p[i] <= hi[i] for i in range(3)):
            return True
    return False


def _overlap_volume(a_lo, a_hi, b_lo, b_hi):
    d = [max(0.0, min(a_hi[i], b_hi[i]) - max(a_lo[i], b_lo[i])) for i in range(3)]
    return d[0] * d[1] * d[2]


def _held(o):
    p = o
    while p is not None:
        if p.get("held"):
            return True
        p = p.parent
    return False


def audit(name="scene"):
    """Check the scene and return {"errors": [...], "warnings": [...]}. render_scene() runs it automatically."""
    from bpy_extras.object_utils import world_to_camera_view

    scene = bpy.context.scene
    errors, warnings = [], []
    roots = _roots()
    by_name = {o.name: o for o in bpy.data.objects}

    st = scene.get("story")
    shows = list(st["shows"]) if st else []
    if not st:
        errors.append("missing studio.story(beat, shows=[...]) naming what the scene shows")
    for n in shows:
        if n not in by_name:
            errors.append(f"story shows unknown object '{n}'")

    frames = sorted({scene.frame_start, (scene.frame_start + scene.frame_end) // 2, scene.frame_end})
    scene.frame_set(frames[0])
    bpy.context.view_layer.update()

    solids = []  # (root name, lo, hi) per mesh of every non-container set/prop
    for r in roots:
        if _kind(r) in ("set", "prop") and not r.get("container"):
            for d in _descendants(r):
                if d.type == "MESH":
                    lo, hi = _world_bbox_single(d)
                    if lo is not None:
                        solids.append((r.name, d.name, lo, hi))

    for r in roots:
        k = _kind(r)
        own = {d.name for d in _descendants(r)}
        if k == "character":
            feet = [o for o in _descendants(r) if "_Shoe_" in o.name]
            gaps = []
            if feet:
                for f in feet:
                    lo, hi = _world_bbox_single(f)
                    if lo is None:
                        continue
                    cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
                    z, _hit = _ray_down((cx, cy, lo.z + 0.5), own)
                    if z is not None:
                        gaps.append(lo.z - z)
            else:
                lo, hi = _world_bbox(r)
                if lo is not None:
                    cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
                    z, _hit = _ray_down((cx, cy, lo.z + 0.5), own)
                    if z is not None:
                        gaps.append(lo.z - z)
            if gaps and min(gaps) > GAP_TOL:
                errors.append(f"{r.name} is floating {min(gaps) * 100:.0f} cm above the surface below")
            elif gaps and max(-g for g in gaps) > GAP_TOL:
                errors.append(f"{r.name} is sunk {max(-g for g in gaps) * 100:.0f} cm into the surface below")
            legs = [o for o in _descendants(r) if "_Leg_" in o.name]
            if legs:
                lo = Vector((min(_world_bbox_single(l)[0].x for l in legs), min(_world_bbox_single(l)[0].y for l in legs), min(_world_bbox_single(l)[0].z for l in legs)))
                hi = Vector((max(_world_bbox_single(l)[1].x for l in legs), max(_world_bbox_single(l)[1].y for l in legs), lo.z + 0.5))
                vol = max(1e-9, (hi.x - lo.x) * (hi.y - lo.y) * (hi.z - lo.z))
                for rname, _mname, slo, shi in solids:
                    if rname == r.name:
                        continue
                    if _overlap_volume(lo, hi, slo, shi) / vol > LEG_OVERLAP_MAX:
                        errors.append(f"{r.name}'s legs are inside solid object {rname} (use a hollow add_tub()/container, or move them)")
                        break
        elif k == "prop" and not _held(r):
            lo, hi = _world_bbox(r)
            if lo is not None:
                base = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + 0.01)
                z, _hit = _ray_down(base, own)
                if z is not None and lo.z - z > GAP_TOL and not _embedded(base, own):
                    errors.append(f"{r.name} is floating {(lo.z - z) * 100:.0f} cm in the air (place_on() a surface, or hold() it)")

    # framing, on the first, middle and last frame of the camera move
    cam = scene.camera
    subjects = [r for r in roots if _kind(r) == "character"] + [by_name[n] for n in shows if n in by_name]
    seen = set()
    if cam:
        for f in frames:
            scene.frame_set(f)
            bpy.context.view_layer.update()
            for s in subjects:
                lo, hi = _world_bbox(s)
                if lo is None:
                    continue
                pts = [world_to_camera_view(scene, cam, Vector((x, y, z))) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
                pts = [p for p in pts if p.z > 0]
                if not pts:
                    continue
                if _kind(_root(s)) in ("set", "ground"):
                    # architecture may run off the edge; it only has to be visible
                    if (max(p.x for p in pts) < 0 or min(p.x for p in pts) > 1) and (s.name, "x") not in seen:
                        seen.add((s.name, "x"))
                        errors.append(f"{s.name} is not visible (frame {f})")
                    continue
                if (min(p.x for p in pts) < -FRAME_MARGIN or max(p.x for p in pts) > 1 + FRAME_MARGIN) and (s.name, "x") not in seen:
                    seen.add((s.name, "x"))
                    errors.append(f"{s.name} is out of frame at the sides (frame {f}); move it toward the centre or pull the camera back")
                head = by_name.get(s.get("head_name", "")) if _kind(s) == "character" else None
                if head is not None:
                    hy = world_to_camera_view(scene, cam, head.matrix_world.translation).y
                    if hy > TITLE_BAND and (s.name, "t") not in seen:
                        seen.add((s.name, "t"))
                        errors.append(f"{s.name}'s head is under the headline band (frame {f}); lower the camera target or the character")
                    if hy < CAPTION_BAND and (s.name, "c") not in seen:
                        seen.add((s.name, "c"))
                        errors.append(f"{s.name}'s head is under the captions band (frame {f}); raise the framing")
        scene.frame_set(frames[0])

    extra = [r.name for r in roots if _kind(r) == "prop" and r.name not in shows]
    if len(extra) > MAX_EXTRA_PROPS:
        warnings.append(f"{len(extra)} props not in story(shows): {', '.join(extra)}; keep only what the line needs")
    vessels = [r.name for r in roots if r.get("vessel") and r.name not in shows]
    if len(vessels) > MAX_EXTRA_VESSELS:
        warnings.append(f"{len(vessels)} vessels not in story(shows) look like filler: {', '.join(vessels)}")

    return {"name": name, "errors": errors, "warnings": warnings}


def _world_bbox_single(o):
    """Bounding box of one mesh object only (not its children)."""
    if o.type != "MESH":
        return None, None
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    pts = [ev.matrix_world @ Vector(c) for c in ev.bound_box]
    return (Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))),
            Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts))))


# ---------------------------------------------------------------------------
# 2.5D Paper-Diorama Helpers (Lumiveils / Paper-Mario hybrid look)
# ---------------------------------------------------------------------------

def sticker_path(name_or_path: str) -> str:
    """Resolve a compiled 2.5D sticker PNG (or animated `_seq/<stem>_0001.png` sequence) by stem name or path."""
    if os.path.isfile(name_or_path):
        return os.path.abspath(name_or_path)
    if os.path.isdir(name_or_path):
        pngs = sorted(f for f in os.listdir(name_or_path) if f.lower().endswith(".png"))
        if pngs:
            return os.path.abspath(os.path.join(name_or_path, pngs[0]))
    base = name_or_path[:-4] if name_or_path.lower().endswith(".png") else name_or_path
    stem = f"{base}.png"
    seq_first = os.path.join(f"{base}_seq", f"{base}_0001.png")
    candidates = []
    if _ARGS and getattr(_ARGS, "stickers", ""):
        candidates.append(os.path.join(_ARGS.stickers, seq_first))
        candidates.append(os.path.join(_ARGS.stickers, stem))
    candidates.append(os.path.abspath(os.path.join("render", "stickers", seq_first)))
    candidates.append(os.path.abspath(os.path.join("render", "stickers", stem)))
    for c in candidates:
        if os.path.isfile(c):
            return c
    raise FileNotFoundError(f"Sticker PNG not found for '{name_or_path}' (searched: {candidates})")


def _make_sticker_material(name: str, image_path: str, emission_strength: float = 0.42, seq_fps: int = 12):
    mat = bpy.data.materials.new(name=f"StickerMat_{name}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")

    abs_path = os.path.abspath(image_path)
    img = bpy.data.images.load(abs_path, check_existing=True)
    img.alpha_mode = "STRAIGHT"

    # Auto-detect native 30fps animated PNG sequences (<stem>_0001.png .. <stem>_00NN.png)
    parent_dir = os.path.dirname(abs_path)
    fname = os.path.basename(abs_path)
    if fname.endswith("_0001.png"):
        prefix = fname[:-8]
        seq_files = sorted(f for f in os.listdir(parent_dir) if f.startswith(prefix) and f.endswith(".png"))
        if len(seq_files) > 1:
            img.source = "SEQUENCE"
            tex.image_user.frame_duration = len(seq_files)
            tex.image_user.frame_start = 1
            tex.image_user.frame_offset = 0
            tex.image_user.use_auto_refresh = True
            tex.image_user.use_cyclic = True

    tex.image = img
    tex.extension = "CLIP"

    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.08
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = emission_strength
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])

    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if hasattr(mat, "blend_method"):
        mat.blend_method = "CLIP"
    if hasattr(mat, "shadow_method"):
        mat.shadow_method = "CLIP"
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "DITHERED"
    return mat, img


def _build_vertical_card_mesh(name: str, width: float, height: float):
    hw = width * 0.5
    verts = [(-hw, 0.0, 0.0), (hw, 0.0, 0.0), (hw, 0.0, height), (-hw, 0.0, height)]
    faces = [(0, 1, 2, 3)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop in mesh.loops:
        uv_layer.data[loop.index].uv = uvs[loop.vertex_index]
    return mesh


def add_paper_character(
    name: str,
    image_path: str,
    location=(0.0, 0.0, 0.0),
    height: float = 1.75,
    facing: str = "front",
    animation: str = "talk_bounce",
    phase: float = 0.0,
    rot_z_deg: float = 0.0,
    emission_strength: float = 0.45,
    pose_swaps=None,
    seq_fps: int = 12,
):
    """Place a white-bordered 2D cutout character card (static PNG, 12fps animated sequence, or beat-swapped poses) in 3D space."""
    resolved = sticker_path(image_path)
    mat, img = _make_sticker_material(name, resolved, emission_strength=emission_strength, seq_fps=seq_fps)
    iw, ih = img.size[0] or 1024, img.size[1] or 1024
    width = height * (iw / ih)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = Vector(location)
    root.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    root["kind"] = "character"

    mesh = _build_vertical_card_mesh(f"{name}_CardMesh", width, height)
    card = bpy.data.objects.new(f"{name}_Card", mesh)
    bpy.context.collection.objects.link(card)
    card.data.materials.append(mat)
    card.parent = root

    # Optional mid-scene expression/pose swaps: pose_swaps=[(frame, "sticker_stem"), ...]
    if pose_swaps:
        scene = bpy.context.scene
        swaps = sorted([(scene.frame_start, image_path)] + list(pose_swaps), key=lambda x: x[0])
        cards = [card]
        for idx, (_f, swap_path) in enumerate(swaps[1:], start=1):
            s_res = sticker_path(swap_path)
            s_mat, s_img = _make_sticker_material(f"{name}_Swap{idx}", s_res, emission_strength=emission_strength, seq_fps=seq_fps)
            sw = height * ((s_img.size[0] or 1024) / (s_img.size[1] or 1024))
            s_mesh = _build_vertical_card_mesh(f"{name}_SwapMesh{idx}", sw, height)
            s_card = bpy.data.objects.new(f"{name}_SwapCard{idx}", s_mesh)
            bpy.context.collection.objects.link(s_card)
            s_card.data.materials.append(s_mat)
            s_card.parent = card
            cards.append(s_card)
        for idx, c in enumerate(cards):
            start_f = swaps[idx][0]
            end_f = swaps[idx + 1][0] if idx + 1 < len(swaps) else scene.frame_end + 1
            for f in (scene.frame_start, max(scene.frame_start, start_f - 1), start_f, end_f):
                visible = start_f <= f < end_f
                c.hide_render = not visible
                c.hide_viewport = not visible
                c.keyframe_insert(data_path="hide_render", frame=f)
                c.keyframe_insert(data_path="hide_viewport", frame=f)

    # Head marker empty so studio.audit() verifies headline/caption safe-band framing
    head = bpy.data.objects.new(f"{name}_HeadMarker", None)
    bpy.context.collection.objects.link(head)
    head.parent = root
    head.location = (0.0, 0.0, height * 0.80)
    root["head_name"] = head.name

    flip_x = -1.0 if facing == "left" else 1.0
    card.scale = (flip_x, 1.0, 1.0)

    scene = bpy.context.scene
    f_start, f_end = scene.frame_start, scene.frame_end
    fps = max(1, scene.render.fps)
    step = max(1, round(fps / 15))  # 15fps snappy keyframe cadence
    # Animated PNG sequences already carry acting.ts body/limb motion; dampen outer card sway so motion never doubles
    is_seq = os.path.basename(resolved).endswith("_0001.png")
    amp = 0.35 if is_seq else 1.0

    if animation != "none" and f_end > f_start:
        for f in range(f_start, f_end + 1, step):
            t = (f - f_start) / fps + phase
            sx, sz, dz, ry, rz = flip_x, 1.0, 0.0, 0.0, 0.0
            if animation == "talk_bounce":
                b = abs(math.sin(t * math.pi * 1.4))
                sz = 1.0 + (-0.01 + 0.024 * b) * amp
                sx = flip_x * (1.0 / math.sqrt(sz))
                dz = 0.012 * b * amp
                ry = math.radians(0.8 * math.sin(t * math.pi * 0.8) * amp)
            elif animation == "hop":
                b = abs(math.sin(t * math.pi * 1.4))
                sz = 1.0 + (-0.02 + 0.048 * b) * amp
                sx = flip_x * (1.0 / math.sqrt(sz))
                dz = 0.055 * (b ** 0.8) * amp
                ry = math.radians(1.4 * math.sin(t * math.pi * 1.4) * amp)
            elif animation == "paper_flip":
                # Keep card facing camera cleanly (no 180-deg edge-on spin)
                mid = (f_start + f_end) * 0.5
                u = max(0.0, min(1.0, (f - (mid - fps * 0.2)) / max(1.0, fps * 0.4)))
                rz = math.radians(10.0 * math.sin(u * math.pi))
                dz = 0.025 * math.sin(u * math.pi)
            elif animation == "lean_react":
                s = math.sin(t * math.pi * 1.0)
                ry = math.radians(2.2 * s * amp)
                sz = 1.0 + 0.015 * abs(s) * amp
                sx = flip_x * (1.0 / math.sqrt(sz))
                dz = 0.010 * max(0.0, s) * amp
            elif animation == "idle":
                b = math.sin(t * math.pi * 0.75)
                sz = 1.0 + 0.012 * b * amp
                sx = flip_x * (1.0 - 0.006 * b * amp)

            if f == f_start:
                dz = 0.0
                ry = 0.0
            card.location = (0.0, 0.0, dz)
            card.scale = (sx, 1.0, sz)
            card.rotation_euler = (0.0, ry, rz)
            card.keyframe_insert(data_path="location", frame=f)
            card.keyframe_insert(data_path="scale", frame=f)
            card.keyframe_insert(data_path="rotation_euler", frame=f)

        # Clamp Bezier handles on location keyframes so Z hops never overshoot below z=0 (floor clipping)
        act = card.animation_data.action if card.animation_data else None
        if act is not None and hasattr(act, "fcurves"):
            for fc in act.fcurves:
                if fc.data_path == "location":
                    for kp in fc.keyframe_points:
                        kp.handle_left_type = "AUTO_CLAMPED"
                        kp.handle_right_type = "AUTO_CLAMPED"

    return root


def animate_paper_choreography(root, beats):
    """
    Drive world-space story blocking for a 2.5D paper character across scene progress beats:
      beats = [
        (pct_0_to_1, (x, y, z), facing_deg_or_None, mode),
        ...
      ]
    where mode is "stand" | "walk" | "sprint" | "retreat" | "hop_up".
    Keeps 2.5D cards facing the camera cleanly (clamping Z rotation to +-18 deg so cards
    never flip 180 deg or go razor-thin edge-on), with grounded movement hops and AUTO_CLAMPED Z handles.
    """
    scene = bpy.context.scene
    f_start, f_end = scene.frame_start, scene.frame_end
    span = max(1, f_end - f_start)
    ordered = sorted(beats, key=lambda b: b[0])
    if not ordered:
        return root

    for idx, (pct, loc, rot_z_deg, mode) in enumerate(ordered):
        f = int(round(f_start + max(0.0, min(1.0, pct)) * span))
        root.location = Vector(loc)
        root.keyframe_insert(data_path="location", frame=f)
        if rot_z_deg is not None:
            # Never flip 2.5D cards 180 deg edge-on; clamp to subtle camera-facing angle
            clamped_deg = max(-18.0, min(18.0, float(rot_z_deg)))
            root.rotation_euler = (0.0, 0.0, math.radians(clamped_deg))
            root.keyframe_insert(data_path="rotation_euler", frame=f)

        # Add mid-travel sprint/walk/hop arc between consecutive waypoints
        if idx + 1 < len(ordered):
            n_pct, n_loc, _n_rot, n_mode = ordered[idx + 1]
            nf = int(round(f_start + max(0.0, min(1.0, n_pct)) * span))
            dist = (Vector(n_loc) - Vector(loc)).length
            move_mode = n_mode if n_mode != "stand" else mode
            if dist > 0.25 and nf - f >= 8 and move_mode in ("walk", "sprint", "retreat", "hop_up"):
                hop_h = 0.22 if move_mode == "hop_up" else (0.12 if move_mode in ("sprint", "retreat") else 0.06)
                hops = 1 if move_mode == "hop_up" else max(2, int((nf - f) / (8 if move_mode == "sprint" else 12)))
                for h_i in range(1, hops * 2):
                    u = h_i / (hops * 2)
                    mf = int(round(f + (nf - f) * u))
                    mx = loc[0] + (n_loc[0] - loc[0]) * u
                    my = loc[1] + (n_loc[1] - loc[1]) * u
                    base_z = loc[2] + (n_loc[2] - loc[2]) * u
                    arc_z = base_z + (hop_h if h_i % 2 == 1 else 0.0)
                    root.location = (mx, my, arc_z)
                    root.keyframe_insert(data_path="location", frame=mf)

    act = root.animation_data.action if root.animation_data else None
    if act is not None and hasattr(act, "fcurves"):
        for fc in act.fcurves:
            if fc.data_path == "location":
                for kp in fc.keyframe_points:
                    kp.handle_left_type = "AUTO_CLAMPED"
                    kp.handle_right_type = "AUTO_CLAMPED"
    return root


def add_paper_prop(
    name: str,
    image_path: str,
    location=(0.0, 0.0, 0.0),
    height: float = 0.75,
    rotation_deg=(0.0, 0.0, 0.0),
    held: bool = False,
    emission_strength: float = 0.45,
):
    """Place a 2D die-cut sticker prop (hand, spoon, bowl, badge) inside a 3D Blender diorama."""
    resolved = sticker_path(image_path)
    mat, img = _make_sticker_material(name, resolved, emission_strength=emission_strength)
    iw, ih = img.size[0] or 1024, img.size[1] or 1024
    width = height * (iw / ih)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = Vector(location)
    root.rotation_euler = tuple(math.radians(a) for a in rotation_deg)
    root["kind"] = "prop"
    if held:
        root["held"] = True

    mesh = _build_vertical_card_mesh(f"{name}_Mesh", width, height)
    card = bpy.data.objects.new(f"{name}_Card", mesh)
    bpy.context.collection.objects.link(card)
    card.data.materials.append(mat)
    card.parent = root
    return root


def add_ink_outline(obj, thickness: float = 0.018, color=(0.03, 0.025, 0.025)):
    """Add a stylized dark ink inverted-hull outline to a 3D mesh (EEVEE & Cycles compatible)."""
    if obj.type != "MESH":
        return obj
    mat_name = "DioramaInkOutline"
    ink_mat = bpy.data.materials.get(mat_name)
    if ink_mat is None:
        ink_mat = bpy.data.materials.new(mat_name)
        ink_mat.use_nodes = True
        nt = ink_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (color[0], color[1], color[2], 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        ink_mat.use_backface_culling = True
        if hasattr(ink_mat, "shadow_method"):
            ink_mat.shadow_method = "NONE"

    if len(obj.data.materials) == 0:
        obj.data.materials.append(bpy.data.materials.new(f"{obj.name}_Base"))
    if ink_mat.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink_mat)
    ink_idx = [m.name for m in obj.data.materials if m].index(ink_mat.name)

    mod = obj.modifiers.new(name="InkOutline", type="SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = ink_idx
    return obj


def make_painterly_material(name: str, base_color, dark_color=None, roughness: float = 0.78, bump_strength: float = 0.16, scale: float = 6.0):
    """Stylized hand-painted procedural material with soft brush/grunge variation for 2.5D sets."""
    if dark_color is None:
        dark_color = tuple(max(0.0, c * 0.58) for c in base_color[:3])
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.62

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[0].color = (*dark_color[:3], 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (*base_color[:3], 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.03

    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_brick_material(
    name: str = "DioramaBrick",
    brick_a=(0.56, 0.20, 0.10),
    brick_b=(0.36, 0.12, 0.06),
    mortar=(0.14, 0.10, 0.08),
    scale: float = 4.2,
    bump_strength: float = 0.28,
):
    """Stylized warm illustrated brick wall shader with procedural mortar & painterly grunge."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.82

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath")
    add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")

    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Color1"].default_value = (*brick_a[:3], 1.0)
    brick.inputs["Color2"].default_value = (*brick_b[:3], 1.0)
    brick.inputs["Mortar"].default_value = (*mortar[:3], 1.0)
    brick.inputs["Scale"].default_value = scale
    brick.inputs["Mortar Size"].default_value = 0.025
    brick.inputs["Mortar Smooth"].default_value = 0.15

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.04

    # Project 2D brick courses onto vertical XZ and YZ walls using (X+Y, Z)
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_sconce_light(name: str, location=(0.0, 0.0, 2.2), energy: float = 180.0, color=(1.0, 0.74, 0.40), radius: float = 0.12):
    """Add a warm practical wall sconce (glowing bulb + point light) for atmospheric 2.5D corridors."""
    ld = bpy.data.lights.new(name, type="POINT")
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = 0.35
    lobj = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lobj)
    lobj.location = Vector(location)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=location)
    bulb = bpy.context.active_object
    bulb.name = f"{name}_Bulb"
    bulb["kind"] = "fx"
    mat = bpy.data.materials.new(f"{name}_Glow")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color[:3], 1.0)
    em.inputs["Strength"].default_value = 14.0
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    bulb.data.materials.append(mat)
    return lobj


def add_diorama_sign(
    name: str,
    text: str,
    location=(0.0, 0.0, 2.2),
    width: float = 1.8,
    height: float = 1.0,
    bg_color=(0.94, 0.87, 0.72),
    border_color=(0.32, 0.16, 0.08),
    text_color=(0.76, 0.14, 0.08),
    rotation_deg=(0.0, 0.0, 0.0),
):
    """Build a diegetic 3D painted wall sign with bold centered text (Lumiveils in-world sign style)."""
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = Vector(location)
    root.rotation_euler = tuple(math.radians(a) for a in rotation_deg)
    root["kind"] = "set"

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
    board = bpy.context.active_object
    board.name = f"{name}_Board"
    board.scale = (width, 0.06, height)
    board.data.materials.append(make_painterly_material(f"{name}_Bg", bg_color, roughness=0.82))
    add_ink_outline(board, thickness=0.022, color=border_color)
    board.parent = root

    bpy.ops.object.text_add(location=(0.0, -0.042, 0.0))
    txt = bpy.context.active_object
    txt.name = f"{name}_Text"
    txt.data.body = text
    txt.data.align_x = "CENTER"
    txt.data.align_y = "CENTER"
    lines = max(1, len(text.splitlines()))
    max_len = max(len(l) for l in text.splitlines()) or 1
    txt.data.size = min(height * 0.72 / lines, width * 1.45 / max_len)
    txt.data.extrude = 0.012
    txt.data.space_line = 0.92
    txt.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    tmat = bpy.data.materials.new(f"{name}_TextMat")
    tmat.use_nodes = True
    bsdf = tmat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*text_color[:3], 1.0)
        bsdf.inputs["Roughness"].default_value = 0.7
    txt.data.materials.append(tmat)
    txt.parent = root
    return root
