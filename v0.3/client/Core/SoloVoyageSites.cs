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

        // Choose both slips on one continuous reach. A procedural bend can move
        // the shore by several hexes without separating the story destinations.
        var greywake = banks.Where(bank => bank.Land.Center().X < bank.Water.Center().X)
            .OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(21, 2))).Take(12);
        foreach (var harbor in greywake)
        {
            var reach = WaterReach(harbor.Water);
            var bridge = banks.Where(bank => reach.Contains(bank.Water) && bank.Land.DistanceTo(harbor.Land) >= 14)
                .OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(24, 25))).FirstOrDefault();
            if (bridge == default) continue;
            AddLanding("greywake-slip", "Greywake Slip", harbor);
            AddLanding("reedbridge-landing", "Reedbridge Landing", bridge);
            var nearbyScout = bridge.Land.ImmediateNeighbors().Where(Free).OrderBy(hex => hex.DistanceTo(yard))
                .Select(hex => (HexCoordinates?)hex).FirstOrDefault();
            AddTownSite("sable", "scout", "Sable Reed", nearbyScout ?? bridge.Land);
            AddTownSite("wren", "surveyor", "Wren Ash", new(bridge.Land.X - 2, bridge.Land.Z + 2));
            AddTownSite("memory-ledger", "waymark", "Drowned survey vault", new(bridge.Land.X - 4, bridge.Land.Z + 6));
            AddTownSite("saltwind-watch", "waymark", "Saltwind Watch", new(bridge.Land.X - 9, bridge.Land.Z + 11));
            break;
        }
        if (landings.Length == 0)
        {
            var harbor = banks.OrderBy(bank => Vector2.DistanceSquared(bank.Land.Center(), new(21, 2))).FirstOrDefault();
            if (harbor != default) AddLanding("greywake-slip", "Greywake Slip", harbor);
            AddTownSite("sable", "scout", "Sable Reed", new(12, 6));
            AddTownSite("wren", "surveyor", "Wren Ash", new(10, 13));
            AddTownSite("memory-ledger", "waymark", "Drowned survey vault", new(15, 23));
            AddTownSite("saltwind-watch", "waymark", "Saltwind Watch", new(12, 29));
        }

        sites = placed.ToArray();
        return;

        bool Free(HexCoordinates hex) => !occupied.Contains(hex) &&
            terrain.Get(hex) is { Biome: >= 2 and <= 6, Resource: 0 };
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
