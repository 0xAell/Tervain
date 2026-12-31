# Rehearse movement in Tervain

## Follow a ride on three runtimes

What happens when you pull straight back on the reins at full speed? In the
3D rules a running deer turns. A stationary deer can back up. At the exact
half-turn either direction is equally short. A rounded angle used to send
the C++ deer one way and TypeScript the other.

Use Node 24, a C++20 compiler named `c++`, and a checkout that includes
`v0.0.1198/tools/jillclimb`. From the repository root, run the following.

```sh
node v0.0.1198/tools/jillclimb/engine.mjs --setup
npm run replay:reins -- --preview ../ride.html
```

The first command downloads and checks the [pinned Jillclimb files](../../v0.0.1198/tools/jillclimb/README.md).
Subsequent runs work offline. The preview needs a new filename. Open it in
a browser and compare the reversal with an aim 0.001 radians to either side.
For terminal results alone use `npm run replay:reins`. Node may print an
experimental warning for its built-in TypeScript eraser.

## What runs

[The TypeScript rules](../../src/core/rules/reins.ts) drive the 3D wanderer.
The same code, with types erased, runs in Jillclimb. After a shared two-second
approach it tries six choices at each of 30, 60 and 120 Hz. Each branch
continues from a second checkpoint. The runner compares position, speed,
heading vector, turn and stamina to four decimal places on 5,040 branch frames.
It also checks that the tuning export still matches the rules.

A small [driver](reins.cpp) compiles [the port](../../unreal/Source/Tervain/Private/Rules/TervainRidingRules.cpp)
against the repository's stand-ins. It compares all 7,560 frames including
the approaches. A millimetre of path drift, 0.0001 m/s of speed drift,
0.0001 of heading vector difference, 0.001 rad/s of turn drift or 0.002 of
stamina drift fails the run. The preview samples this data at 30 Hz.

The 120 Hz reversal also exposed a second issue. A speed within a millionth
of the walk cutoff could spend stamina in just one runtime. The two ports
now agree on which side wins a tie. The normal parity tests cover both
boundaries without downloading an interpreter.

This check assumes flat ground and sufficient stamina. Obstacles, slopes,
animation, the isometric controller and an Unreal Engine build are outside
its scope. No save data, engine binaries or snapshots go in Git.

## Walk between the rows in Bellwether Vale

From the same root and with the same verified engine, run `npm run replay:meadow`.
This uses the [contact rules](../../src/isometric/stemWake.ts) of the current
isometric game. Walk into the grain at Rillford and turn. Grass should bend
out from the travelled line, rebound and settle. Changing the camera alone
should have no effect. Jumping, swimming and reduced motion suppress contact.

The simulation approaches a row at the boundary between patches. Walk,
ride, turn, stop, backtrack or jump to a distant position. Each continuation
starts from the same half-second approach, then runs for one second at rest.
The test compares every sampled bend with the native rules at six update
rates. The independent [patch test](../../tests/isometric/meadow.test.ts)
checks the actual grain layout, its drawing budget and the reset path.

`npm run test:jillclimb` at the root also runs the [Tidebound studies](../../v0.0.1198/tools/jillclimb/README.md).
The sandbox stays in the tools directory. The game builds use the same
checked movement equations directly.

### Check the pixels as well as the bent stems

The movement replay works with stems in world coordinates. A separate
check catches rendering errors that those coordinates cannot reveal.
On a local preview of the Vale with Chrome and a GPU available, run
`node tools/verify-cels.mjs http://127.0.0.1:5173/` from the root.
This opens a temporary preview and compares the actual atlas with
individually scaled images in the same browser. It checks straight,
flipped, distorted and partially submerged poses. A single differing
pixel fails the comparison.

A sheet holds many tiny images. Scaling straight into a nonzero position
on that sheet changed which side of a grass blade was sampled. Each size
now scales at the origin first. A sheared blade or a moving reflection
still uses an isolated image to preserve its original sampling coordinates.
The twelve 256 × 256 RGBA sheets use up to 3 MiB of pixel storage.
That figure excludes scratch space, the large sprite cache and browser overhead.
