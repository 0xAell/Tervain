using System;
using System.Collections.Generic;
using System.Linq;

namespace Tervain;

internal static class WildernessStopsChecks
{
    public static void Run(Action<bool, string> check)
    {
        int[] seeds = [17392026, 7243, 1, int.MaxValue];
        check(new WildernessJourney(seeds[0]).RoadStops.Length == 0,
            "the free-roam wilderness keeps the story trading stops disabled");
        bool footsteps = true, footprints = true, navigableBerth = true;
        foreach (int seed in seeds)
        {
            var game = new WildernessJourney(seed);
            game.BeginTown();
            var terrain = new WildernessTerrain(seed);
            var stops = game.RoadStops;
            check(stops.Take(3).Select(stop => stop.Id).SequenceEqual(new[] { "alderreach", "larkspur", "kilnwatch" }),
                $"seed {seed} places the three distinct trading stops");
            check(ReferenceEquals(stops, game.RoadStops), $"seed {seed} caches the same stop layout");
            foreach (var stop in stops.Take(3))
            {
                var road = Cells(stop.Road).ToArray();
                footsteps &= road.Length > 10 && road[0] == new HexCoordinates(0, 0) &&
                    road[^1].DistanceTo(stop.Market) == 1 && terrain.Get(road[^1]).Buildable &&
                    road.All(hex => terrain.Get(hex).Walkable && !game.RoadSolid(hex) &&
                        game.RoadReserved(hex) && game.RoadResource(hex, terrain.Get(hex).Resource) == 0) &&
                    road.Zip(road.Skip(1)).All(pair => pair.First.DistanceTo(pair.Second) == 1);
                var occupied = new HashSet<HexCoordinates> { stop.Market };
                footprints &= game.RoadSolid(stop.Market);
                foreach (var prop in stop.Props)
                {
                    var cells = Cells(prop.Footprint).ToArray();
                    footprints &= cells[0] == new HexCoordinates(prop.Q, prop.R) &&
                        cells.All(hex => occupied.Add(hex) && game.RoadSolid(hex) && terrain.Get(hex).Buildable) &&
                        cells.All(hex => Math.Abs(terrain.Get(hex).Height - terrain.Get(cells[0]).Height) <= .35f);
                }
                if (stop.Kind == "quay")
                {
                    navigableBerth &= stop.BerthQ.HasValue && stop.BerthR.HasValue && stop.WaterQ.HasValue && stop.WaterR.HasValue && game.RoadLaunch.HasValue;
                    if (!navigableBerth) continue;
                    var berth = new HexCoordinates(stop.BerthQ.Value, stop.BerthR.Value);
                    var wet = new HexCoordinates(stop.WaterQ.Value, stop.WaterR.Value);
                    navigableBerth &= berth.DistanceTo(wet) == 1 && berth != stop.Unloading &&
                        terrain.Get(berth).Buildable && !game.RoadSolid(berth) &&
                        game.RoadReserved(berth) && game.RoadReserved(wet) &&
                        CanSail(terrain, game.RoadLaunch.Value, wet);
                }
            }
        }
        check(footsteps, "cleared settlement roads lead to dry, unoccupied market approaches through neighboring walkable hexes");
        check(footprints, "all rotated building footprints sit on dry, stable ground without overlap");
        check(navigableBerth, "Alderreach’s open landing is connected to Greybank’s launch at vessel depth");

        var original = new WildernessJourney(seeds[0]);
        original.BeginTown();
        var market = original.RoadStops[1].Market;
        var save = original.Save();
        string legacyBuilding = $$"""{"q":{{market.X}},"r":{{market.Z}},"kind":"campfire"}""";
        var restored = WildernessJourney.Load(save.Replace("\"placements\":[]", "\"placements\":[" + legacyBuilding + "]"));
        check(restored is not null && restored.State().Placements.Any(place => place.Q == market.X && place.R == market.Z)
            && restored.RoadStopFor("larkspur").Market != market,
            "a legacy camp at the chosen market survives migration and the town resolves around it");
    }

    static IEnumerable<HexCoordinates> Cells(int[] coordinates)
    {
        for (int i = 0; i < coordinates.Length; i += 2)
            yield return new(coordinates[i], coordinates[i + 1]);
    }

    static bool CanSail(WildernessTerrain terrain, HexCoordinates launch, HexCoordinates arrival)
    {
        var queue = new Queue<HexCoordinates>();
        var seen = new HashSet<HexCoordinates>();
        bool Water(HexCoordinates hex) => terrain.Get(hex) is { Biome: WildernessTerrain.DeepWater or WildernessTerrain.Shallows, Height: < -.055f };
        var wet = launch.ImmediateNeighbors().Where(Water).OrderBy(hex => terrain.Get(hex).Height).FirstOrDefault();
        if (!Water(wet)) return false;
        seen.Add(wet);
        queue.Enqueue(wet);
        while (queue.TryDequeue(out var at))
        {
            if (at == arrival) return true;
            foreach (var hex in at.ImmediateNeighbors())
                if (hex.DistanceTo(launch) < 90 && Water(hex) && seen.Add(hex)) queue.Enqueue(hex);
        }
        return false;
    }
}
