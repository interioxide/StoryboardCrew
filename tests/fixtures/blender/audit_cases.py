"""Builds small scenes, one per mistake, runs studio.audit() on each and prints one JSON line.

Run: blender --background --factory-startup --python-expr "import sys; sys.path.insert(0, '<assets/blender>')" --python this.py
"""
import json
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
    return name, {"errors": r["errors"], "warnings": r["warnings"]}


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


def filler():
    studio.add_human_figure("Hero", loc=(0, 0, 0))
    for i in range(6):
        studio.add_vessel(f"Amph{i}", (-1.5 + i * 0.6, 1.5, 0), scale=0.6)
    studio.story("hero", shows=["Hero"])


cases = dict(run(n, f) for n, f in [
    ("good", good), ("floating_prop", floating_prop), ("sunk_character", sunk_character),
    ("floating_character", floating_character), ("inside_solid", inside_solid), ("in_open_tub", in_open_tub),
    ("off_frame", off_frame), ("no_story", no_story), ("unknown_show", unknown_show), ("filler", filler),
])
print("AUDIT_CASES " + json.dumps(cases))
