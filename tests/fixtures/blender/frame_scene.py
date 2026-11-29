import studio
args = studio.parse_args()
studio.reset_scene(frames=args.frames, fps=args.fps, engine=args.engine, samples=args.samples)
studio.setup_world(mood="studio")
studio.add_ground()
studio.add_camera((0, -6, 1.5), (0, -6, 1.5), (0, 0, 1.0), (0, 0, 1.0), frames=args.frames, lens=40)
studio.add_human_figure("Hero", loc=(0, 0, 0))
studio.story("frame", shows=["Hero"])
studio.render_scene(args.out, args.still)
