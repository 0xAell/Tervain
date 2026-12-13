using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

static class SceneryChecks
{
    // Cells from the 0.3.5 placement validator, on the west side of the crossing.
    static readonly HexCoordinates[] LegacyBuildCells =
    [
        new(-12, 3), new(-11, 3), new(-10, 3), new(-13, 4), new(-12, 4), new(-11, 4),
        new(-21, 8), new(-20, 8), new(-19, 8), new(-18, 8), new(-22, 9), new(-21, 9), new(-18, 9),
        new(-22, 10), new(-19, 10), new(-23, 11), new(-22, 11), new(-21, 11), new(-20, 11), new(-19, 11),
    ];

    static readonly HexCoordinates[] LegacyNodes =
    [
        new(-20, 6), new(-10, 10), new(-17, 6), new(-13, -5), new(-1, -8), new(-11, 10),
        new(-13, 7), new(1, -14), new(-12, -12), new(22, -10), new(4, 9), new(6, 11),
        new(13, -7), new(9, 6), new(14, 9), new(21, -5),
    ];

    static WorldView Snapshot(Journey game) =>
        JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);

    public static void Run(Action<bool, string> check)
    {
        var pieces = ValeScenery.Pieces;
        check(pieces.Select(p => p.Id).Distinct().Count() == pieces.Count
            && pieces.Count(p => p.Slot is "oak" or "pine" or "birch") >= 15
            && pieces.All(p => float.IsFinite(p.X + p.Z + p.Scale + p.Yaw + p.Clearance + p.GroundRadius)
                && p.Scale > 0 && p.Clearance >= p.GroundRadius && p.GroundRadius >= 0),
            "the shared scenery layout contains distinct, grounded woodland and coherent footprints");
        var townFixtures = pieces.Where(p => p.Slot is "relief-canopy" or "shoring-rack").ToArray();
        check(townFixtures.Length == 2 && townFixtures.All(p => p.X < Vale.RiverX(p.Z) &&
                !Vale.CanStand(p.At, built: false) && Vale.Track(p.X, p.Z) > .90f),
            "the supply shelter and timber rack sit off the west bank road with physical ground footprints");

        for (int i = 0; i < pieces.Count; i++)
        {
            var a = pieces[i];
            for (int j = i + 1; j < pieces.Count; j++)
            {
                var b = pieces[j];
                float distance = Vector2.Distance(new(a.X, a.Z), new(b.X, b.Z));
                float required = a.Clearance + b.Clearance + ValeScenery.Gap;
                if (distance < required - .001f)
                    throw new Exception($"{a.Id} and {b.Id} have {distance:F2} m between centres, need {required:F2} m.");
            }
            foreach (var node in ValeScenery.NodePads)
            {
                float distance = Vector2.Distance(new(a.X, a.Z), node.At);
                float required = a.Clearance + node.Radius + ValeScenery.Gap;
                if (distance < required - .001f)
                    throw new Exception($"{a.Id} intrudes on the resource pad at {node.At}.");
            }
        }
        check(true, "scenery crowns and props have a clear margin from one another and resource pads");

        var market = Vale.Sites[Journey.LivingMarketSite];
        var bench = Vale.Sites[2];
        var bell = Vale.Sites[4];
        check(!Vale.CanStand(market.At + new Vector2(.80f, .38f), false)
            && !Vale.CanStand(bench.At + new Vector2(1.24f, 0), false)
            && !Vale.CanStand(bell.At + new Vector2(0, .91f), true)
            && !Vale.CanStand(new(-9.57f, -6.8f), false),
            "people cannot walk through the stall supports, bench edge, bell base, or cottage foundation");
        check(Vale.CanStand(market.Approach, false)
            && Vale.InReach(market.Approach, market.At, market.Reach, false)
            && new Navigator().Route(Vale.Arrival, market.Approach, false).Count > 0,
            "a clear route from arrival still reaches the market from beside its counter");
        check(ValeScenery.PaddockPosts.Zip(ValeScenery.PaddockPosts.Skip(1), (a, b) => (a + b) / 2)
                .All(joint => !Vale.CanStand(joint, false)),
            "every fence span has collision along the same line as its posts");
        check(Vale.Segment(new(-2.85f, 0), new(6.25f, 0), true)
            && !Vale.Segment(new(2, 0), new(2, 1), true)
            && !Vale.Segment(new(2, 0), new(2, -1), true),
            "both bridge entrances stay open while its side rails stop movement");

        var nodes = Snapshot(new Journey()).Nodes.OrderBy(node => node.Id).ToArray();
        var homeHexes = nodes.Select(n => HexCoordinates.FromPosition(new(n.X, n.Z))).ToArray();
        var expectedHexes = LegacyNodes.ToArray();
        expectedHexes[3] = new(-14, -6);
        expectedHexes[5] = new(-12, 11);
        expectedHexes[12] = new(13, -6);
        check(nodes.Select(n => n.Id).SequenceEqual(Enumerable.Range(1, LegacyNodes.Length))
            && homeHexes.SequenceEqual(expectedHexes)
            && homeHexes.Select((cell, index) => cell.DistanceTo(LegacyNodes[index]) <= 2).All(valid => valid)
            && homeHexes.SequenceEqual(ValeScenery.NodeCells),
            "resources retain stable identities, with only three moved by up to two hexes");
        var pads = ValeScenery.NodePads;
        check(pads.SelectMany((a, index) => pads.Skip(index + 1).Select(b =>
            Vector2.Distance(a.At, b.At) >= a.Radius + b.Radius + ValeScenery.Gap - .001f)).All(clear => clear),
            "resource props also have a clear margin from one another");

        var probeRadius = ValeScenery.StructureRadius;
        var affected = LegacyBuildCells
            .Where(c => !ValeScenery.HasVisualClearance(c.Center(), probeRadius))
            .Select(c => (HexCoordinates?)c).FirstOrDefault();
        check(affected.HasValue, "the migration fixture contains a legacy crate under a revised scenery margin");
        var safe = HexWorld.Patch(24).Select(tile => tile.Cell)
            .Where(c => c.Center().X < -8 && HexWorld.CanPlace(c, true)
                && ValeScenery.HasVisualClearance(c.Center(), probeRadius + .15f)
                && Vector2.Distance(c.Center(), affected.Value.Center()) > 3)
            .MinBy(c => Vector2.DistanceSquared(c.Center(), new(-17, 7)));
        var payload = new SavedWorld([new("reeds", 2)],
            [new(6, 2, 0)],
            [
                new(31, "crate", affected.Value.X, affected.Value.Z, 4, [new("stone", 7)]),
                new(32, "crate", safe.X, safe.Z, 2, [new("copper", 3)]),
            ]);
        var legacySave = new Save(4, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, true, true, true, 3, payload);
        var game = Journey.Load(JsonSerializer.Serialize(legacySave, SaveContext.Default.Save));
        var restored = Snapshot(game);
        var moved = restored.Placements.Single(p => p.Id == 31);
        var stable = restored.Placements.Single(p => p.Id == 32);
        check(new HexCoordinates(moved.Q, moved.R) != affected.Value
            && moved.Rotation == 4 && moved.Stored.Single() == new ItemAmount("stone", "Stone", 7)
            && ValeScenery.HasVisualClearance(new(moved.X, moved.Z), probeRadius)
            && moved.X < Vale.RiverX(moved.Z)
            && Vector2.Distance(new(moved.X, moved.Z), affected.Value.Center()) < 5,
            "an obstructed old crate is moved to nearby clear ground without losing contents or rotation");
        check(new HexCoordinates(stable.Q, stable.R) == safe && stable.Rotation == 2
            && stable.Stored.Single().Id == "copper" && stable.Stored.Single().Count == 3
            && restored.Inventory.Single().Count == 2 && restored.Nodes.Single(n => n.Id == 6).Remaining == 2
            && game.Built && game.Bell && game.GuardHp == 0,
            "clear old structures stay in place and crossing, harvest, and inventory progress survive");
        var reopened = Snapshot(Journey.Load(game.SaveGame()));
        check(reopened.Placements.Select(p => (p.Id, p.Q, p.R, p.Rotation))
            .SequenceEqual(restored.Placements.Select(p => (p.Id, p.Q, p.R, p.Rotation))),
            "a subsequent load keeps the migrated structures in the same cells");
    }
}
