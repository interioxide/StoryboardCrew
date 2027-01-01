# Design

- **Own block, not a parts model.** `scene3d.model` describes rigid parts joined at points, with values from a fact sheet. Here the subject is water changing shape in one passage, so a parts model adds work and shows nothing.
- **One passage.** The bowl, bend, down leg and drain are one run of rings from rim to sewer. The glaze, the cut wall, the water and the path of the waste all come from those rings, so they always fit each other.
- **Sizes.** The bend is 58 mm across and the resting water stands 50 mm above its dip, both from the sourced range for cistern toilets (50-64 mm, 50 mm seal). A test holds them.
- **Stages, not physics.** Each stage is a set of numbers (levels, where the full column starts and ends, flow). Moving between them is eased. A fluid solver would be slow on a CPU and hard to time to words.
- **Continuity.** Flow and camera drift run on the video's clock, and each scene opens in the stage the one before ended in, which validation checks.
