using System;
using System.Linq;
using System.Numerics;
using Tervain;

static class HexChecks
{
    public static void Run(Action<bool, string> check)
    {
        var patch = HexWorld.Patch(92).ToDictionary(tile => tile.Cell);
        var corners = Enumerable.Range(0, 6).Select(i =>
        {
            var angle = MathF.PI / 2 + i * MathF.PI / 3;
            return new Vector2(MathF.Cos(angle), MathF.Sin(angle)) * HexCoordinates.OuterRadius;
        }).ToArray();
        var matchingCorners = 0;
        foreach (var tile in patch.Values)
        {
            foreach (var coordinate in tile.Cell.ImmediateNeighbors())
            {
                if (!patch.TryGetValue(coordinate, out var neighbor)) continue;
                for (var a = 0; a < 6; a++)
                for (var b = 0; b < 6; b++)
                {
                    var corner = tile.Center + corners[a];
                    if (Vector2.DistanceSquared(corner, neighbor.Center + corners[b]) > .000001f) continue;
                    if (tile.CornerElevation(a) != neighbor.CornerElevation(b)
                        || MathF.Abs(Vale.Ground(corner.X, corner.Y) - tile.CornerElevation(a)) > .00001f)
                        throw new Exception($"Terrain seam between {tile.Cell} and {coordinate}.");
                    matchingCorners++;
                }
            }
        }
        check(patch.Count > 10_000 && matchingCorners > 100_000,
            "the rendered hex field and collision surface agree at shared corners");

        var index = new DenseHexCoordinateIndex<int>(-1, -2, 3, 3);
        var valid = new HexCoordinates(0, -1);
        index.Add(valid, 17);
        check(index.TryGetValue(valid, out var value) && value == 17
            && !index.TryGetValue(new(2, -2), out _) && !index.TryGetValue(new(3, -1), out _)
            && !index.TryGetValue(new(0, -3), out _), "the terrain index supports negative rows and checks both axes");

        var trunk = ValeScenery.SolidProps.First(p => p.Slot == "oak" && p.Z > 5).At;
        var crate = ValeScenery.SolidProps.First(p => p.Slot == "crate").At;
        check(!Vale.CanStand(trunk, false) && !Vale.CanStand(crate, false)
            && !Vale.Segment(trunk - Vector2.UnitX, trunk + Vector2.UnitX, false),
            "swept collision follows the visible tree trunks and crates");
        var recovered = Vale.NearestStandable(trunk, false);
        check(Vale.CanStand(recovered, false) && Vector2.Distance(trunk, recovered) < 1.5f,
            "an old save inside a new collider resolves to nearby ground");

        var barrier = new Vector2(-10, 4.5f);
        bool Occupied(Vector2 position) => Vector2.DistanceSquared(position, barrier) < .65f * .65f;
        var from = new Vector2(-10, 2.7f);
        var end = new Vector2(-10, 6.5f);
        var navigator = new Navigator();
        var detour = navigator.Route(from, end, false, Occupied);
        var nearby = navigator.Approach(from, barrier, 1.65f, false, Occupied);
        var previous = from;
        foreach (var waypoint in detour)
        {
            if (!Vale.Segment(previous, waypoint, false, Occupied))
                throw new Exception("A route segment intersects a placed object.");
            previous = waypoint;
        }
        check(detour.Count > 1 && previous == end && nearby.Count > 0
            && Vale.InReach(nearby.Last(), barrier, 1.65f, false, Occupied),
            "navigation detours around placed objects and finds a reachable approach");

        var nearArrival = HexWorld.Cells.Count(tile => Vector2.DistanceSquared(tile.Center, Vale.Arrival) < 16
            && HexWorld.CanPlace(tile.Cell, false)
            && ValeScenery.HasVisualClearance(tile.Center, ValeScenery.StructureRadius));
        check(nearArrival >= 16
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(new(1.65f, 0)), true)
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(new(15, 2.1f)), true)
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(new(-13, -1)), true)
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(Vale.Sites[7].At), true)
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(Vale.Sites[11].At), true)
            && !HexWorld.CanPlace(HexCoordinates.FromPosition(Vale.Sites[Journey.LivingMarketSite].At), true),
            $"settlement placement offers {nearArrival} nearby buildable hexes while protecting the bridge and town landmarks");
        var slowerShore = HexWorld.Cells.Any(t => t.Kind == HexGroundKind.Shore && Vale.CanStand(t.Center, false)
            && Vale.SpeedFactor(t.Center, Vector2.UnitX, false) < 1);
        check(slowerShore
            && Vale.SpeedFactor(new(1.65f, 0), Vector2.UnitX, true) == 1,
            "shore slopes reduce movement speed and the completed deck stays level");
    }
}
