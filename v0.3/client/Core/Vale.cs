using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

public sealed record Landmark(string Id, string Name, float X, float Z, float Reach, float ApproachX, float ApproachZ)
{
    public Vector2 At => new(X, Z);
    public Vector2 Approach => At + new Vector2(ApproachX, ApproachZ);
}

public static class Vale
{
    public static readonly Vector2 Arrival = new(-10, 3);
    public static readonly Landmark[] Sites = [
        new("timber","Stormfall timber",-13, -1, 1.9f,0,1.29f),
        new("rush","River rushes",-4.45f, 4.8f, 1.8f,-.83f,.12f),
        new("bench","Ferryman’s bench",-8, -5, 2.1f,0,1.24f),
        new("bridge","Broken crossing",-2.65f, 0, 2.2f,0,0),
        new("bell","Rillford bell",12, -3.8f, 2.4f,-1.13f,.72f),
        new("ferryman","Torren the ferryman",-5.9f,-2.4f,1.7f,.76f,.75f),
        new("reeve","Mara Venn",-9.25f,.35f,1.6f,.12f,1.06f)
    ];

    public static float RiverX(float z) => 1.65f + 1.15f * MathF.Sin(z * 0.13f) + 0.43f * MathF.Sin(z * 0.32f);
    public static float Bank(float x, float z) => MathF.Abs(x - RiverX(z)) - (2.25f + 0.33f * MathF.Cos(z * 0.21f));
    static float Smooth(float a, float b, float x) { var t = Math.Clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

    public static float Track(float x, float z)
    {
        var main = MathF.Abs(z - (.45f * MathF.Sin(x * .57f) + .55f));
        if (x < -7) return MathF.Min(main, MathF.Abs(x + 8 + (z + 2) * .17f) + MathF.Max(0, z - 1) * 1.3f);
        if (x > 6) return MathF.Min(main, MathF.Abs(x - 10.4f + z * .18f) + MathF.Max(0, z - 1));
        return main;
    }

    internal static float Geography(float x, float z)
    {
        var shore = Bank(x, z);
        var meadow = 0.57f + 0.17f * MathF.Sin(x * .36f + z * .12f) + .12f * MathF.Cos(z * .45f);
        var hill = Smooth(13, 32, MathF.Abs(z)) * (1.9f + 1.3f * MathF.Sin(x * .19f))
            + Smooth(19, 40, MathF.Abs(x)) * (2.7f + 1.7f * MathF.Sin(z * .20f));
        return -.85f + Smooth(-.95f, 2.4f, shore) * (meadow + hill + .85f);
    }
    public static float Ground(float x, float z) => HexWorld.ElevationAt(new(x, z));
    public static bool Deck(Vector2 at, float padding = 0) =>
        at.X >= -2.9f - padding && at.X <= 6.3f + padding && MathF.Abs(at.Y) <= 1.03f + padding;
    public static float Surface(Vector2 p, bool built) => built && Deck(p) ? MathF.Max(.70f, Ground(p.X, p.Y)) : Ground(p.X, p.Y);

    public static float SpeedFactor(Vector2 point, Vector2 heading, bool built)
    {
        const float probe = .34f;
        if (built && Deck(point)) return 1;
        var grade = (Surface(point + heading * probe, built) - Surface(point, built)) / probe;
        var slope = MathF.Max(grade, -grade * .44f);
        var shore = 1 - Smooth(.34f, 1.46f, Bank(point.X, point.Y));
        return 1 - MathF.Min(.20f, slope * .19f + shore * .10f);
    }

    const float BodyRadius = .18f;
    const float MaximumSlope = .82f;
    const float BridgeStep = .40f;

    static readonly (float X, float Z, float HalfX, float HalfZ)[] Structures =
    [
        (-12, -6.8f, 2, 1.55f), (10, -8.9f, 1.9f, 1.5f), (15, 2.1f, 2.05f, 1.65f),
        (-13, -1, 1.30f, .56f), (-8, -5, .94f, .44f), (12, -3.8f, .78f, .45f),
    ];
    // Only stems and solid props collide. Canopies, flowers and thin reeds overhang the walkable ground.
    static readonly (float X, float Z, float Radius)[] Props =
    [
        (-19, -8, .42f), (-15, -13, .54f), (-5, -11, .35f), (-3, -9, .43f),
        (6, -11, .53f), (15, -5, .36f), (18, 6, .56f), (-18, 3, .49f),
        (-15, 8, .36f), (-5, 10, .44f), (-8, -13, .54f), (13, 10, .42f),
        (-18, 9, .29f), (-17, 11, .29f), (-3.9f, -9, .29f), (-8, 10, .29f),
        (19, -5, .29f), (20, -8, .29f), (-19, -5, .29f), (16, 12, .29f),
        (-9.4f, -5.8f, .36f), (-10, -4.83f, .32f), (13.3f, 3.9f, .32f), (13, -8.2f, .36f),
        (-7.25f, -6.25f, .36f), (-4.55f, -3.95f, .15f), (-3.35f, -1.6f, .12f), (6.34f, 1.56f, .12f),
    ];

    static bool Near(Vector2 p, float x, float z, float distance) =>
        Vector2.DistanceSquared(p, new(x, z)) < distance * distance;

    static bool Collides(Vector2 p, float clearance = BodyRadius)
    {
        foreach (var (x, z, halfX, halfZ) in Structures)
        {
            var side = MathF.Max(0, MathF.Abs(p.X - x) - halfX);
            var end = MathF.Max(0, MathF.Abs(p.Y - z) - halfZ);
            if (side * side + end * end < clearance * clearance) return true;
        }
        foreach (var (x, z, radius) in Props)
            if (Near(p, x, z, radius + clearance)) return true;
        return Vector2.DistanceSquared(p, Sites[5].At) < .22f || Vector2.DistanceSquared(p, Sites[6].At) < .22f;
    }

    internal static bool HasFixtureClearance(Vector2 at, float clearance) => !Collides(at, clearance);

    internal static bool NearLandmark(Vector2 at, float padding)
    {
        foreach (var site in Sites)
            if (Near(at, site.X, site.Z, .55f + padding) || Near(at, site.Approach.X, site.Approach.Y, .40f + padding)) return true;
        return false;
    }

    public static bool CanStand(Vector2 p, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(p) || occupied?.Invoke(p) == true) return false;
        if (built && Deck(p)) return true;
        return Bank(p.X, p.Y) > .38f && HexWorld.TileAt(p).Kind != HexGroundKind.Water && !Collides(p);
    }

    public static bool Segment(Vector2 start, Vector2 end, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(start) || !HexWorld.InPlayArea(end)) return false;
        var distance = Vector2.Distance(start, end);
        var steps = Math.Max(1, (int)MathF.Ceiling(distance / .16f));
        var previous = start;
        var height = Surface(start, built);
        for (var i = 1; i <= steps; i++)
        {
            var sample = Vector2.Lerp(start, end, (float)i / steps);
            if (!CanStand(sample, built, occupied)) return false;
            var nextHeight = Surface(sample, built);
            var limit = built && Deck(previous) != Deck(sample) ? BridgeStep : .038f + distance / steps * MaximumSlope;
            if (MathF.Abs(nextHeight - height) > limit) return false;
            previous = sample;
            height = nextHeight;
        }
        return true;
    }

    public static bool InReach(Vector2 from, Vector2 target, float reach, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(from) || !HexWorld.InPlayArea(target) || !float.IsFinite(reach) || reach < 0) return false;
        var to = target - from;
        var distance = to.Length();
        if (distance > reach) return false;
        if (distance < .001f) return CanStand(from, built, occupied);
        var direction = to / distance;
        var inset = InteractionInset(target, direction);
        return distance <= inset ? CanStand(from, built, occupied)
            : Segment(from, target - direction * inset, built, occupied);
    }

    static float InteractionInset(Vector2 target, Vector2 direction)
    {
        // Stop visibility checks at the object face, outside its player-radius margin.
        foreach (var (x, z, halfX, halfZ) in Structures)
        {
            if (!Near(target, x, z, .01f)) continue;
            var side = (halfX + BodyRadius) / MathF.Abs(direction.X);
            var end = (halfZ + BodyRadius) / MathF.Abs(direction.Y);
            return MathF.Max(.72f, MathF.Min(side, end) + .035f);
        }
        return .72f;
    }

    public static Vector2 NearestStandable(Vector2 position, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(position)) return Arrival;
        bool OnSavedBank(Vector2 p) => built || (p.X < RiverX(p.Y)) == (position.X < RiverX(position.Y));
        if (CanStand(position, built, occupied)) return position;
        return HexWorld.Cells.Select(t => t.Center)
            .Where(p => OnSavedBank(p) && CanStand(p, built, occupied))
            .OrderBy(p => Vector2.DistanceSquared(p, position)).FirstOrDefault(Arrival);
    }
}

public sealed class Navigator
{
    readonly PathFinder<HexCoordinates>.PathFinderState search = new();
    public List<Vector2> Route(Vector2 from, Vector2 to, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(from) || !Vale.CanStand(to, built, occupied)) return [];
        if (Vale.Segment(from, to, built, occupied)) return [to];
        var start = HexCoordinates.FromPosition(from);
        var end = HexCoordinates.FromPosition(to);
        HexCoordinates? Snap(HexCoordinates hex, Vector2 exact)
        {
            foreach (var c in hex.ImmediateNeighbors().Prepend(hex).OrderBy(c => Vector2.DistanceSquared(c.Center(), exact)))
                if (Vale.CanStand(c.Center(), built, occupied) && Vale.Segment(exact, c.Center(), built, occupied)) return c;
            return null;
        }
        var a = Snap(start, from); var b = Snap(end, to);
        if (!a.HasValue || !b.HasValue) return [];
        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates h)
        {
            var position = h.Center();
            foreach (var n in h.ImmediateNeighbors())
            {
                var destination = n.Center();
                if (Vale.Segment(position, destination, built, occupied))
                    yield return new() { Value = n, Distance = 1 + .42f * MathF.Abs(Vale.Surface(position, built) - Vale.Surface(destination, built)) };
            }
        }
        search.Reset();
        var nodes = PathFinder<HexCoordinates>.ShortestPathToTarget(a.Value, b.Value, h => h.DistanceTo(b.Value),
            Edges, h => h != b.Value, search, 3200, false);
        if (nodes is null) return [];
        var raw = nodes.Select(n => n.Center()).Append(to).ToList();
        var result = new List<Vector2>();
        var anchor = from;
        for (var i = 0; i < raw.Count;)
        {
            var last = i;
            while (last + 1 < raw.Count && Vale.Segment(anchor, raw[last + 1], built, occupied)) last++;
            result.Add(raw[last]); anchor = raw[last]; i = last + 1;
        }
        return result;
    }

    public List<Vector2> Approach(Vector2 from, Vector2 target, float reach, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(from) || !HexWorld.InPlayArea(target) || !float.IsFinite(reach) || reach <= 0) return [];
        if (Vale.InReach(from, target, reach, built, occupied)) return [from];
        var at = HexCoordinates.FromPosition(target);
        var extent = Math.Clamp((int)MathF.Ceiling(reach / (HexCoordinates.OuterRadius * 1.5f)) + 1, 1, 12);
        var candidates = new List<Vector2>();
        for (var z = -extent; z <= extent; z++)
        for (var x = -extent; x <= extent; x++)
        {
            var candidate = new HexCoordinates(at.X + x, at.Z + z).Center();
            if (Vale.CanStand(candidate, built, occupied) && Vale.InReach(candidate, target, reach, built, occupied))
                candidates.Add(candidate);
        }
        foreach (var candidate in candidates.OrderBy(p => Vector2.DistanceSquared(p, from)))
        {
            var route = Route(from, candidate, built, occupied);
            if (route.Count > 0) return route;
        }
        return [];
    }
}
