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

    public static float Ground(float x, float z)
    {
        var shore = Bank(x, z);
        var meadow = 0.57f + 0.17f * MathF.Sin(x * .36f + z * .12f) + .12f * MathF.Cos(z * .45f);
        var hill = Smooth(13, 32, MathF.Abs(z)) * (1.9f + 1.3f * MathF.Sin(x * .19f))
            + Smooth(19, 40, MathF.Abs(x)) * (2.7f + 1.7f * MathF.Sin(z * .20f));
        return -.85f + Smooth(-.95f, 2.4f, shore) * (meadow + hill + .85f);
    }
    public static bool Deck(Vector2 at) => at.X >= -2.9f && at.X <= 6.3f && MathF.Abs(at.Y) <= 1.03f;
    public static float Surface(Vector2 p, bool built) => built && Deck(p) ? MathF.Max(.70f, Ground(p.X, p.Y)) : Ground(p.X, p.Y);

    // Footprints correspond to the permanent buildings, whatever model occupies their slots.
    static bool InHut(Vector2 p, float x, float z, float halfX, float halfZ) =>
        MathF.Abs(p.X - x) < halfX + .18f && MathF.Abs(p.Y - z) < halfZ + .18f;
    public static bool CanStand(Vector2 p, bool built)
    {
        if (!float.IsFinite(p.X) || !float.IsFinite(p.Y) || MathF.Abs(p.X) > 20.2f || MathF.Abs(p.Y) > 13.2f) return false;
        if (built && Deck(p)) return true;
        return Bank(p.X, p.Y) > .38f && !InHut(p, -12, -6.8f, 2, 1.55f)
            && !InHut(p, 10, -8.9f, 1.9f, 1.5f) && !InHut(p, 15, 2.1f, 2.05f, 1.65f)
            && !InHut(p, -13, -1, 1.30f, .56f) && !InHut(p, -8, -5, .94f, .44f)
            && !InHut(p, 12, -3.8f, .78f, .45f) && Vector2.DistanceSquared(p, Sites[5].At) > .22f
            && Vector2.DistanceSquared(p, Sites[6].At) > .22f;
    }
    public static bool Segment(Vector2 start, Vector2 end, bool built)
    {
        var steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(start, end) / .24f));
        for (var i = 1; i <= steps; i++)
            if (!CanStand(Vector2.Lerp(start, end, (float)i / steps), built)) return false;
        return true;
    }
}

public sealed class Navigator
{
    readonly PathFinder<HexCoordinates>.PathFinderState search = new();
    public List<Vector2> Route(Vector2 from, Vector2 to, bool built)
    {
        if (!Vale.CanStand(to, built)) return [];
        if (Vale.Segment(from, to, built)) return [to];
        var start = HexCoordinates.FromPosition(from);
        var end = HexCoordinates.FromPosition(to);
        HexCoordinates? Snap(HexCoordinates hex, Vector2 exact)
        {
            foreach (var c in hex.ImmediateNeighbors().Prepend(hex).OrderBy(c => Vector2.DistanceSquared(c.Center(), exact)))
                if (Vale.CanStand(c.Center(), built) && Vale.Segment(exact, c.Center(), built)) return c;
            return null;
        }
        var a = Snap(start, from); var b = Snap(end, to);
        if (!a.HasValue || !b.HasValue) return [];
        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates h)
        {
            foreach (var n in h.ImmediateNeighbors())
                if (Vale.Segment(h.Center(), n.Center(), built))
                    yield return new() { Value = n, Distance = 1 };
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
            while (last + 1 < raw.Count && Vale.Segment(anchor, raw[last + 1], built)) last++;
            result.Add(raw[last]); anchor = raw[last]; i = last + 1;
        }
        return result;
    }
}
