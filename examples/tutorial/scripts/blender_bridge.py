"""Headless Blender bridge invoked by `bun run blender <id>`.

Usage:
  blender --background --factory-startup --python-exit-code 1 \
    --python scripts/blender_bridge.py -- --spec spec.json --out-dir frames/ [--frame 1]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Euler, Vector


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Code Motion headless Blender bridge")
    parser.add_argument("--spec", required=True, help="Path to resolved JSON scene spec")
    parser.add_argument("--out-dir", required=True, help="Directory for rendered PNG frames")
    parser.add_argument("--frame", type=int, default=None, help="Optional single frame index to render")
    return parser.parse_args(argv)


def hex_to_rgba(hex_str: str, default: tuple[float, float, float, float] = (0.04, 0.07, 0.13, 1.0)):
    if not isinstance(hex_str, str):
        return default
    raw = hex_str.strip().lstrip("#")
    if len(raw) == 6:
        r = int(raw[0:2], 16) / 255.0
        g = int(raw[2:4], 16) / 255.0
        b = int(raw[4:6], 16) / 255.0
        return (r, g, b, 1.0)
    return default


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def select_render_engine(scene: bpy.types.Scene, engine_name: str, samples: int, seed: int) -> None:
    available = {item.identifier for item in scene.render.bl_rna.properties["engine"].enum_items}
    if engine_name == "cycles" and "CYCLES" in available:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = max(1, int(samples))
        scene.cycles.seed = int(seed)
        scene.cycles.use_denoising = True
    else:
        if "BLENDER_EEVEE_NEXT" in available:
            scene.render.engine = "BLENDER_EEVEE_NEXT"
        elif "BLENDER_EEVEE" in available:
            scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene, "eevee"):
            if hasattr(scene.eevee, "taa_render_samples"):
                scene.eevee.taa_render_samples = max(1, int(samples))
            if hasattr(scene.eevee, "taa_samples"):
                scene.eevee.taa_samples = max(1, int(samples))


def configure_render(scene: bpy.types.Scene, spec: dict, out_dir: str) -> int:
    width = int(spec.get("width", 1280))
    height = int(spec.get("height", 720))
    fps = max(1, int(round(float(spec.get("fps", 60)))))
    duration = max(0.05, float(spec.get("duration", 4.0)))
    total_frames = max(1, int(round(duration * fps)))
    transparent = bool(spec.get("transparent", False))
    engine = str(spec.get("engine", "eevee")).lower()
    samples = int(spec.get("samples", 64 if engine == "cycles" else 32))
    seed = int(spec.get("seed", 42))

    select_render_engine(scene, engine, samples, seed)

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = total_frames
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.filepath = os.path.join(out_dir, "frame_######.png")

    view_settings = scene.view_settings
    if transparent:
        try:
            view_settings.view_transform = "Standard"
        except Exception:
            pass
    else:
        for candidate in ("AgX", "Filmic", "Standard"):
            try:
                view_settings.view_transform = candidate
                break
            except Exception:
                continue

    return total_frames


def set_world_background(scene: bpy.types.Scene, hex_color: str) -> None:
    if not scene.world:
        scene.world = bpy.data.worlds.new("CodeMotionWorld")
    world = scene.world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = hex_to_rgba(hex_color)
        bg.inputs[1].default_value = 1.0


def set_principled_material(obj: bpy.types.Object, name: str, color: tuple, metallic: float = 0.35, roughness: float = 0.25) -> None:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def import_asset(asset_path: str) -> list[bpy.types.Object]:
    before = set(bpy.data.objects)
    ext = os.path.splitext(asset_path)[1].lower()
    if ext in (".glb", ".gltf"):
        if hasattr(bpy.ops.wm, "gltf_import"):
            bpy.ops.wm.gltf_import(filepath=asset_path)
        else:
            bpy.ops.import_scene.gltf(filepath=asset_path)
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=asset_path)
        else:
            bpy.ops.import_scene.obj(filepath=asset_path)
    elif ext == ".stl":
        if hasattr(bpy.ops.wm, "stl_import"):
            bpy.ops.wm.stl_import(filepath=asset_path)
        else:
            bpy.ops.import_mesh.stl(filepath=asset_path)
    elif ext == ".svg":
        bpy.ops.import_curve.svg(filepath=asset_path)
    else:
        raise ValueError(f"Unsupported 3D asset extension: {ext}")
    return [obj for obj in bpy.data.objects if obj not in before]


def add_studio_lighting(accent_rgba: tuple[float, float, float, float]) -> None:
    lights = [
        ("KeyLight", (4.0, -3.5, 4.5), 420.0, 2.5, (1.0, 0.98, 0.95)),
        ("FillLight", (-4.5, -2.0, 2.2), 180.0, 3.0, (0.78, 0.88, 1.0)),
        ("RimLight", (0.0, 4.2, 3.2), 320.0, 1.8, accent_rgba[:3]),
    ]
    for name, loc, energy, size, color in lights:
        light_data = bpy.data.lights.new(name=name, type="AREA")
        light_data.energy = energy
        light_data.size = size
        light_data.color = color
        light_obj = bpy.data.objects.new(name=name, object_data=light_data)
        light_obj.location = loc
        direction = Vector((0.0, 0.0, 0.0)) - Vector(loc)
        light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(light_obj)


def setup_camera_track(target_pos: tuple[float, float, float], fov_deg: float = 38.0) -> tuple[bpy.types.Object, bpy.types.Object]:
    target = bpy.data.objects.new("CameraTarget", None)
    target.location = target_pos
    bpy.context.collection.objects.link(target)

    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens_unit = "FOV"
    cam_data.angle = math.radians(fov_deg)
    cam_obj = bpy.data.objects.new("MainCamera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    return cam_obj, target


def build_product_turntable(scene: bpy.types.Scene, spec: dict, total_frames: int) -> None:
    clear_scene()
    params = spec.get("params") if isinstance(spec.get("params"), dict) else {}
    cam_cfg = spec.get("camera") if isinstance(spec.get("camera"), dict) else {}
    accent = hex_to_rgba(str(params.get("accentColor", "#38bdf8")), (0.22, 0.74, 0.97, 1.0))

    if not spec.get("transparent", False):
        set_world_background(scene, str(spec.get("background", "#0b1120")))

    add_studio_lighting(accent)

    asset_path = spec.get("asset")
    if isinstance(asset_path, str) and asset_path:
        objs = import_asset(asset_path)
        pivot = bpy.data.objects.new("TurntablePivot", None)
        bpy.context.collection.objects.link(pivot)
        for obj in objs:
            if obj.parent is None:
                obj.parent = pivot
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.4, location=(0.0, 0.0, 0.0))
        hero = bpy.context.active_object
        hero.name = "HeroProduct"
        bevel = hero.modifiers.new(name="Bevel", type="BEVEL")
        bevel.width = 0.14
        bevel.segments = 4
        set_principled_material(hero, "HeroMat", (0.12, 0.16, 0.24, 1.0), metallic=0.65, roughness=0.22)
        pivot = hero

    radius = float(cam_cfg.get("radius", 4.2))
    elev_rad = math.radians(float(cam_cfg.get("elevationDeg", 18.0)))
    turns = float(cam_cfg.get("orbitTurns", 0.5))
    fov = float(cam_cfg.get("fov", 38.0))
    cam_obj, _ = setup_camera_track((0.0, 0.0, 0.0), fov_deg=fov)

    orbit_pivot = bpy.data.objects.new("CameraOrbitPivot", None)
    orbit_pivot.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(orbit_pivot)
    cam_obj.parent = orbit_pivot
    cam_obj.location = (0.0, -radius * math.cos(elev_rad), math.sin(elev_rad) * radius)

    key_frames = (1,) if total_frames <= 1 else (1, total_frames)
    for frame in key_frames:
        progress = 0.0 if total_frames <= 1 else (frame - 1) / (total_frames - 1)
        orbit_pivot.rotation_euler = Euler((0.0, 0.0, progress * math.tau * turns), "XYZ")
        orbit_pivot.keyframe_insert(data_path="rotation_euler", frame=frame)
        pivot.rotation_euler = Euler((0.0, 0.0, progress * math.tau * 0.25), "XYZ")
        pivot.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_hero_orbit(scene: bpy.types.Scene, spec: dict, total_frames: int) -> None:
    clear_scene()
    params = spec.get("params") if isinstance(spec.get("params"), dict) else {}
    cam_cfg = spec.get("camera") if isinstance(spec.get("camera"), dict) else {}
    accent = hex_to_rgba(str(params.get("accentColor", "#22d3ee")), (0.13, 0.83, 0.93, 1.0))

    if not spec.get("transparent", False):
        set_world_background(scene, str(spec.get("background", "#070b14")))
    add_studio_lighting(accent)

    asset_path = spec.get("asset")
    if isinstance(asset_path, str) and asset_path:
        import_asset(asset_path)
    else:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.95, location=(0.0, 0.0, 0.0))
        core = bpy.context.active_object
        set_principled_material(core, "CoreMat", accent, metallic=0.85, roughness=0.15)

    start_pos = tuple(cam_cfg.get("from", [-3.5, -4.5, 2.2]))
    end_pos = tuple(cam_cfg.get("to", [1.8, -2.6, 0.9]))
    target_pos = tuple(cam_cfg.get("target", [0.0, 0.0, 0.0]))
    fov = float(cam_cfg.get("fov", 42.0))
    cam_obj, _ = setup_camera_track(target_pos, fov_deg=fov)

    cam_obj.location = start_pos
    cam_obj.keyframe_insert(data_path="location", frame=1)
    cam_obj.location = end_pos
    cam_obj.keyframe_insert(data_path="location", frame=total_frames)


def build_logo_extrude(scene: bpy.types.Scene, spec: dict, total_frames: int) -> None:
    clear_scene()
    params = spec.get("params") if isinstance(spec.get("params"), dict) else {}
    cam_cfg = spec.get("camera") if isinstance(spec.get("camera"), dict) else {}
    accent = hex_to_rgba(str(params.get("accentColor", "#f59e0b")), (0.96, 0.62, 0.04, 1.0))

    if not spec.get("transparent", False):
        set_world_background(scene, str(spec.get("background", "#090d16")))
    add_studio_lighting(accent)

    asset_path = spec.get("asset")
    if isinstance(asset_path, str) and asset_path:
        objs = import_asset(asset_path)
        for obj in objs:
            if obj.type == "CURVE":
                obj.data.extrude = float(params.get("extrude", 0.04))
                set_principled_material(obj, "LogoMat", accent, metallic=0.8, roughness=0.2)
    else:
        bpy.ops.object.text_add(location=(0.0, 0.0, 0.0))
        txt = bpy.context.active_object
        txt.data.body = str(params.get("text", "CODE MOTION"))
        txt.data.align_x = "CENTER"
        txt.data.align_y = "CENTER"
        txt.data.extrude = float(params.get("extrude", 0.14))
        txt.data.bevel_depth = 0.02
        txt.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), "XYZ")
        set_principled_material(txt, "TextMat", accent, metallic=0.75, roughness=0.2)

    cam_obj, _ = setup_camera_track((0.0, 0.0, 0.0), fov_deg=float(cam_cfg.get("fov", 36.0)))
    cam_obj.location = tuple(cam_cfg.get("from", [-2.4, -5.2, 1.1]))
    cam_obj.keyframe_insert(data_path="location", frame=1)
    cam_obj.location = tuple(cam_cfg.get("to", [0.8, -4.0, 0.3]))
    cam_obj.keyframe_insert(data_path="location", frame=total_frames)


def run_user_script(script_path: str, spec: dict) -> None:
    os.environ["CODE_MOTION_SPEC"] = json.dumps(spec)
    with open(script_path, "r", encoding="utf-8") as handle:
        code = handle.read()
    exec(compile(code, script_path, "exec"), {"__name__": "__main__", "CODE_MOTION_SPEC": spec, "bpy": bpy})


def main() -> None:
    args = parse_args()
    with open(args.spec, "r", encoding="utf-8") as handle:
        spec = json.load(handle)

    os.makedirs(args.out_dir, exist_ok=True)
    scene = bpy.context.scene
    total_frames = configure_render(scene, spec, args.out_dir)

    if not spec.get("blendFile"):
        preset = str(spec.get("preset", "product-turntable")).lower()
        if preset == "hero-orbit":
            build_hero_orbit(scene, spec, total_frames)
        elif preset == "logo-extrude":
            build_logo_extrude(scene, spec, total_frames)
        elif preset != "custom":
            build_product_turntable(scene, spec, total_frames)

    user_script = spec.get("script")
    if isinstance(user_script, str) and user_script:
        run_user_script(user_script, spec)

    # Re-apply render settings after preset/user script so dimensions & frame range remain exact.
    configure_render(scene, spec, args.out_dir)

    if args.frame is not None:
        target_frame = max(1, min(total_frames, int(args.frame)))
        scene.frame_set(target_frame)
        scene.render.filepath = os.path.join(args.out_dir, f"frame_{target_frame:06d}.png")
        bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main()
