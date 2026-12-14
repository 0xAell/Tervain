using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SceneryPiece(string Id, string Slot, float X, float Z, float Scale, float Yaw,
    float Clearance, float GroundRadius)
{
    [JsonIgnore] public Vector2 At => new(X, Z);
}

public readonly record struct SceneryReservation(Vector2 At, float Radius);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(SceneryPiece[]))]
internal partial class SceneryJsonContext : JsonSerializerContext { }

public static class ValeScenery
{
    public const float Gap = .32f;
    public const float StructureRadius = .45f;

    // Resource positions are keyed by their long-lived gathering IDs, in the same order as NodeSeeds.
    // The sites that changed have more space around the houses, the west fence, and the driftwood.
    public static IReadOnlyList<HexCoordinates> NodeCells { get; } = Array.AsReadOnly<HexCoordinates>(
    [
        new(-20, 6), new(-10, 10), new(-17, 6), new(-14, -6),
        new(-1, -8), new(-12, 11), new(-13, 7), new(1, -14),
        new(-12, -12), new(22, -10), new(4, 9), new(6, 11),
        new(13, -6), new(9, 6), new(14, 9), new(21, -5),
    ]);

    // Horizontal envelopes of the centered, height-normalized meshes, after the runtime node scale.
    static readonly float[] NodeRadii =
        [1.24f, .97f, .51f, .51f, .33f, .33f, .28f, 1.24f, .48f, 1.24f, .97f, .51f, .33f, .28f, .48f, .51f];
    public static IReadOnlyList<SceneryReservation> NodePads { get; } = Array.AsReadOnly(
        NodeCells.Select((cell, index) => new SceneryReservation(cell.Center(), NodeRadii[index])).ToArray());

    static readonly SceneryReservation[] Landing =
    [
        new(new(-3.35f, -1.6f), .72f), new(new(6.34f, 1.56f), .72f),
        new(new(1.6f, 5.6f), 1.95f),
    ];
    internal static readonly Vector2[] PaddockPosts = Enumerable.Range(0, 7)
        .Select(i => new Vector2(-19 + i * .98f, -3.3f + .19f * MathF.Sin(i))).ToArray();
    static readonly SceneryReservation[] Fence = PaddockPosts.Select(post => new SceneryReservation(post, .25f))
        .Concat(PaddockPosts.Skip(1).Select((post, i) => new SceneryReservation((PaddockPosts[i] + post) / 2, .25f)))
        .ToArray();

    // Each rock formation has three offset slabs. Reserve the full visible lip of each.
    static readonly SceneryReservation[] Ledges = new (float X, float Z, float Size)[]
    {
        (-7.5f, -17, 2.2f), (-12, -21, 3.1f), (-4, -23, 2.6f),
        (6, -19, 2.6f), (10, -24, 3.4f), (14, -20, 2.45f), (22, -17, 3.3f),
    }.SelectMany(ledge => new SceneryReservation[]
    {
        new(new(ledge.X, ledge.Z), 1.85f * ledge.Size),
        new(new(ledge.X - .61f * ledge.Size, ledge.Z - .16f * ledge.Size), 1.09f * ledge.Size),
        new(new(ledge.X + 1.06f * ledge.Size, ledge.Z + .20f * ledge.Size), .98f * ledge.Size),
    }).ToArray();
    static readonly SceneryReservation[] LandmarkPads = Vale.Sites
        .Select((site, i) => new SceneryReservation(site.At,
            i switch
            {
                0 => 1.18f, 2 => 1.41f, 4 => 1.37f, 7 => .75f, 9 => .72f, 10 => .64f,
                11 => 1.50f, 33 => .90f, 34 => 1.23f, >= 12 => .85f, _ => .55f,
            })).ToArray();
    static readonly SceneryReservation[] Fixtures = Landing.Concat(Fence).Concat(LandmarkPads).ToArray();

    static readonly SceneryPiece[] Layout = Design().ToArray();
    public static IReadOnlyList<SceneryPiece> Pieces { get; } = Array.AsReadOnly(Layout);
    internal static readonly SceneryPiece[] SolidProps = Layout
        .Where(p => p.GroundRadius > 0 && !IsBuilding(p.Slot) &&
            MathF.Abs(p.X) < HexWorld.PlayWidth + 1 && MathF.Abs(p.Z) < HexWorld.PlayDepth + 1)
        .ToArray();
    static readonly string BrowserLayout = JsonSerializer.Serialize(Layout, SceneryJsonContext.Default.SceneryPieceArray);
    public static string Read() => BrowserLayout;

    public static bool IsBuilding(string slot) => slot is "cottage" or "reedhouse" or "posthouse";
    static bool IsTree(string slot) => slot is "pine" or "oak" or "birch";

    static bool Clear(Vector2 at, float radius, Vector2 center, float other)
    {
        float separation = radius + other + Gap;
        return Vector2.DistanceSquared(at, center) >= separation * separation;
    }

    public static bool HasVisualClearance(Vector2 at, float radius) =>
        Layout.All(piece => Clear(at, radius, piece.At, piece.Clearance))
        && NodePads.All(node => Clear(at, radius, node.At, node.Radius))
        && Fixtures.All(fixture => Clear(at, radius, fixture.At, fixture.Radius));

    static IEnumerable<SceneryPiece> Design()
    {
        List<SceneryPiece> pieces =
        [
            new("ferryman-cottage", "cottage", -12, -6.8f, 1, 0, 3.18f, 2.55f),
            new("reedhouse", "reedhouse", 10, -8.9f, .96f, .03f, 2.78f, 2.35f),
            new("waystation", "posthouse", 15, 2.1f, 1.04f, -.06f, 2.86f, 2.25f),
        ];
        var fixtures = NodePads.Concat(Fixtures).Concat(Ledges)
            .Concat(Vale.Sites.Select(s => new SceneryReservation(s.Approach, .44f)))
            .Append(new(Vale.Arrival, .67f)).ToArray();

        void Dress(string slot, float x, float z, float scale, float yaw, bool shore = false, bool adjust = true)
        {
            var (full, baseRadius) = slot switch
            {
                "pine" => (1.90f, .31f), "oak" => (2.89f, .49f), "birch" => (1.70f, .34f),
                "stone" => (.62f, .50f), "crate" => (.62f, .61f), "barrel" => (.39f, .39f),
                "sign" => (.65f, .15f), "shrub" => (.63f, .24f), "nettle" => (.38f, 0),
                "rush" => (.45f, 0), "relief-canopy" => (1.3f, .72f), "shoring-rack" => (.94f, .52f),
                "common-oven" => (.62f, .44f), "weaver-loom" => (.66f, .40f),
                "herb-garden" => (.72f, .44f), "camp-hearth" => (.56f, .34f),
                _ => throw new ArgumentOutOfRangeException(nameof(slot)),
            };
            var origin = new Vector2(x, z);
            var radius = full * scale;
            float minBank = shore ? -.12f : IsTree(slot) ? 1.2f : .70f;
            bool Fits(Vector2 at) =>
                Vale.Bank(at.X, at.Y) > minBank
                && (at.X < Vale.RiverX(at.Y)) == (origin.X < Vale.RiverX(origin.Y))
                && !Vale.Deck(at, radius + .25f)
                && (shore || Vale.Track(at.X, at.Y) > (IsTree(slot) ? 1.45f : .90f))
                && pieces.All(p => Clear(at, radius, p.At, p.Clearance))
                && fixtures.All(p => Clear(at, radius, p.At, p.Radius));
            var position = origin;
            if (!Fits(position))
            {
                if (!adjust) return;
                bool found = false;
                for (int i = 0; i < 18; i++)
                {
                    var turn = i * 2.3999632f;
                    var distance = .54f * MathF.Sqrt(i + 1);
                    position = origin + new Vector2(MathF.Cos(turn), MathF.Sin(turn)) * distance;
                    if (Fits(position)) { found = true; break; }
                }
                if (!found) return;
            }
            pieces.Add(new(slot + "-" + pieces.Count, slot, position.X, position.Y, scale, yaw,
                radius, baseRadius * scale));
        }

        Dress("relief-canopy", -17.45f, 2.4f, 1, -.15f);
        Dress("shoring-rack", -6.5f, 3.7f, 1, .25f);
        Dress("common-oven", -15.35f, -2.1f, 1, .16f);
        Dress("weaver-loom", -18.05f, -1.55f, 1, .24f);
        Dress("herb-garden", -6.35f, 6.45f, 1, -.22f);
        Dress("camp-hearth", -15.1f, 3.25f, 1, .18f);

        // Keep the road and door approaches open. Grove sizes vary, with short birches at their edges.
        foreach (var (slot, x, z, scale, yaw) in new (string, float, float, float, float)[]
        {
            ("oak", -19, -7.9f, .87f, .48f), ("pine", -14, -12.4f, .82f, 1.05f),
            ("birch", -8, -14.1f, .83f, 1.53f), ("oak", -7.1f, -7.6f, .76f, .87f),
            ("pine", -4.4f, -13.8f, .72f, 2.4f), ("birch", -4, -4.9f, .80f, 1.6f),
            ("oak", -15, 8.35f, .69f, 1.1f), ("birch", -11.4f, 6.8f, .72f, .33f),
            ("pine", -18.6f, 9.9f, .82f, .60f), ("pine", -19.2f, 3.9f, .79f, 1.8f),
            ("oak", -12, 12.5f, .82f, .95f), ("birch", -4.8f, 12.8f, .79f, 2.25f),
            ("pine", 5.8f, -11.6f, .86f, 2.2f), ("oak", 14.8f, -13.7f, .83f, 3.2f),
            ("birch", 18.7f, -10.6f, .90f, .5f), ("pine", 20, -6.4f, .82f, 1.7f),
            ("birch", 6.2f, -4.9f, .70f, .8f), ("oak", 19.5f, 3.4f, .87f, 1.2f),
            ("oak", 14.3f, 10.7f, .80f, 1.9f), ("birch", 7, 12.1f, .83f, .84f),
            ("pine", 18.3f, 12.2f, .78f, .92f),
        }) Dress(slot, x, z, scale, yaw);

        foreach (var (slot, x, z, scale, yaw) in new (string, float, float, float, float)[]
        {
            ("crate", -15.9f, -7.1f, .79f, .35f), ("barrel", -9.25f, -2.80f, .86f, .2f),
            ("crate", 13.7f, -8.3f, .82f, .65f), ("barrel", 15.8f, 5.3f, .88f, .35f),
            ("sign", -5.15f, -3.65f, .94f, .47f),
            ("shrub", -15.2f, 3.5f, .86f, .4f), ("nettle", -13, 7.8f, .87f, 1f),
            ("shrub", -10.4f, 9.75f, .91f, 2.7f), ("nettle", -6.3f, 4.8f, .90f, .4f),
            ("shrub", -7.3f, -6.4f, .9f, .5f), ("shrub", 8.4f, 4.6f, .79f, .94f),
            ("nettle", 16.5f, -2.6f, .85f, .8f), ("shrub", 13.7f, -6.2f, .80f, .90f),
            ("shrub", 16.2f, 8.5f, .91f, .4f), ("nettle", 8.6f, 10.6f, .9f, .3f),
        }) Dress(slot, x, z, scale, yaw);

        // Scalar edge offsets follow the river. Between them are sheltered gaps and clear views of the current.
        for (var i = 0; i < 13; i++)
        {
            var z = -14 + i * 2.45f;
            for (var side = -1; side <= 1; side += 2)
            {
                var at = z + side * .38f;
                var center = Vale.RiverX(at);
                var edge = center + side * (-Vale.Bank(center, at) + .32f);
                Dress("stone", edge, at, .63f + .23f * MathF.Abs(MathF.Sin(i * 1.4f)), i * .87f, true, false);
                Dress("rush", edge + side * .75f, at + 1.22f, .58f + .16f * MathF.Abs(MathF.Cos(i)), i * 1.4f, true, false);
            }
        }

        var random = new BitCraft.CommonRNG(61204);
        for (var row = 0; row < 4; row++)
        for (var column = -7; column <= 7; column++)
        {
            var x = column * 4.6f + (row % 2) * 2.2f + (float)(random.NextDouble01() - .5) * 1.35f;
            var z = -15.5f - row * 5.3f + (float)(random.NextDouble01() - .5) * 1.45f;
            var scale = .69f + (float)random.NextDouble01() * .29f;
            Dress("pine", x, z, scale, (float)random.NextDouble01() * MathF.PI * 2, adjust: false);
        }
        return pieces;
    }
}
