using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal sealed record WildernessIsland(string Id, string Name, int Q, int R, int BerthQ, int BerthR,
    int WaterQ, int WaterR, int EvidenceQ, int EvidenceR, int[] Approach)
{
    internal HexCoordinates Landmark => new(Q, R);
    internal HexCoordinates Evidence => new(EvidenceQ, EvidenceR);
    internal HexCoordinates Berth => new(BerthQ, BerthR);
    internal HexCoordinates Water => new(WaterQ, WaterR);
}

internal sealed partial class WildernessJourney
{
    bool offshoreInitialized;

    internal void InitializeOffshore()
    {
        if (offshoreInitialized || !TownEnabled) return;
        offshoreInitialized = true;
        var course = RoadWaterCourse;
        var beacon = RoadStopFor("beaconfall");
        if (course.Length == 0 || beacon?.WaterQ is not int q || beacon.WaterR is not int r) return;
        terrain.CreateOffshore(course[^1], new(q, r));
    }

    internal WildernessIsland[] OffshoreIslands
    {
        get
        {
            InitializeOffshore();
            return terrain.Offshore;
        }
    }

    internal bool OffshoreReserved(HexCoordinates hex)
    {
        if (Math.Abs((long)hex.Z) < WildernessTerrain.OffshoreMinRow || !TownEnabled) return false;
        InitializeOffshore();
        return terrain.OffshoreReserved(hex);
    }
}

internal sealed partial class WildernessTerrain
{
    internal const int OffshoreMinRow = 932;
    const float IslandShapeEnd = 1.33f;
    const float IslandGrade = .30f;
    Dictionary<HexCoordinates, WildernessCell> islandCells;
    IReadOnlySet<HexCoordinates> islandSetbacks;
    internal WildernessIsland[] Offshore { get; private set; } = [];

    sealed record IslandPlan(string Id, string Name, float West, float Width, float Length, float Crown, int[] Rows);
    static readonly IslandPlan Gullrest = new("gullrest", "Gullrest", -50f, 7.6f, 6.5f, .78f, [950, 954, 958, 962, 966, 971, 976, 980]);
    static readonly IslandPlan Tidevault = new("tidevault", "Tidevault", -60f, 9.4f, 7.6f, 1.04f, [987, 991, 995, 999, 983]);

    internal bool OffshoreReserved(HexCoordinates hex) => islandSetbacks?.Contains(hex) == true;

    internal void CreateOffshore(HexCoordinates ocean, HexCoordinates inlet)
    {
        if (islandCells != null) return;
        var cells = new Dictionary<HexCoordinates, WildernessCell>();
        var reserved = new HashSet<HexCoordinates>();
        var islands = new List<WildernessIsland>(2);
        var random = new CommonRNG(unchecked(seed ^ 2078497699));
        var previous = inlet;
        var previousWater = ocean;
        int direction = Math.Sign(ocean.Z);
        foreach (var plan in new[] { Gullrest, Tidevault })
        {
            int countBefore = islands.Count;
            int rJitter = random.Int(-2, 3);
            float xJitter = random.Float(-1.7f, 1.7f);
            foreach (float drift in new[] { 0, -5, -10, -16, -24, -32 })
            {
                foreach (int row in plan.Rows)
                {
                    // Put the two harbors on the near side of the open channel for the
                    // selected ocean outlet and keep the terrain outside its search strip.
                    float coastX = direction > 0 ? plan.West + drift : -plan.West + 30 - drift;
                    var anchor = HexCoordinates.FromPosition(new Vector2(coastX + xJitter,
                        1.5f * HexCoordinates.OuterRadius * (row + rJitter) * direction));
                    if (islands.Any(island => anchor.DistanceTo(island.Landmark) < 22)) continue;
                    var sampled = SampleIsland(plan, anchor);
                    if (sampled == null || sampled.Keys.Any(cells.ContainsKey)) continue;
                    if (SiteIsland(plan, anchor, previous, sampled, cells) is not { } island ||
                        !OffshoreLink(previousWater, island.Water, sampled, cells)) continue;

                    islands.Add(island);
                    foreach (var pair in sampled) cells.Add(pair.Key, pair.Value);
                    reserved.Add(island.Water);
                    reserved.UnionWith(island.Landmark.ImmediateNeighbors());
                    reserved.UnionWith(island.Evidence.ImmediateNeighbors());
                    for (int i = 0; i < island.Approach.Length; i += 2)
                        reserved.Add(new(island.Approach[i], island.Approach[i + 1]));
                    previous = previousWater = island.Water;
                    break;
                }
                if (islands.Count > countBefore) break;
            }
        }
        islandCells = cells;
        islandSetbacks = reserved;
        Offshore = islands.ToArray();
        // Far chunks might have been touched while locating the open-sea terminal. Refresh
        // affected dense chunks once, so those pre-layout samples cannot hide the shoreline.
        foreach (var hex in cells.Keys)
        {
            int column = hex.X + (hex.Z - (hex.Z & 1)) / 2;
            if (!chunks.Remove((column & -ChunkSize, hex.Z & -ChunkSize), out var cached)) continue;
            recent.Remove(cached);
        }
    }

    Dictionary<HexCoordinates, WildernessCell> SampleIsland(IslandPlan plan, HexCoordinates anchor)
    {
        Vector2 center = anchor.Center();
        var cells = new Dictionary<HexCoordinates, WildernessCell>();
        int reach = (int)MathF.Ceiling(Math.Max(plan.Width, plan.Length) * IslandShapeEnd / HexCoordinates.OuterRadius);
        for (int r = anchor.Z - reach; r <= anchor.Z + reach; r++)
        for (int q = anchor.X - reach; q <= anchor.X + reach; q++)
        {
            var hex = new HexCoordinates(q, r);
            Vector2 at = hex.Center();
            var offset = (at - center) / new Vector2(plan.Width, plan.Length);
            float distance = offset.Length();
            if (distance >= IslandShapeEnd) continue;
            if (!Contains(hex) || at.X is >= -35 and <= 68 || Math.Abs(r) < OffshoreMinRow || Math.Abs(r) > 1012) return null;
            var openWater = Get(hex);
            // Keep a ring of original water around the landform. Do not turn a mainland
            // headland or an existing shallow coast into a designated offshore destination.
            if (openWater.Height >= -.12f) return null;
            float edgeNoise = noise.Fractal(at, .13f, 2, new(93, -304)) * .085f * Smooth(.15f, .65f, distance);
            float shore = distance + edgeNoise;
            float plateau = plan.Crown * (1 - Smooth(.04f, .85f, shore));
            float shelf = .17f - .61f * Smooth(.76f, 1.12f, shore);
            float height = Mix(plateau + shelf, openWater.Height, Smooth(1.02f, IslandShapeEnd, distance));
            int biome = height < 0 ? height > -WadeDepth ? Shallows : DeepWater :
                height < .23f ? Reedbank : plan == Gullrest || height < .78f ? Meadow : Highland;
            cells.Add(hex, new(height, biome, 0));
        }
        return cells;
    }

    bool OffshoreWater(HexCoordinates hex, Dictionary<HexCoordinates, WildernessCell> sampled,
        Dictionary<HexCoordinates, WildernessCell> existing)
    {
        var cell = sampled.TryGetValue(hex, out var local) ? local :
            existing.TryGetValue(hex, out var other) ? other : Get(hex);
        return cell.Biome is Shallows or DeepWater && cell.Height < -.055f;
    }

    bool OffshoreLink(HexCoordinates from, HexCoordinates to,
        Dictionary<HexCoordinates, WildernessCell> sampled, Dictionary<HexCoordinates, WildernessCell> existing)
    {
        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates hex)
        {
            foreach (var neighbor in hex.ImmediateNeighbors())
                if (OffshoreWater(neighbor, sampled, existing)) yield return new() { Value = neighbor, Distance = 1 };
        }

        return PathFinder<HexCoordinates>.ShortestPathToTarget(from, to, hex => hex.DistanceTo(to), Edges,
            hex => hex != to, new(), maxNodes: 2200, returnPathToClosestNode: false) != null;
    }

    WildernessIsland SiteIsland(IslandPlan plan, HexCoordinates anchor, HexCoordinates previous,
        Dictionary<HexCoordinates, WildernessCell> sampled, Dictionary<HexCoordinates, WildernessCell> existing)
    {
        bool Land(HexCoordinates hex) => sampled.TryGetValue(hex, out var cell) && cell.Buildable;
        bool Water(HexCoordinates hex) => OffshoreWater(hex, sampled, existing);
        if (!Land(anchor)) return null;
        var front = new Queue<HexCoordinates>();
        var previousTile = new Dictionary<HexCoordinates, HexCoordinates> { [anchor] = anchor };
        front.Enqueue(anchor);
        while (front.TryDequeue(out var from))
        {
            foreach (var move in NeighborOffsets)
            {
                var to = new HexCoordinates(from.X + move.X, from.Z + move.Z);
                if (previousTile.ContainsKey(to) || !Land(to) ||
                    Math.Abs(sampled[to].Height - sampled[from].Height) > IslandGrade) continue;
                previousTile.Add(to, from);
                front.Enqueue(to);
            }
        }
        var choices = previousTile.Keys
            .Where(dry => sampled[dry].Height < .32f)
            .SelectMany(dry => dry.ImmediateNeighbors().Where(Water).Select(wet => (Dry: dry, Wet: wet)))
            .Where(landing => landing.Wet.ImmediateNeighbors().Count(Water) >= 2)
            .OrderBy(landing => landing.Wet.DistanceTo(previous))
            .ThenBy(landing => landing.Dry.DistanceTo(anchor))
            .ThenBy(landing => landing.Dry.Z)
            .ThenBy(landing => landing.Dry.X);
        foreach (var (dry, wet) in choices)
        {
            var evidence = previousTile.Keys
                .Where(hex => hex.DistanceTo(anchor) is >= 3 and <= 5 && hex.DistanceTo(dry) >= 7)
                .OrderByDescending(hex => hex.DistanceTo(dry))
                .ThenBy(hex => hex.Z)
                .ThenBy(hex => hex.X)
                .FirstOrDefault();
            if (!previousTile.ContainsKey(evidence)) continue;
            var approach = PathToAnchor(dry);
            var onward = PathToAnchor(evidence);
            onward.Reverse();
            approach.AddRange(onward.Skip(1));
            var coordinates = approach.SelectMany(hex => new[] { hex.X, hex.Z }).ToArray();
            return new(plan.Id, plan.Name, anchor.X, anchor.Z, dry.X, dry.Z, wet.X, wet.Z,
                evidence.X, evidence.Z, coordinates);
        }
        return null;

        List<HexCoordinates> PathToAnchor(HexCoordinates at)
        {
            var path = new List<HexCoordinates> { at };
            while (at != anchor)
            {
                at = previousTile[at];
                path.Add(at);
            }
            return path;
        }
    }
}
