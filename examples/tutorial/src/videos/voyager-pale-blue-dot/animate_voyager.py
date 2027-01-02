"""Procedural Blender 5.3+ scene builder for `voyager-pale-blue-dot`.

Invoked by `scripts/blender_bridge.py` with `CODE_MOTION_SPEC` in globals.
Generates 6 story-driven 3D space shots in EEVEE:
  - hook:       Sweeping hero reveal of Voyager 1 + Golden Record glint
  - saturn:     Voyager 1 gliding past smooth banded Saturn & translucent rings
  - turnback:   Voyager 1 slewing its dish & scan platform toward a soft-glow distant Sun
  - dot:        Transparent-film golden sunbeam + delicate glowing pale blue Earth mote (layer="foreground")
  - heliopause: Voyager crossing a smooth glowing cyan heliopause arc with 23W radio pulse rings
  - golden:     Macro brushed-gold orbit across the engraved Golden Record & pulsar map
"""

from __future__ import annotations

import math
import random

import bpy
from mathutils import Euler, Vector

SPEC = globals().get("CODE_MOTION_SPEC", {})
PARAMS = SPEC.get("params") if isinstance(SPEC.get("params"), dict) else {}
SHOT = str(PARAMS.get("shot", "hook")).lower()
SEED = int(SPEC.get("seed", 1977))
FPS = max(1, int(round(float(SPEC.get("fps", 60)))))
DURATION = max(0.2, float(SPEC.get("duration", 3.5)))
TOTAL_FRAMES = max(1, int(round(DURATION * FPS)))
TRANSPARENT = bool(SPEC.get("transparent", False))


def clear_all() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def smooth_mesh(obj: bpy.types.Object) -> None:
    if obj.type == "MESH" and obj.data:
        for poly in obj.data.polygons:
            poly.use_smooth = True


def set_space_world(color=(0.003, 0.005, 0.012, 1.0)) -> None:
    scene = bpy.context.scene
    if not scene.world:
        scene.world = bpy.data.worlds.new("DeepSpaceWorld")
    world = scene.world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        if "Color" in bg.inputs:
            bg.inputs["Color"].default_value = color
        if "Strength" in bg.inputs:
            bg.inputs["Strength"].default_value = 1.0


def make_pbr_mat(
    name: str,
    base_color=(0.8, 0.8, 0.8, 1.0),
    metallic: float = 0.0,
    roughness: float = 0.4,
    emission_color=None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        if "Base Color" in bsdf.inputs:
            bsdf.inputs["Base Color"].default_value = base_color
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission_color is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_color
        if emission_strength > 0 and "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0 and hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    return mat


def make_emission_mat(name: str, color=(1.0, 1.0, 1.0, 1.0), strength: float = 4.0) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = color
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_radial_glow_mat(
    name: str,
    color=(1.0, 0.85, 0.5, 1.0),
    strength: float = 2.0,
    peak_alpha: float = 0.45,
    edge_softness: float = 0.55,
    invert: bool = False,
) -> bpy.types.Material:
    """Soft spherical/edge glow that fades smoothly to 0 alpha without a hard boundary."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = color
    em.inputs["Strength"].default_value = strength

    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = edge_softness
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    if invert:
        # Bright center, soft exponential-like falloff well before sphere silhouette
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (peak_alpha, peak_alpha, peak_alpha, 1.0)
        mid = ramp.color_ramp.elements.new(0.28)
        mid.color = (peak_alpha * 0.32, peak_alpha * 0.32, peak_alpha * 0.32, 1.0)
        ramp.color_ramp.elements[2].position = 0.62
        ramp.color_ramp.elements[2].color = (0.0, 0.0, 0.0, 1.0)
    else:
        # Transparent center, glowing outer limb (for heliopause bubble)
        ramp.color_ramp.elements[0].position = 0.25
        ramp.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1.0)
        ramp.color_ramp.elements[1].position = 0.85
        ramp.color_ramp.elements[1].color = (peak_alpha, peak_alpha, peak_alpha, 1.0)

    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    return mat


def assign_mat(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_starfield(seed_offset: int = 0, count: int = 240) -> None:
    rng = random.Random(SEED + seed_offset)
    star_mats = [
        make_emission_mat("StarCool", (0.82, 0.90, 1.0, 1.0), 2.8),
        make_emission_mat("StarWarm", (1.0, 0.92, 0.78, 1.0), 2.6),
        make_emission_mat("StarDim", (0.62, 0.74, 0.96, 1.0), 1.5),
    ]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.055, location=(0, 0, 0))
    proto = bpy.context.active_object
    proto_mesh = proto.data
    bpy.data.objects.remove(proto, do_unlink=True)

    for i in range(count):
        theta = rng.uniform(0.0, math.tau)
        phi = math.acos(rng.uniform(-1.0, 1.0))
        dist = rng.uniform(22.0, 44.0)
        loc = (
            dist * math.sin(phi) * math.cos(theta),
            dist * math.sin(phi) * math.sin(theta),
            dist * math.cos(phi),
        )
        star = bpy.data.objects.new(f"Star_{i}", proto_mesh)
        star.location = loc
        s = rng.uniform(0.45, 1.45)
        star.scale = (s, s, s)
        bpy.context.collection.objects.link(star)
        if not star.data.materials:
            star.data.materials.append(star_mats[i % len(star_mats)])


def add_area_light(name: str, loc: tuple, target: tuple, energy: float, size: float, color=(1.0, 1.0, 1.0)):
    ld = bpy.data.lights.new(name=name, type="AREA")
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name=name, object_data=ld)
    lo.location = loc
    direction = Vector(target) - Vector(loc)
    lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(lo)
    return lo


def setup_camera(fov_deg: float = 36.0, target_loc=(0.0, 0.0, 0.0)) -> tuple[bpy.types.Object, bpy.types.Object]:
    target = bpy.data.objects.new("CamTarget", None)
    target.location = target_loc
    bpy.context.collection.objects.link(target)

    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens_unit = "FOV"
    cam_data.angle = math.radians(fov_deg)
    cam_data.clip_end = 250.0
    cam_obj = bpy.data.objects.new("MainCamera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    return cam_obj, target


def build_voyager_spacecraft(name: str = "Voyager1", scale: float = 1.0) -> tuple[bpy.types.Object, bpy.types.Object]:
    root = bpy.data.objects.new(name, None)
    root.scale = (scale, scale, scale)
    bpy.context.collection.objects.link(root)

    mat_dish = make_pbr_mat("VoyagerDish", (0.88, 0.90, 0.94, 1.0), metallic=0.22, roughness=0.32)
    mat_bus = make_pbr_mat("VoyagerBus", (0.14, 0.16, 0.21, 1.0), metallic=0.55, roughness=0.40)
    mat_strut = make_pbr_mat("VoyagerStrut", (0.72, 0.76, 0.82, 1.0), metallic=0.84, roughness=0.24)
    mat_gold = make_pbr_mat(
        "VoyagerGoldenRecord",
        (0.98, 0.74, 0.18, 1.0),
        metallic=0.96,
        roughness=0.16,
        emission_color=(0.95, 0.65, 0.12, 1.0),
        emission_strength=0.22,
    )
    mat_rtg = make_pbr_mat(
        "VoyagerRTG",
        (0.18, 0.19, 0.22, 1.0),
        metallic=0.72,
        roughness=0.34,
        emission_color=(1.0, 0.42, 0.1, 1.0),
        emission_strength=0.14,
    )

    def link_part(obj: bpy.types.Object, mat: bpy.types.Material, parent=root, smooth: bool = True):
        obj.parent = parent
        if smooth:
            smooth_mesh(obj)
        assign_mat(obj, mat)
        return obj

    # High-gain parabolic dish (shallow smooth reflector oriented +Z)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=28, radius=1.85, location=(0.0, 0.0, 0.3))
    dish = bpy.context.active_object
    dish.scale = (1.0, 1.0, 0.14)
    link_part(dish, mat_dish)

    bpy.ops.mesh.primitive_torus_add(
        major_segments=64, minor_segments=16, major_radius=1.84, minor_radius=0.048, location=(0.0, 0.0, 0.32)
    )
    link_part(bpy.context.active_object, mat_strut)

    # Central sub-reflector feed horn + 3 tripod struts
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.14, depth=0.24, location=(0.0, 0.0, 1.25))
    link_part(bpy.context.active_object, mat_strut)

    for angle_deg in (0, 120, 240):
        ang = math.radians(angle_deg)
        p0 = Vector((math.cos(ang) * 1.15, math.sin(ang) * 1.15, 0.35))
        p1 = Vector((0.0, 0.0, 1.24))
        mid = (p0 + p1) * 0.5
        vec = p1 - p0
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.028, depth=vec.length, location=mid)
        strut = bpy.context.active_object
        strut.rotation_euler = vec.to_track_quat("Z", "Y").to_euler()
        link_part(strut, mat_strut)

    # Decagonal spacecraft bus (keep sharp flat sides for crisp 10-sided silhouette)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.88, depth=0.52, location=(0.0, 0.0, -0.14))
    link_part(bpy.context.active_object, mat_bus, smooth=False)

    # Iconic 12-inch Golden Record mounted on the decagonal bus flank
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=48,
        radius=0.26,
        depth=0.04,
        location=(0.0, -0.89, -0.14),
        rotation=(math.radians(90.0), 0.0, 0.0),
    )
    link_part(bpy.context.active_object, mat_gold)

    # RTG boom + 3 power canisters
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=14,
        radius=0.045,
        depth=2.5,
        location=(-1.45, 0.0, -0.22),
        rotation=(0.0, math.radians(94.0), 0.0),
    )
    link_part(bpy.context.active_object, mat_strut)
    for idx in range(3):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=24,
            radius=0.14,
            depth=0.42,
            location=(-1.75 - idx * 0.44, 0.0, -0.28),
            rotation=(0.0, math.radians(90.0), 0.0),
        )
        link_part(bpy.context.active_object, mat_rtg)

    # Long magnetometer boom
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=12,
        radius=0.025,
        depth=4.6,
        location=(0.2, 2.45, -0.18),
        rotation=(math.radians(90.0), 0.0, math.radians(-8.0)),
    )
    link_part(bpy.context.active_object, mat_strut)

    # Science boom & camera scan platform (returned so turnback can rotate it)
    scan_pivot = bpy.data.objects.new("ScanPlatformPivot", None)
    scan_pivot.parent = root
    scan_pivot.location = (1.65, -0.2, -0.16)
    bpy.context.collection.objects.link(scan_pivot)

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=14,
        radius=0.036,
        depth=1.6,
        location=(0.95, -0.12, -0.16),
        rotation=(0.0, math.radians(90.0), math.radians(-6.0)),
    )
    link_part(bpy.context.active_object, mat_strut)

    bpy.ops.mesh.primitive_cube_add(size=0.32, location=(0.0, 0.0, 0.0))
    cam_head = bpy.context.active_object
    cam_head.scale = (1.1, 0.8, 0.7)
    link_part(cam_head, mat_bus, parent=scan_pivot, smooth=False)

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=24,
        radius=0.075,
        depth=0.28,
        location=(0.12, -0.18, 0.04),
        rotation=(math.radians(90.0), 0.0, 0.0),
    )
    link_part(bpy.context.active_object, mat_gold, parent=scan_pivot)

    return root, scan_pivot


def shot_hook() -> None:
    set_space_world((0.003, 0.006, 0.014, 1.0))
    add_starfield(seed_offset=11, count=230)

    voyager, _ = build_voyager_spacecraft("VoyagerHook", scale=0.88)
    voyager.rotation_euler = Euler((math.radians(24.0), math.radians(-22.0), math.radians(18.0)), "XYZ")

    add_area_light("SunKey", (5.5, -6.0, 4.5), (0.0, 0.0, 0.0), energy=820.0, size=2.4, color=(1.0, 0.96, 0.88))
    add_area_light("SpaceRim", (-5.5, 4.2, 2.8), (0.0, 0.0, 0.0), energy=420.0, size=3.4, color=(0.35, 0.72, 1.0))
    add_area_light("GoldGlint", (1.2, -4.4, -2.2), (0.0, -0.9, -0.1), energy=290.0, size=1.4, color=(1.0, 0.78, 0.3))

    cam, target = setup_camera(fov_deg=42.0, target_loc=(0.0, 0.0, 0.0))
    step = max(1, TOTAL_FRAMES // 12)
    frames = sorted({*range(1, TOTAL_FRAMES + 1, step), 1, TOTAL_FRAMES})
    for frame in frames:
        p = 0.0 if TOTAL_FRAMES <= 1 else (frame - 1) / (TOTAL_FRAMES - 1)
        angle = -0.62 + p * 0.92
        radius = 10.6 - p * 1.4
        cam.location = (math.sin(angle) * radius, -math.cos(angle) * radius, -0.9 + p * 1.1)
        cam.keyframe_insert(data_path="location", frame=frame)
    target.location = (0.0, 0.0, 0.0)
    target.keyframe_insert(data_path="location", frame=1)
    if TOTAL_FRAMES > 1:
        target.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)


def build_saturn_planet(location=(1.35, 7.8, -1.7)) -> bpy.types.Object:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=72, ring_count=40, radius=2.55, location=location)
    planet = bpy.context.active_object
    smooth_mesh(planet)
    planet.rotation_euler = Euler((math.radians(18.0), math.radians(-12.0), 0.0), "XYZ")

    mat = bpy.data.materials.new("SaturnBands")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 3.0
    wave.inputs["Distortion"].default_value = 1.4
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.62, 0.46, 0.26, 1.0)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.94, 0.83, 0.62, 1.0)
    nt.links.new(tex_coord.outputs["Generated"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    if bsdf:
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.74
    assign_mat(planet, mat)

    # Multi-band translucent creamy-gold rings (oblique cinematic tilt)
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=5.6, fill_type="NGON", location=location)
    outer = bpy.context.active_object
    outer.rotation_euler = Euler((math.radians(78.0), math.radians(-22.0), math.radians(16.0)), "XYZ")

    ring_mat = bpy.data.materials.new("SaturnRings")
    ring_mat.use_nodes = True
    rnt = ring_mat.node_tree
    rbsdf = rnt.nodes.get("Principled BSDF")
    rcoord = rnt.nodes.new("ShaderNodeTexCoord")
    rwave = rnt.nodes.new("ShaderNodeTexWave")
    rwave.wave_type = "RINGS"
    rwave.rings_direction = "Z"
    rwave.inputs["Scale"].default_value = 2.4
    rwave.inputs["Distortion"].default_value = 0.35
    rramp = rnt.nodes.new("ShaderNodeValToRGB")
    rramp.color_ramp.elements[0].position = 0.15
    rramp.color_ramp.elements[0].color = (0.28, 0.28, 0.28, 1.0)
    rramp.color_ramp.elements[1].position = 0.8
    rramp.color_ramp.elements[1].color = (0.92, 0.92, 0.92, 1.0)

    # Inner planet cutout + outer fade using radial distance
    vlen = rnt.nodes.new("ShaderNodeVectorMath")
    vlen.operation = "LENGTH"
    hole = rnt.nodes.new("ShaderNodeMapRange")
    hole.inputs["From Min"].default_value = 3.25
    hole.inputs["From Max"].default_value = 3.6
    hole.inputs["To Min"].default_value = 0.0
    hole.inputs["To Max"].default_value = 0.72
    hole.clamp = True

    outer_fade = rnt.nodes.new("ShaderNodeMapRange")
    outer_fade.inputs["From Min"].default_value = 5.05
    outer_fade.inputs["From Max"].default_value = 5.4
    outer_fade.inputs["To Min"].default_value = 1.0
    outer_fade.inputs["To Max"].default_value = 0.0
    outer_fade.clamp = True

    mult1 = rnt.nodes.new("ShaderNodeMath")
    mult1.operation = "MULTIPLY"
    mult2 = rnt.nodes.new("ShaderNodeMath")
    mult2.operation = "MULTIPLY"

    rnt.links.new(rcoord.outputs["Object"], rwave.inputs["Vector"])
    rnt.links.new(rwave.outputs["Fac"], rramp.inputs["Fac"])
    rnt.links.new(rcoord.outputs["Object"], vlen.inputs[0])
    rnt.links.new(vlen.outputs["Value"], hole.inputs["Value"])
    rnt.links.new(vlen.outputs["Value"], outer_fade.inputs["Value"])
    rnt.links.new(rramp.outputs["Color"], mult1.inputs[0])
    rnt.links.new(hole.outputs["Result"], mult1.inputs[1])
    rnt.links.new(mult1.outputs["Value"], mult2.inputs[0])
    rnt.links.new(outer_fade.outputs["Result"], mult2.inputs[1])

    if rbsdf:
        rbsdf.inputs["Base Color"].default_value = (0.94, 0.85, 0.68, 1.0)
        rbsdf.inputs["Roughness"].default_value = 0.55
        if "Emission Color" in rbsdf.inputs:
            rbsdf.inputs["Emission Color"].default_value = (0.92, 0.82, 0.62, 1.0)
        if "Emission Strength" in rbsdf.inputs:
            rbsdf.inputs["Emission Strength"].default_value = 0.22
        rnt.links.new(mult2.outputs["Value"], rbsdf.inputs["Alpha"])
    if hasattr(ring_mat, "surface_render_method"):
        ring_mat.surface_render_method = "BLENDED"
    assign_mat(outer, ring_mat)
    return planet


def shot_saturn() -> None:
    set_space_world((0.003, 0.005, 0.013, 1.0))
    add_starfield(seed_offset=23, count=230)
    build_saturn_planet((1.15, 8.2, -1.85))

    voyager, _ = build_voyager_spacecraft("VoyagerSaturn", scale=0.44)
    add_area_light("SolarKey", (-9.0, -5.0, 6.5), (1.0, 6.5, -1.5), energy=1800.0, size=3.8, color=(1.0, 0.94, 0.8))
    add_area_light("BlueFill", (4.5, -5.5, 3.0), (0.0, 0.0, 0.0), energy=320.0, size=3.2, color=(0.45, 0.72, 1.0))

    cam, _ = setup_camera(fov_deg=38.0, target_loc=(0.35, 3.2, -0.55))
    cam.location = (-2.1, -6.8, 1.35)
    cam.keyframe_insert(data_path="location", frame=1)
    cam.location = (-0.9, -6.1, 1.05)
    cam.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)

    voyager.location = (-1.1, -0.5, 0.85)
    voyager.rotation_euler = Euler((math.radians(32.0), math.radians(18.0), math.radians(-22.0)), "XYZ")
    voyager.keyframe_insert(data_path="location", frame=1)
    voyager.keyframe_insert(data_path="rotation_euler", frame=1)

    voyager.location = (0.75, 1.1, 0.45)
    voyager.rotation_euler = Euler((math.radians(24.0), math.radians(8.0), math.radians(-42.0)), "XYZ")
    voyager.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)
    voyager.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)


def shot_turnback() -> None:
    set_space_world((0.004, 0.005, 0.012, 1.0))
    add_starfield(seed_offset=37, count=210)

    # Blinding distant Sun + soft smooth radial glow halo
    sun_loc = (1.65, 14.0, 2.35)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=0.48, location=sun_loc)
    sun = bpy.context.active_object
    smooth_mesh(sun)
    assign_mat(sun, make_emission_mat("SunCore", (1.0, 0.96, 0.84, 1.0), strength=24.0))

    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=2.3, location=sun_loc)
    halo = bpy.context.active_object
    smooth_mesh(halo)
    assign_mat(
        halo,
        make_radial_glow_mat(
            "SunHalo",
            color=(1.0, 0.80, 0.36, 1.0),
            strength=3.2,
            peak_alpha=0.58,
            edge_softness=0.52,
            invert=True,
        ),
    )

    voyager, scan = build_voyager_spacecraft("VoyagerTurnback", scale=0.82)
    voyager.location = (-0.1, 0.0, -0.35)

    add_area_light("BackSunLight", (2.0, 9.0, 2.2), (0.0, 0.0, 0.0), energy=2200.0, size=1.4, color=(1.0, 0.88, 0.62))
    add_area_light("FrontSubtle", (-3.5, -6.0, -1.5), (0.0, 0.0, 0.0), energy=260.0, size=3.8, color=(0.45, 0.68, 1.0))

    cam, _ = setup_camera(fov_deg=38.0, target_loc=(0.15, 0.5, 0.1))
    cam.location = (-2.1, -7.2, -0.45)
    cam.keyframe_insert(data_path="location", frame=1)
    cam.location = (-1.3, -6.7, -0.15)
    cam.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)

    voyager.rotation_euler = Euler((math.radians(16.0), math.radians(-12.0), math.radians(-24.0)), "XYZ")
    voyager.keyframe_insert(data_path="rotation_euler", frame=1)
    voyager.rotation_euler = Euler((math.radians(24.0), math.radians(16.0), math.radians(38.0)), "XYZ")
    voyager.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)

    scan.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    scan.keyframe_insert(data_path="rotation_euler", frame=1)
    scan.rotation_euler = Euler((math.radians(20.0), math.radians(0.0), math.radians(50.0)), "XYZ")
    scan.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)


def shot_dot() -> None:
    # Transparent RGBA foreground render: golden diagonal sunbeam + delicate glowing 3D pale blue Earth mote.
    if not TRANSPARENT:
        set_space_world((0.002, 0.004, 0.01, 1.0))

    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.24, 0.3, -0.12))
    beam = bpy.context.active_object
    beam.scale = (1.35, 11.0, 1.0)
    beam.rotation_euler = Euler((math.radians(88.0), math.radians(-26.0), 0.0), "XYZ")

    beam_mat = bpy.data.materials.new("SunbeamMat")
    beam_mat.use_nodes = True
    nt = beam_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.78, 0.34, 1.0)
    em.inputs["Strength"].default_value = 0.42

    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "B_SPLINE"
    e0 = ramp.color_ramp.elements[0]
    e0.position = 0.08
    e0.color = (0.0, 0.0, 0.0, 1.0)
    e1 = ramp.color_ramp.elements[1]
    e1.position = 0.5
    e1.color = (0.30, 0.30, 0.30, 1.0)
    e2 = ramp.color_ramp.elements.new(0.92)
    e2.color = (0.0, 0.0, 0.0, 1.0)

    nt.links.new(coord.outputs["UV"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    if hasattr(beam_mat, "surface_render_method"):
        beam_mat.surface_render_method = "BLENDED"
    assign_mat(beam, beam_mat)

    # Delicate radiant Pale Blue Dot sphere + smooth sapphire atmospheric aura
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=0.036, location=(0.18, -0.35, -0.12))
    earth = bpy.context.active_object
    smooth_mesh(earth)
    assign_mat(
        earth,
        make_pbr_mat(
            "PaleBlueDotCore",
            (0.18, 0.56, 1.0, 1.0),
            metallic=0.0,
            roughness=0.25,
            emission_color=(0.20, 0.60, 1.0, 1.0),
            emission_strength=1.7,
        ),
    )

    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=0.14, location=(0.18, -0.35, -0.12))
    atmo = bpy.context.active_object
    smooth_mesh(atmo)
    assign_mat(
        atmo,
        make_radial_glow_mat(
            "PaleBlueDotAtmo",
            color=(0.24, 0.64, 1.0, 1.0),
            strength=2.2,
            peak_alpha=0.52,
            edge_softness=0.5,
            invert=True,
        ),
    )

    add_area_light("DotBeamLight", (-2.0, -3.0, 2.0), (0.18, -0.35, -0.12), energy=220.0, size=2.0, color=(0.8, 0.9, 1.0))

    cam, _ = setup_camera(fov_deg=34.0, target_loc=(0.18, -0.35, -0.12))
    cam.location = (-0.08, -5.5, 0.0)
    cam.keyframe_insert(data_path="location", frame=1)
    cam.location = (-0.04, -4.95, 0.02)
    cam.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)


def shot_heliopause() -> None:
    set_space_world((0.002, 0.005, 0.013, 1.0))
    add_starfield(seed_offset=67, count=230)

    # Smooth translucent cyan/indigo heliopause shockwave shell
    bpy.ops.mesh.primitive_uv_sphere_add(segments=72, ring_count=40, radius=4.8, location=(-3.9, 1.4, -0.2))
    shell = bpy.context.active_object
    smooth_mesh(shell)
    shell.scale = (1.15, 0.95, 1.35)

    assign_mat(
        shell,
        make_radial_glow_mat(
            "HeliopauseShell",
            color=(0.18, 0.72, 1.0, 1.0),
            strength=2.4,
            peak_alpha=0.52,
            edge_softness=0.38,
            invert=False,
        ),
    )

    voyager, _ = build_voyager_spacecraft("VoyagerInterstellar", scale=0.54)

    # Expanding 23-watt radio pulse torus rings radiating back toward Earth
    pulse_mat = make_pbr_mat(
        "RadioPulse",
        (0.98, 0.74, 0.24, 1.0),
        emission_color=(0.98, 0.76, 0.28, 1.0),
        emission_strength=3.4,
        alpha=0.65,
    )
    pulses = []
    for _ in range(3):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=48,
            minor_segments=12,
            major_radius=0.5,
            minor_radius=0.022,
            location=(0.0, 0.0, 0.0),
            rotation=(0.0, math.radians(90.0), 0.0),
        )
        ring = bpy.context.active_object
        smooth_mesh(ring)
        assign_mat(ring, pulse_mat)
        pulses.append(ring)

    add_area_light("CyanRim", (-4.5, -3.5, 2.5), (0.5, 0.0, 0.0), energy=680.0, size=3.4, color=(0.25, 0.78, 1.0))
    add_area_light("WarmDish", (4.5, -4.5, 2.0), (0.5, 0.0, 0.0), energy=480.0, size=2.6, color=(1.0, 0.88, 0.65))

    cam, _ = setup_camera(fov_deg=38.0, target_loc=(0.25, 0.0, 0.0))
    cam.location = (0.0, -8.8, 0.55)
    cam.keyframe_insert(data_path="location", frame=1)
    cam.location = (0.85, -8.1, 0.35)
    cam.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)

    voyager.location = (-0.55, 0.0, 0.0)
    voyager.rotation_euler = Euler((math.radians(18.0), math.radians(-80.0), math.radians(12.0)), "XYZ")
    voyager.keyframe_insert(data_path="location", frame=1)
    voyager.location = (1.35, 0.0, 0.0)
    voyager.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)

    for idx, ring in enumerate(pulses):
        for frame in range(1, TOTAL_FRAMES + 1, max(1, TOTAL_FRAMES // 12)):
            p = ((frame - 1) / max(1, TOTAL_FRAMES - 1) + idx / 3.0) % 1.0
            vx = -0.55 + ((frame - 1) / max(1, TOTAL_FRAMES - 1)) * 1.9
            ring.location = (vx - p * 2.2, 0.0, 0.0)
            s = 0.4 + p * 2.0
            ring.scale = (1.0, s, s)
            ring.keyframe_insert(data_path="location", frame=frame)
            ring.keyframe_insert(data_path="scale", frame=frame)


def shot_golden() -> None:
    set_space_world((0.003, 0.004, 0.01, 1.0))
    add_starfield(seed_offset=89, count=210)

    gold_mat = make_pbr_mat(
        "GoldenDisc",
        (0.96, 0.72, 0.20, 1.0),
        metallic=0.98,
        roughness=0.18,
        emission_color=(0.75, 0.48, 0.08, 1.0),
        emission_strength=0.06,
    )
    engrave_mat = make_pbr_mat(
        "GoldenEngraving",
        (1.0, 0.88, 0.48, 1.0),
        metallic=0.94,
        roughness=0.11,
        emission_color=(0.95, 0.7, 0.2, 1.0),
        emission_strength=0.18,
    )

    disc_root = bpy.data.objects.new("GoldenRecordRoot", None)
    bpy.context.collection.objects.link(disc_root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1.45, depth=0.08, location=(0, 0, 0))
    disc = bpy.context.active_object
    smooth_mesh(disc)
    disc.parent = disc_root
    assign_mat(disc, gold_mat)

    for r, tube in ((1.44, 0.03), (1.18, 0.013), (0.98, 0.011), (0.78, 0.011), (0.42, 0.016)):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=84, minor_segments=12, major_radius=r, minor_radius=tube, location=(0, 0, 0.042)
        )
        t = bpy.context.active_object
        smooth_mesh(t)
        t.parent = disc_root
        assign_mat(t, engrave_mat if r < 1.4 else gold_mat)

    for idx in range(11):
        ang = idx * (math.tau / 11.0) * 0.85 + 0.3
        length = 0.28 + (idx % 3) * 0.14
        cx = -0.38 + math.cos(ang) * length * 0.5
        cy = -0.32 + math.sin(ang) * length * 0.5
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=12,
            radius=0.009,
            depth=length,
            location=(cx, cy, 0.046),
            rotation=(0.0, math.radians(90.0), ang),
        )
        ray = bpy.context.active_object
        smooth_mesh(ray)
        ray.parent = disc_root
        assign_mat(ray, engrave_mat)

    disc_root.rotation_euler = Euler((math.radians(74.0), math.radians(-8.0), math.radians(-10.0)), "XYZ")

    add_area_light("WarmRim", (4.5, -4.2, 3.2), (0.0, 0.0, 0.0), energy=820.0, size=6.0, color=(1.0, 0.86, 0.52))
    add_area_light("CoolStarFill", (-4.8, -3.5, 1.8), (0.0, 0.0, 0.0), energy=300.0, size=5.5, color=(0.45, 0.68, 1.0))

    cam, _ = setup_camera(fov_deg=38.0, target_loc=(0.0, 0.0, 0.02))
    step = max(1, TOTAL_FRAMES // 12)
    frames = sorted({*range(1, TOTAL_FRAMES + 1, step), 1, TOTAL_FRAMES})
    for frame in frames:
        p = 0.0 if TOTAL_FRAMES <= 1 else (frame - 1) / (TOTAL_FRAMES - 1)
        angle = -0.35 + p * 0.68
        dist = 7.0 - p * 0.65
        cam.location = (math.sin(angle) * dist, -math.cos(angle) * dist, 0.6 - p * 0.25)
        cam.keyframe_insert(data_path="location", frame=frame)


def build() -> None:
    clear_all()
    if SHOT == "saturn":
        shot_saturn()
    elif SHOT == "turnback":
        shot_turnback()
    elif SHOT == "dot":
        shot_dot()
    elif SHOT == "heliopause":
        shot_heliopause()
    elif SHOT == "golden":
        shot_golden()
    else:
        shot_hook()


build()
