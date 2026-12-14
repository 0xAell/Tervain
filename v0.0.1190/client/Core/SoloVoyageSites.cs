using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

internal sealed record SoloLanding(string Id, int Q, int R, int WaterQ, int WaterR)
{
    internal HexCoordinates Land => new(Q, R);
    internal HexCoordinates Water => new(WaterQ, WaterR);
}

internal sealed partial class SoloJourney
{
    SoloLanding[] landings = [];
    readonly record struct LandingCandidate(HexCoordinates Land, HexCoordinates Water);

    void LocateVoyageSites()
    {
        landings = [];
        var placed = sites.ToList();
        var occupied = placed.Select(SiteCell).Concat(projects.Keys).ToHashSet();
        var yard = AddTownSite("caravan-yard", "yard", "Ida's wagon yard", new(-5, -4));
        AddTownSite("ida", "cartwright", "Ida Bell", new(-3, -4));
        AddTownSite("fenn", "hearthkeeper", "Fenn Pike", new(2, 6));
        AddTownSite("stable", "stable", "Rillbank stockyard", new(-5, 5));
        AddTownSite("commons-kiln", "kiln", "Public clay kiln", new(3, -5));
        AddTownSite("commons-hearth", "shelter", "Commons cookhouse", new(1, 4));
        AddTownSite("bellbarrow", "waymark", "Bellbarrow marker", new(-16, 11));

        var banks = new List<LandingCandidate>();
        for (int r = -27; r <= 43; r++)
        for (int q = -7; q <= 49; q++)
        {
            var dry = new HexCoordinates(q, r);
            var position = dry.Center();
            if (position.X < 15 || position.X > 36 || occupied.Contains(dry) ||
                Tile(dry) is not { Biome: >= 2 and <= 6, Height: <= .63f, Resource: 0 }) continue;
            foreach (var wet in dry.ImmediateNeighbors())
                if (VoyageWater(wet)) banks.Add(new(dry, wet));
        }

        // Favor the original route. If the preferred bank has no long sailing leg,
        // use any two distinct berths on a reach that the wagon can approach.
        var greywake = banks.Where(bank => bank.Land.Center().X < bank.Water.Center().X)
            .OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(21, 2))).ToArray();
        var preferred = FindPair(greywake.Take(12), 14);
        var footReach = preferred == null ? ReachableDryGround() : null;
        var fallbackHarbors = footReach == null ? [] : banks.Where(bank => footReach.Contains(bank.Land))
            .OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(21, 2))).ToArray();
        var pair = preferred ?? FindPair(fallbackHarbors, 1);
        if (pair is { } route)
        {
            var (harbor, bridge) = route;
            AddLanding("greywake-slip", "Greywake Slip", harbor);
            AddLanding("reedbridge-landing", "Reedbridge Landing", bridge);
            var nearbyScout = bridge.Land.ImmediateNeighbors().Where(Free).OrderBy(hex => hex.DistanceTo(yard))
                .Select(hex => (HexCoordinates?)hex).FirstOrDefault();
            AddTownSite("sable", "scout", "Sable Reed", nearbyScout ?? bridge.Land);
            AddTownSite("wren", "surveyor", "Wren Ash", new(bridge.Land.X - 2, bridge.Land.Z + 2));
            AddTownSite("memory-ledger", "waymark", "Drowned survey vault", new(bridge.Land.X - 4, bridge.Land.Z + 6));
            AddTownSite("saltwind-watch", "waymark", "Saltwind Watch", new(bridge.Land.X - 9, bridge.Land.Z + 11));
        }
        else
        {
            // A historic or interrupted waterway still has a complete foot itinerary.
            // Only advertise a refit berth when there is genuinely water beside it.
            var harbor = fallbackHarbors.FirstOrDefault();
            if (harbor != default) AddLanding("greywake-slip", "Greywake Slip", harbor);
            else AddFootSite("greywake-slip", "waymark", "Greywake Towpath", new(10, 5));
            AddFootSite("reedbridge-landing", "waymark", "Reedbridge Towpath", new(12, 8));
            AddFootSite("sable", "scout", "Sable Reed", new(12, 6));
            AddFootSite("wren", "surveyor", "Wren Ash", new(10, 13));
            AddFootSite("memory-ledger", "waymark", "Drowned survey vault", new(15, 23));
            AddFootSite("saltwind-watch", "waymark", "Saltwind Watch", new(12, 29));
        }

        sites = placed.ToArray();
        return;

        bool Free(HexCoordinates hex) => !occupied.Contains(hex) &&
            terrain.Get(hex) is { Biome: >= 2 and <= 6, Resource: 0 };

        (LandingCandidate Harbor, LandingCandidate Bridge)? FindPair(
            IEnumerable<LandingCandidate> harbors, int separation)
        {
            foreach (var harbor in harbors)
            {
                var reach = WaterReach(harbor.Water);
                var bridge = banks.Where(bank => bank.Water != harbor.Water &&
                        bank.Land.DistanceTo(harbor.Land) >= separation && reach.Contains(bank.Water))
                    .OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(24, 25))).FirstOrDefault();
                if (bridge != default) return (harbor, bridge);
            }
            return null;
        }

        HashSet<HexCoordinates> ReachableDryGround()
        {
            var commons = new HexCoordinates(0, 0);
            var reached = new HashSet<HexCoordinates> { commons };
            var pending = new Queue<HexCoordinates>();
            pending.Enqueue(commons);
            while (pending.TryDequeue(out var at))
            {
                var from = Tile(at);
                foreach (var next in at.ImmediateNeighbors())
                {
                    if (next.DistanceTo(commons) > 66 || reached.Contains(next) || occupied.Contains(next)) continue;
                    var tile = Tile(next);
                    if (tile.Biome is < 2 or > 6 || tile.Resource is SoloTerrain.Timber or SoloTerrain.Stone or SoloTerrain.Copper ||
                        Math.Abs(tile.Height - from.Height) > .58f) continue;
                    reached.Add(next);
                    pending.Enqueue(next);
                }
            }
            reached.Remove(commons);
            return reached;
        }

        void AddFootSite(string id, string kind, string name, HexCoordinates preferredSite)
        {
            // Recompute to keep later waypoints approachable after reserving earlier footprints.
            var reachable = ReachableDryGround();
            var point = reachable.Where(Free).OrderBy(hex => hex.DistanceTo(preferredSite))
                .ThenBy(hex => hex.Z).ThenBy(hex => hex.X).Select(hex => (HexCoordinates?)hex).FirstOrDefault();
            if (point is not { } at) return;
            occupied.Add(at);
            placed.Add(new(id, kind, name, at.X, at.Z));
        }
        HexCoordinates AddTownSite(string id, string kind, string name, HexCoordinates preferred)
        {
            var point = Around(preferred, 5).Where(Free).Select(hex => (HexCoordinates?)hex).FirstOrDefault();
            if (point is not { } at) return preferred;
            occupied.Add(at);
            placed.Add(new(id, kind, name, at.X, at.Z));
            return at;
        }
        void AddLanding(string id, string name, LandingCandidate bank)
        {
            occupied.Add(bank.Land);
            placed.Add(new(id, "landing", name, bank.Land.X, bank.Land.Z));
            landings = [.. landings, new(id, bank.Land.X, bank.Land.Z, bank.Water.X, bank.Water.Z)];
        }
    }

    static HexCoordinates SiteCell(SoloStarter site) => new(site.Q, site.R);
    static IEnumerable<HexCoordinates> Around(HexCoordinates center, int radius) =>
        (from r in Enumerable.Range(-radius, radius * 2 + 1)
         from q in Enumerable.Range(-radius, radius * 2 + 1)
         let cell = new HexCoordinates(center.X + q, center.Z + r)
         let distance = cell.DistanceTo(center)
         where distance <= radius && SoloTerrain.Valid(cell)
         orderby distance
         select cell);

    HashSet<HexCoordinates> WaterReach(HexCoordinates start)
    {
        var visited = new HashSet<HexCoordinates> { start };
        var remaining = new Queue<HexCoordinates>();
        remaining.Enqueue(start);
        while (remaining.TryDequeue(out var at))
        {
            foreach (var next in at.ImmediateNeighbors())
            {
                if (next.DistanceTo(start) > 57 || !VoyageWater(next) || !visited.Add(next)) continue;
                remaining.Enqueue(next);
            }
        }
        return visited;
    }

    bool VoyageWater(HexCoordinates hex) => Tile(hex) is { Biome: SoloTerrain.DeepWater or SoloTerrain.Shallows, Height: < -.14f };
}
