"""Builds small scenes, one per mistake, runs studio.audit() on each and prints one JSON line.

Run: blender --background --factory-startup --python-expr "import sys; sys.path.insert(0, '<assets/blender>')" --python this.py
"""
import json
import bpy
import studio


def base():
    studio.reset_scene(frames=30, fps=30, engine="eevee", samples=4)
    studio.setup_world(mood="studio")
    studio.add_ground()
    studio.add_camera((0, -6, 1.5), (0, -6, 1.5), (0, 0, 1.0), (0, 0, 1.0), frames=30, lens=40)


def run(name, build):
    base()
    build()
    r = studio.audit(name=name)
    probe = bpy.context.scene.get("probe")
    return name, {"errors": r["errors"], "warnings": r["warnings"], "probe": probe.to_dict() if probe else None}


def good():
    m = studio.make_pbr_material("Wood", "#7A5A3A")
    table = studio.add_box("Table", (0.8, 0, 0.45), (0.4, 0.3, 0.45), m)
    p = studio.add_human_figure("Hero", loc=(-0.3, 0, 0), stand_on=0.0)
    coin = studio.add_coin("Coin", (0, 0, 0))
    studio.hold(p, coin, at="nose")
    jug = studio.add_vessel("Jug", (0.8, 0, 0), scale=0.5)
    studio.place_on(jug, table)
    studio.add_steam_plume("Steam", (0.8, 0, 1.3), frames=30)
    studio.story("hero sniffs a coin", shows=["Hero", "Coin", "Jug"])


def floating_prop():
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    studio.add_coin("Coin", (0.6, 0, 1.1), rot=(0, 0, 0))
    studio.story("coin", shows=["Hero", "Coin"])


def sunk_character():
    studio.add_human_figure("Hero", loc=(0, 0, -0.3))
    studio.story("sunk", shows=["Hero"])


def floating_character():
    studio.add_human_figure("Hero", loc=(0, 0, 0.4))
    studio.story("float", shows=["Hero"])


def inside_solid():
    m = studio.make_pbr_material("Block", "#B8A040")
    studio.add_box("Block", (0, 0, 0.35), (0.6, 0.5, 0.35), m)
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    studio.story("block", shows=["Hero"])


def in_open_tub():
    tub = studio.add_tub("Tub", (0, 0, 0), inner_w=0.9, inner_d=0.8, depth=0.45)
    studio.add_human_figure("Hero", loc=(0, 0, 0), stand_on=tub, pose="stomping")
    studio.story("stomp", shows=["Hero", "Tub"])


def off_frame():
    studio.add_human_figure("Hero", loc=(3.2, 0, 0))
    studio.story("edge", shows=["Hero"])


def no_story():
    studio.add_human_figure("Hero", loc=(0, 0, 0))


def unknown_show():
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    studio.story("x", shows=["Hero", "Ghost"])


def embedded_bowl():
    m = studio.make_pbr_material("Bronze", "#6B4E2E", metallic=0.8)
    studio.add_cylinder("Stand", (1.0, 0, 0.42), 0.18, 0.84, m, 20)
    studio.add_vessel("Bowl", (1.0, 0, 0.72), scale=1.0, kind="bowl")
    studio.add_human_figure("Hero", loc=(-0.3, 0, 0))
    studio.story("brazier", shows=["Hero", "Bowl"])


def on_shelf():
    m = studio.make_pbr_material("Wood", "#5C3C24")
    shelf = studio.add_box("Shelf", (0.9, 0.5, 1.85), (0.5, 0.18, 0.04), m)
    jar = studio.add_vessel("ShelfJar", (0.9, 0.5, 0), scale=0.5)
    studio.place_on(jar, shelf)
    studio.add_human_figure("Hero", loc=(-0.3, 0, 0))
    studio.story("shelf", shows=["Hero", "ShelfJar"])


def dolium_in_counter():
    m = studio.make_pbr_material("Counter", "#A63226")
    studio.add_box("CounterBody", (0.6, 0.05, 0.44), (0.6, 0.34, 0.44), m)
    studio.add_box("CounterTop", (0.6, 0.05, 0.91), (0.65, 0.4, 0.035), m)
    stew = studio.make_pbr_material("Stew", "#6E2E14")
    studio.add_dolium("Dolium", (0.6, 0.05, 0.945), stew, radius=0.15)
    studio.add_human_figure("Hero", loc=(-0.5, -0.5, 0))
    studio.story("counter", shows=["Hero", "Dolium"])


def tub_with_liquid():
    liquid = studio.make_water_material("Liquid", color="#D8B850", alpha=0.45)
    tub = studio.add_tub("Tub", (0, 0, 0), inner_w=1.1, inner_d=1.0, depth=0.42, fill_mat=liquid)
    studio.add_human_figure("Hero", loc=(0, 0, 0), stand_on=tub, pose="stomping")
    studio.story("stomp", shows=["Hero", "Tub"])


def building_in_shows():
    m = studio.make_pbr_material("Brick", "#B5623E")
    studio.add_box("Building", (2.2, 2.0, 2.5), (1.5, 1.5, 2.5), m)
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    studio.story("building", shows=["Hero", "Building"])


def waving():
    p = studio.add_human_figure("Hero", loc=(-0.45, 0, 0), pose="waving", expression="happy", frames=30)
    studio.story("outro: follow", shows=["Hero"])
    bpy.context.scene.frame_set(15)
    bpy.context.view_layer.update()
    hand = bpy.data.objects[p["hand_r_name"]].matrix_world.translation.z
    head = bpy.data.objects[p["head_name"]].matrix_world.translation.z
    bpy.context.scene["probe"] = {"hand_above_head": hand > head}


def filler():
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    for i in range(6):
        studio.add_vessel(f"Amph{i}", (-1.5 + i * 0.6, 1.5, 0), scale=0.6)
    studio.story("hero", shows=["Hero"])


cases = dict(run(n, f) for n, f in [
    ("good", good), ("floating_prop", floating_prop), ("sunk_character", sunk_character),
    ("floating_character", floating_character), ("inside_solid", inside_solid), ("in_open_tub", in_open_tub),
    ("off_frame", off_frame), ("no_story", no_story), ("unknown_show", unknown_show), ("filler", filler), ("embedded_bowl", embedded_bowl),
    ("on_shelf", on_shelf), ("dolium_in_counter", dolium_in_counter), ("tub_with_liquid", tub_with_liquid),
    ("building_in_shows", building_in_shows), ("waving", waving),
])
print("AUDIT_CASES " + json.dumps(cases))
