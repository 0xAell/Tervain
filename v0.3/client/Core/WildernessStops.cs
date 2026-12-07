using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal sealed record WildernessRoadProp(string Kind, int Q, int R, int Rotation, int[] Footprint);
internal sealed record WildernessRoadStop(string Id, string Name, string Kind, string Description, int Q, int R,
    int? BerthQ, int? BerthR, int? WaterQ, int? WaterR, WildernessRoadProp[] Props, int[] Road)
{
    internal HexCoordinates Market => new(Q, R);
    internal HexCoordinates Unloading => new(Road[^2], Road[^1]);
}

internal sealed partial class WildernessJourney
{
    sealed record StopPlan(string Id, string Name, string Kind, string Description, string Building, HexCoordinates Anchor);
    sealed record RoadLayout(WildernessRoadStop[] Stops, HashSet<HexCoordinates> Reserved,
        HashSet<HexCoordinates> Solid, HexCoordinates? Launch);
    sealed record StopFootprint(HexCoordinates Market, HexCoordinates[] Building,
        HexCoordinates Crates, int Rotation, List<HexCoordinates> Road, List<HexCoordinates> BerthRoad);

    static readonly StopPlan Alderreach = new("alderreach", "Alderreach Quay", "quay",
        "A river depot with a dry landing, a chandlery, and room to turn a loaded wagon.", "quay-shed", new(23, -26));
    static readonly StopPlan Larkspur = new("larkspur", "Larkspur Exchange", "market",
        "Canvas awnings shelter the weavers and meadow producers on the far side of the ford.", "market-canopy", new(30, 22));
    static readonly StopPlan Kilnwatch = new("kilnwatch", "Kilnwatch", "kiln",
        "A high-ground kiln and salvage exchange among the old ridge quarries.", "kiln-house", new(-37, -25));
    static readonly HexCoordinates RoadStart = new(0, 0);
    static readonly HashSet<HexCoordinates> StarterDeposits =
        [new(-3, 1), new(2, -3), new(-1, -3), new(4, 0), new(0, 3), new(2, 3)];
    static readonly HexCoordinates[] StopDirections = [.. RoadStart.ImmediateNeighbors()];

    RoadLayout roadLayout;
    RoadLayout Layout => roadLayout ??= MakeRoadLayout();
    internal WildernessRoadStop[] RoadStops => TownEnabled ? Layout.Stops : [];
    internal HexCoordinates? RoadLaunch => TownEnabled ? Layout.Launch : null;
    internal WildernessRoadStop RoadStopAt(HexCoordinates hex) => RoadStops.FirstOrDefault(stop => stop.Market == hex);
    internal WildernessRoadStop RoadStopFor(string id) => RoadStops.FirstOrDefault(stop => stop.Id == id);
    internal bool RoadSolid(HexCoordinates hex) => TownEnabled && Layout.Solid.Contains(hex);
    internal bool RoadReserved(HexCoordinates hex) => TownEnabled && Layout.Reserved.Contains(hex);
    internal int RoadResource(HexCoordinates hex, int original) => original != 0 && RoadReserved(hex) ? 0 : original;

    static HexCoordinates OffsetHex(HexCoordinates hex, HexCoordinates offset) => new(hex.X + offset.X, hex.Z + offset.Z);

    // Clockwork Labs' rotate_around from game/coordinates/hex_coordinates.rs, Apache-2.0.
    // These are local axial offsets, so the anchor translation happens after the cycle.
    static HexCoordinates RotateStop(HexCoordinates offset, int turns)
    {
        for (int i = 0; i < turns; i++) offset = new(-offset.Y, -offset.X);
        return offset;
    }

    static IEnumerable<HexCoordinates> WithinHexRadius(HexCoordinates center, int maxRadius)
    {
        yield return center;
        for (int radius = 1; radius <= maxRadius; radius++)
        {
            var at = new HexCoordinates(center.X - radius, center.Z);
            // Clockwise rings use O(radius) cells and give each seed the same candidate order.
            foreach (var direction in StopDirections)
                for (int step = 0; step < radius; step++)
                {
                    yield return at;
                    at = OffsetHex(at, direction);
                }
        }
    }

    RoadLayout MakeRoadLayout()
    {
        LocateCrew();
        var legacy = new HashSet<HexCoordinates>(placements.Keys);
        var blocked = new HashSet<HexCoordinates>(crewHomes);
        blocked.UnionWith(wonderHomes);
        blocked.UnionWith(StarterDeposits);
        var reserved = new HashSet<HexCoordinates>();
        var solid = new HashSet<HexCoordinates>();
        var stops = new List<WildernessRoadStop>(3);
        var navigator = new PathFinder<HexCoordinates>.PathFinderState();
        var orientation = new CommonRNG(unchecked(Seed ^ 1620334929));
        HexCoordinates? launch = null;

        bool ClearLand(HexCoordinates hex) =>
            !blocked.Contains(hex) && !legacy.Contains(hex) && !solid.Contains(hex) && !TownSolid(hex);
        bool ClearLot(HexCoordinates hex) => hex.DistanceTo(RoadStart) > 11 && ClearLand(hex) &&
            !reserved.Contains(hex) && terrain.Get(hex).Buildable;
        bool ClearSolid(HexCoordinates hex) => ClearLot(hex) && hex != PlayerHex &&
            (!HasTownCaravan || hex != CartHex);

        List<HexCoordinates> FindRoad(HexCoordinates from, HexCoordinates to, HashSet<HexCoordinates> provisional = null)
        {
            if (!ClearLand(to) || !terrain.Get(to).Buildable) return null;
            IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates hex)
            {
                var current = terrain.Get(hex);
                foreach (var delta in StopDirections)
                {
                    var neighbor = OffsetHex(hex, delta);
                    if (!ClearLand(neighbor) || provisional?.Contains(neighbor) == true) continue;
                    var next = terrain.Get(neighbor);
                    if (!next.Walkable) continue;
                    float slope = Math.Abs(current.Height - next.Height);
                    float cost = next.Buildable ? 1 + slope * 1.6f : 2.9f;
                    yield return new() { Value = neighbor, Distance = cost };
                }
            }
            navigator.Reset();
            return PathFinder<HexCoordinates>.ShortestPathToTarget(from, to, hex => hex.DistanceTo(to), Edges,
                hex => hex != to, navigator, maxNodes: 5200, returnPathToClosestNode: false);
        }

        StopFootprint Lot(HexCoordinates market, int startRotation, HexCoordinates? berth = null)
        {
            if (!ClearSolid(market) || market == berth) return null;
            for (int turn = 0; turn < 6; turn++)
            {
                int rotation = (startRotation + turn) % 6;
                HexCoordinates At(int q, int r) => OffsetHex(market, RotateStop(new(q, r), rotation));
                var approach = At(0, 1);
                var crates = At(1, -1);
                var building = new[] { At(-2, 0), At(-1, 0) };
                if (!ClearLot(approach) || !ClearSolid(crates) || !building.All(ClearSolid)) continue;
                if (approach == berth || crates == berth || building.Contains(berth.GetValueOrDefault())) continue;
                if (Math.Abs(terrain.Get(building[0]).Height - terrain.Get(building[1]).Height) > .35f) continue;

                var provisional = new HashSet<HexCoordinates>(building) { market, crates };
                List<HexCoordinates> berthRoad = null;
                if (berth.HasValue)
                {
                    berthRoad = FindRoad(approach, berth.Value, provisional);
                    if (berthRoad == null || berthRoad.Count > 8 || berthRoad.Any(hex => !terrain.Get(hex).Buildable)) continue;
                }
                var road = FindRoad(RoadStart, approach, provisional);
                if (road != null) return new(market, building, crates, rotation, road, berthRoad);
            }
            return null;
        }

        void ReserveRoad(IEnumerable<HexCoordinates> road)
        {
            foreach (var hex in road) reserved.Add(hex);
        }

        void AddStop(StopPlan type, StopFootprint lot, HexCoordinates? berth = null, HexCoordinates? water = null)
        {
            var anchor = lot.Building[0];
            var parts = new[]
            {
                new WildernessRoadProp(type.Building, anchor.X, anchor.Z, lot.Rotation, FlattenRoad(lot.Building)),
                new WildernessRoadProp("trade-crates", lot.Crates.X, lot.Crates.Z, lot.Rotation, [lot.Crates.X, lot.Crates.Z]),
            };
            solid.Add(lot.Market);
            solid.Add(lot.Crates);
            solid.UnionWith(lot.Building);
            reserved.UnionWith(solid);
            ReserveRoad(lot.Road);
            if (lot.BerthRoad != null) ReserveRoad(lot.BerthRoad);
            if (berth.HasValue) reserved.Add(berth.Value);
            if (water.HasValue) reserved.Add(water.Value);
            stops.Add(new(type.Id, type.Name, type.Kind, type.Description, lot.Market.X, lot.Market.Z,
                berth?.X, berth?.Z, water?.X, water?.Z, parts, FlattenRoad(lot.Road)));
        }

        // Choose a bank that a wagon can reach before claiming the downstream market.
        // A bounded water search proves a continuous passage using the vessel's actual depth rule.
        foreach (var bank in WithinHexRadius(new(13, 3), 16))
        {
            if (bank.DistanceTo(RoadStart) < 9 || !ClearLand(bank) || !terrain.Get(bank).Buildable) continue;
            var startWet = bank.ImmediateNeighbors().Where(WaterVessel).OrderBy(hex => terrain.Get(hex).Height).FirstOrDefault();
            if (!WaterVessel(startWet) || bank.ImmediateNeighbors().Count(hex => ClearLand(hex) && terrain.Get(hex).Buildable) < 2) continue;
            var landingRoad = FindRoad(RoadStart, bank);
            if (landingRoad == null) continue;
            var connected = ConnectedRiver(startWet);
            var candidates = connected
                .Where(hex => hex.DistanceTo(startWet) >= 13)
                .OrderBy(hex => hex.DistanceTo(Alderreach.Anchor))
                .ThenBy(hex => hex.Z)
                .ThenBy(hex => hex.X);
            StopFootprint wharf = null;
            HexCoordinates? berth = null, water = null;
            int rotation = orientation.Int(6);
            foreach (var wet in candidates)
            {
                foreach (var dry in wet.ImmediateNeighbors())
                {
                    if (!ClearLot(dry) || dry.DistanceTo(bank) < 13) continue;
                    foreach (var merchant in WithinHexRadius(dry, 3).Where(hex => hex.DistanceTo(dry) >= 2))
                    {
                        wharf = Lot(merchant, rotation, dry);
                        if (wharf == null) continue;
                        berth = dry;
                        water = wet;
                        break;
                    }
                    if (wharf != null) break;
                }
                if (wharf != null) break;
            }
            if (wharf == null) continue;
            launch = bank;
            ReserveRoad(landingRoad);
            reserved.Add(startWet);
            AddStop(Alderreach, wharf, berth, water);
            break;
        }

        // The other trading stops follow broad regional anchors, then fit dry footprints
        // against the generated terrain with both a road frontage and a service hex.
        foreach (var plan in new[] { Larkspur, Kilnwatch })
        {
            int rotation = orientation.Int(6);
            foreach (var candidate in WithinHexRadius(plan.Anchor, 24))
            {
                if (stops.Any(stop => stop.Market.DistanceTo(candidate) < 12)) continue;
                var lot = Lot(candidate, rotation);
                if (lot == null) continue;
                AddStop(plan, lot);
                break;
            }
        }
        return new(stops.ToArray(), reserved, solid, launch);
    }

    HashSet<HexCoordinates> ConnectedRiver(HexCoordinates start)
    {
        var seen = new HashSet<HexCoordinates> { start };
        var queue = new Queue<HexCoordinates>();
        queue.Enqueue(start);
        while (queue.TryDequeue(out var at))
        {
            foreach (var next in at.ImmediateNeighbors())
            {
                if (next.DistanceTo(RoadStart) > 78 || seen.Contains(next) || !WaterVessel(next)) continue;
                seen.Add(next);
                queue.Enqueue(next);
            }
        }
        return seen;
    }

    static int[] FlattenRoad(IEnumerable<HexCoordinates> route) =>
        route.SelectMany(hex => new[] { hex.X, hex.Z }).ToArray();
}
