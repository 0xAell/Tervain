using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using Tervain;

internal static class BitCraftPathCornerChecks
{
    internal static void Run(Action<bool, string> check)
    {
        Vector2 start = new(0, 0), corner = new(2, 0), end = new(2, 2);
        bool Fence(Vector2 a, Vector2 b) => b.X != end.X || a.Y != start.Y || b.Y < 1.3f || a.X > 1.4f;
        var cut = PathCorners.CutCorners([start, corner, end], Fence, Fence);
        check(cut.Count > 2 && !cut.Contains(corner) && cut[0] == start && cut[^1] == end
            && EverySegment(cut, Fence) && PathLength(cut) < 4,
            "BitCraft corner scoring finds a smaller valid chord when a fence blocks a larger cut");

        var blocked = PathCorners.CutCorners([start, corner, end], (_, _) => true, (_, _) => false);
        check(blocked.SequenceEqual([start, corner, end]),
            "a corner crossing a surface transition preserves the accepted walking path");

        var zigzag = new List<Vector2> { start, corner, end, new(4, 2), new(4, 4) };
        var rounded = PathCorners.CutCorners(zigzag, (_, _) => true, (_, _) => true);
        check(rounded[0] == zigzag[0] && rounded[^1] == zigzag[^1] &&
            rounded.Distinct().Count() == rounded.Count && PathLength(rounded) < PathLength(zigzag),
            "consecutive BitCraft cuts leave room for another corner and preserve both endpoints");

        Vector2 lodgeLeft = new(7.25f, -8.9f), lodgeRight = new(12.8f, -8.9f);
        var navigator = new Navigator();
        var route = navigator.Route(lodgeLeft, lodgeRight, built: true);
        check(route.Count > 1 && route[^1] == lodgeRight &&
            EverySegment(route.Prepend(lodgeLeft).ToList(), (a, b) => Vale.Segment(a, b, true)),
            "live navigation rounds a lodge detour while honoring swept collision and the clicked destination");
    }

    static bool EverySegment(List<Vector2> path, Func<Vector2, Vector2, bool> valid) =>
        path.Zip(path.Skip(1), valid).All(step => step);

    static float PathLength(List<Vector2> path) =>
        path.Zip(path.Skip(1), Vector2.Distance).Sum();
}
