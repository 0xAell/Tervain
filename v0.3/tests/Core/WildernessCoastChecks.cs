using System;
using System.Linq;

namespace Tervain;

internal static class WildernessCoastChecks
{
    public static void Run(Action<bool, string> check)
    {
        var origin = new HexCoordinates(0, 0);
        string[] harborIds = ["reedgate", "saltcross", "beaconfall"];
        foreach (int seed in new[] { 17392026, 7243, 7, -99999, 660522674, 1227410935 })
        {
            var game = new WildernessJourney(seed);
            game.BeginTown();
            var terrain = new WildernessTerrain(seed);
            var course = game.RoadWaterCourse;
            var first = game.RoadStopFor("alderreach");
            var end = course.LastOrDefault();
            bool Seaworthy(HexCoordinates hex) => terrain.Get(hex) is
                { Biome: WildernessTerrain.Shallows or WildernessTerrain.DeepWater, Height: < -.055f };
            check(course.Length > 850 && course[0] == new HexCoordinates(first.WaterQ.Value, first.WaterR.Value) &&
                course.All(Seaworthy) && course.Zip(course.Skip(1)).All(edge => edge.First.DistanceTo(edge.Second) == 1),
                $"seed {seed} has an uninterrupted course from Alderreach to the sea at actual vessel depth");
            check(end.DistanceTo(origin) > 850 && Enumerable.Range(end.X - 11, 23).All(q => Seaworthy(new(q, end.Z))),
                $"seed {seed} opens onto water wider than the inland channel");

            var harbors = game.RoadStops.Skip(3).ToArray();
            check(harbors.Select(stop => stop.Id).SequenceEqual(harborIds),
                $"seed {seed} publishes Reedgate, Saltcross, and Beaconfall in sailing order");
            if (harbors.Length != harborIds.Length) continue;
            int previous = 0;
            bool landings = true, voyage = true;
            foreach (var stop in harbors)
            {
                var dry = new HexCoordinates(stop.BerthQ.Value, stop.BerthR.Value);
                var wet = new HexCoordinates(stop.WaterQ.Value, stop.WaterR.Value);
                var trail = stop.Road.Chunk(2).Select(pair => new HexCoordinates(pair[0], pair[1])).ToArray();
                int at = Array.IndexOf(course, wet);
                landings &= dry.DistanceTo(wet) == 1 && trail.Length is >= 2 and <= 8 && trail[0] == dry &&
                    trail[^1] == stop.Unloading && stop.Unloading.DistanceTo(stop.Market) == 1 &&
                    trail.All(hex => terrain.Get(hex).Buildable && !game.RoadSolid(hex) && game.RoadReserved(hex)) &&
                    trail.Zip(trail.Skip(1)).All(edge => edge.First.DistanceTo(edge.Second) == 1) &&
                    !game.RoadSolid(wet) && game.RoadReserved(wet);
                voyage &= at - previous > 45;
                previous = at;
            }
            check(landings, $"seed {seed} leaves all freight lanes and adjacent ship berths clear");
            check(voyage && harbors[0].Market.DistanceTo(origin) is >= 75 and <= 162 &&
                harbors[1].Market.DistanceTo(origin) is >= 337 and <= 460 &&
                harbors[2].Market.DistanceTo(origin) >= 795,
                $"seed {seed} places the three serviced stages at distinct expedition distances");

            var restored = WildernessJourney.Load(game.Save());
            check(restored is not null && restored.RoadWaterCourse.SequenceEqual(course) &&
                restored.RoadStops.Select(stop => stop.Market).SequenceEqual(game.RoadStops.Select(stop => stop.Market)),
                $"seed {seed} restores the same harbors and ocean course from a saved journey");
        }
    }
}
