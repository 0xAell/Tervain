using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

internal static class WildernessTerrainChecks
{
    public static void Run(Action<bool, string> check)
    {
        const int seed = 7243;
        // Reference samples from the pinned Rust sampler with the original gradient constants.
        check(Math.Abs(new BitCraftOpenSimplex(seed).Evaluate(.5, -.8) + .567011114920610) < 1e-12 &&
            Math.Abs(new BitCraftOpenSimplex(-seed).Evaluate(2048.01, -32.3) - .592103199838607) < 1e-12 &&
            Math.Abs(new BitCraftOpenSimplex(123456789).Evaluate(-103.75, 55.13) - .595552122474733) < 1e-12,
            "the BitCraft noise port agrees with upstream two-dimensional samples");
        var terrain = new WildernessTerrain(seed);
        var regenerated = new WildernessTerrain(seed);
        var otherSeed = new WildernessTerrain(-seed);
        var origin = new HexCoordinates(0, 0);
        var caravanStart = new HexCoordinates(1, 0);
        check(terrain.Get(origin) is { Buildable: true, Resource: 0 } &&
            terrain.Get(caravanStart) is { Buildable: true, Resource: 0 },
            "the wilderness starts with usable ground for the traveler and caravan");
        check(terrain.Get(new(-3, 1)).Resource == WildernessTerrain.Timber &&
            terrain.Get(new(-1, -3)).Resource == WildernessTerrain.Stone &&
            terrain.Get(new(0, 3)).Resource == WildernessTerrain.Reeds,
            "the first meadow has reachable wood, stone and reeds");
        check(WildernessTerrain.Contains(new(-WildernessTerrain.Radius, 0)) &&
            !WildernessTerrain.Contains(new(WildernessTerrain.Radius, 1)) &&
            terrain.Get(new(int.MinValue, int.MaxValue)) is { Biome: WildernessTerrain.Void, Walkable: false },
            "the map has a finite axial boundary and handles extreme coordinates");

        var samples = Enumerable.Range(-38, 77)
            .Select(i => new HexCoordinates(i * 23, -i * 11 - 16)).ToArray();
        var heights = samples.Select(terrain.Get).ToArray();
        for (int i = -200; i <= 200; i++) terrain.Get(new(i * 4, i * 2));
        check(heights.SequenceEqual(samples.Select(terrain.Get)) &&
            heights.Reverse().SequenceEqual(samples.Reverse().Select(regenerated.Get)),
            "a seeded hex remains identical after cache eviction and out-of-order generation");
        check(samples.Select(otherSeed.Get).Zip(heights).Any(pair => Math.Abs(pair.First.Height - pair.Second.Height) > .3f),
            "different wilderness seeds change terrain elevation");

        var reachable = new HashSet<HexCoordinates> { origin };
        var queue = new Queue<HexCoordinates>();
        queue.Enqueue(origin);
        bool crossedInShallows = false;
        bool resourcesSpaced = true;
        while (queue.TryDequeue(out var current))
        {
            var cell = terrain.Get(current);
            crossedInShallows |= cell.Biome == WildernessTerrain.Shallows && !cell.Buildable;
            foreach (var next in current.ImmediateNeighbors())
            {
                if (origin.DistanceTo(next) > 72) continue;
                var nextCell = terrain.Get(next);
                if (cell.Resource > 0 && nextCell.Resource > 0) resourcesSpaced = false;
                if (nextCell.Walkable && reachable.Add(next)) queue.Enqueue(next);
            }
        }
        check(crossedInShallows && reachable.Contains(HexCoordinates.FromPosition(new Vector2(34, 4))) &&
            reachable.Contains(HexCoordinates.FromPosition(new Vector2(-41, -36))) && reachable.Count > 12_000,
            "the wilderness has reachable highlands and a shallow crossing to the far bank");
        check(terrain.Get(HexCoordinates.FromPosition(new Vector2(65, -43))) is
            { Biome: WildernessTerrain.DeepWater, Walkable: false, Buildable: false },
            "the inland mere holds deep water with separate shoreline and wading rules");
        check(resourcesSpaced, "resource footprints stay separated across generated chunk boundaries");
    }
}
