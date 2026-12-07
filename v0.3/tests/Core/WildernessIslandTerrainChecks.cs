using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace Tervain;

internal static class WildernessIslandTerrainChecks
{
    internal static void Run(Action<bool, string> check)
    {
        check(new WildernessJourney(17392026).OffshoreIslands.Length == 0,
            "the story-only island route leaves free-roam terrain alone");
        foreach (int seed in new[] { 17392026, 7243, 7, 20261207, -99999, 1389755523, 1760807926, 2065963463, 660522674, 1227410935 })
        {
            var game = new WildernessJourney(seed);
            game.BeginTown();
            var beaconfall = game.RoadStopFor("beaconfall");
            var previous = new HexCoordinates(beaconfall.WaterQ.Value, beaconfall.WaterR.Value);
            var terminal = game.RoadWaterCourse[^1];
            var original = new WildernessTerrain(seed);
            var terrain = new WildernessTerrain(seed);
            terrain.CreateOffshore(terminal, previous);
            var islands = game.OffshoreIslands;
            check(islands.Select(island => island.Id).SequenceEqual(new[] { "gullrest", "tidevault" }),
                $"seed {seed} lays out one refuge and one archive in order");
            if (islands.Length != 2) continue;
            check(islands[0].Landmark.DistanceTo(islands[1].Landmark) >= 22 &&
                islands.All(island => Math.Sign(island.R) == Math.Sign(terminal.Z) &&
                    Math.Abs(island.R) is >= 935 and <= 1007 &&
                    island.Landmark.Center().X is (< -35 or > 68)) &&
                game.RoadWaterCourse.All(hex => terrain.Get(hex) == original.Get(hex)),
                $"seed {seed} puts separate islands off the correct coast and preserves the old chart");
            check(terrain.Get(islands[0].Landmark).Biome == WildernessTerrain.Meadow &&
                terrain.Get(islands[1].Landmark).Biome == WildernessTerrain.Highland,
                $"seed {seed} differentiates the grass refuge from the archive headland");
            foreach (var island in islands)
            {
                var trail = island.Approach.Chunk(2).Select(pair => new HexCoordinates(pair[0], pair[1])).ToArray();
                check(island.Landmark.DistanceTo(island.Evidence) is >= 3 and <= 5 &&
                    trail[0] == island.Berth && trail[^1] == island.Evidence && trail.Contains(island.Landmark) &&
                    terrain.Get(island.Berth).Height is >= 0 and <= .32f &&
                    trail.All(hex => terrain.Get(hex) is { Buildable: true, Resource: 0 } && game.OffshoreReserved(hex)) &&
                    trail.Zip(trail.Skip(1)).All(edge => edge.First.DistanceTo(edge.Second) == 1 &&
                        Math.Abs(terrain.Get(edge.First).Height - terrain.Get(edge.Second).Height) <= .301f),
                    $"seed {seed} keeps {island.Name}’s two fixtures walkable from a graded, clear landing");
                int leg = WaterDistance(terrain, previous, island.Water);
                check(island.Berth.DistanceTo(island.Water) == 1 && game.OffshoreReserved(island.Water) &&
                    leg > 0 && leg <= (island.Id == "gullrest" ? 116 : 60),
                    $"seed {seed} reaches {island.Name}’s marked berth on a practical vessel-depth leg");
                previous = island.Water;
            }
            var restored = WildernessJourney.Load(game.Save());
            check(restored is not null && restored.OffshoreIslands.Select(island => island.Landmark)
                .SequenceEqual(islands.Select(island => island.Landmark)),
                $"seed {seed} restores exact seeded island positions from a normal save");
        }
        RecoverLegacyWaterSave(check);
    }

    static void RecoverLegacyWaterSave(Action<bool, string> check)
    {
        var original = new WildernessJourney(17392026);
        original.BeginTown();
        var site = original.OffshoreIslands[0];
        var point = site.Landmark.Center();
        var data = JsonSerializer.Deserialize(original.Save(), WildernessJson.Default.WildernessSave) with
        {
            X = point.X, Z = point.Y, CartX = point.X, CartZ = point.Y, Cargo = [2, 1, 0], Offshore = null,
            Vessel = new(true, "ship", 0, 0, 0, 0, 0, 0, null, null, null, null, 0, null, 0),
        };
        data = data with { Town = data.Town with { Charter = true, Plans = true, Animals = 3, Labor = 12, Delivered = [1, 1, 1, 1] } };
        var restored = WildernessJourney.Load(JsonSerializer.Serialize(data, WildernessJson.Default.WildernessSave));
        var state = restored?.State();
        check(state is { Voyage.Form: "ship", Interior: not null } && state.Cargo.Take(2).SequenceEqual(new[] { 2, 1 }) &&
            new HexCoordinates(state.Q, state.R) != site.Landmark,
            "a pre-island save on the new coastline recovers the ship and its cargo to nearby water");
    }

    static int WaterDistance(WildernessTerrain terrain, HexCoordinates start, HexCoordinates goal)
    {
        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates hex)
        {
            foreach (var next in hex.ImmediateNeighbors())
                if (terrain.Get(next) is { Biome: WildernessTerrain.Shallows or WildernessTerrain.DeepWater, Height: < -.055f })
                    yield return new() { Value = next, Distance = 1 };
        }
        var route = PathFinder<HexCoordinates>.ShortestPathToTarget(start, goal, hex => hex.DistanceTo(goal), Edges,
            hex => hex != goal, new(), maxNodes: 5000, returnPathToClosestNode: false);
        return route?.Count - 1 ?? -1;
    }
}
