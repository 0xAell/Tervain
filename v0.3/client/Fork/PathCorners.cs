// Adapted from Clockwork Labs' WorldPathFinder.CutCorners, Apache-2.0.
// The Vale uses System.Numerics, a smaller hex scale, and its own terrain and collision checks.
using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

internal static class PathCorners
{
    const float DistanceScale = HexCoordinates.OuterRadius / (10f / 3f);
    const float MinCornerAngle = 10;
    const float MinCutDistance = .5f * DistanceScale;
    const float MaxCutDistance = 20 * DistanceScale;
    const float MinSegmentDistance = .1f * DistanceScale;
    const int StepsPerSegment = 5;

    // 'path' includes both endpoints. Callers continue to own which terrain transitions and footprints are legal.
    internal static List<Vector2> CutCorners(List<Vector2> path, Func<Vector2, Vector2, bool> canTraverse,
        Func<Vector2, Vector2, bool> canCutPath)
    {
        if (path.Count < 3) return path;

        var result = new List<Vector2>(path.Count * 2) { path[0] };
        for (int i = 1; i < path.Count - 1; i++)
        {
            var start = result[^1];
            var corner = path[i];
            var end = path[i + 1];
            if (!TryCut(start, corner, end, i == path.Count - 2, canTraverse, canCutPath,
                    out var entry, out var exit))
            {
                if (start != corner) result.Add(corner);
                continue;
            }

            if (start != entry) result.Add(entry);
            if (exit != result[^1]) result.Add(exit);
        }

        if (result[^1] != path[^1]) result.Add(path[^1]);
        return result;
    }

    static bool TryCut(Vector2 start, Vector2 corner, Vector2 end, bool lastCorner,
        Func<Vector2, Vector2, bool> canTraverse, Func<Vector2, Vector2, bool> canCutPath,
        out Vector2 entry, out Vector2 exit)
    {
        entry = corner;
        exit = corner;
        var toStart = start - corner;
        var toEnd = end - corner;
        var startLength = toStart.Length();
        var endLength = toEnd.Length();
        var maxDistance1 = Math.Min(startLength, MaxCutDistance);
        // Reserve half of the outgoing segment for the next corner.
        var maxDistance2 = Math.Min(endLength / (lastCorner ? 1 : 2), MaxCutDistance);
        if (maxDistance1 < MinSegmentDistance || maxDistance2 < MinSegmentDistance) return false;

        var d1 = toStart / startLength;
        var d2 = toEnd / endLength;
        if (Angle(-d1, d2) <= MinCornerAngle) return false;
        var maxCut = (d1 * maxDistance1 - d2 * maxDistance2).Length();
        if (maxCut < MinCutDistance) return false;

        float bestScore = 0;
        for (int j1 = 1; j1 <= StepsPerSegment; j1++)
        {
            var first = j1 == StepsPerSegment && maxDistance1 == startLength
                ? start : corner + d1 * (j1 * maxDistance1 / StepsPerSegment);
            if (first != start && !canTraverse(start, first)) continue;

            for (int j2 = 1; j2 <= StepsPerSegment; j2++)
            {
                var second = j2 == StepsPerSegment && maxDistance2 == endLength
                    ? end : corner + d2 * (j2 * maxDistance2 / StepsPerSegment);
                var chord = second - first;
                var distance = chord.Length();
                if (distance < MinCutDistance || !canCutPath(first, second)
                    || (second != end && !canTraverse(second, end))) continue;

                // Favor a longer cut and penalize an uneven pair of turns, as in the upstream search.
                var heading = chord / distance;
                var angleDiff = MathF.Abs(Angle(heading, -d1) - Angle(-heading, -d2));
                var score = distance / maxCut + (1f - angleDiff / 30f) / 4f;
                if (score <= bestScore) continue;
                bestScore = score;
                entry = first;
                exit = second;
            }
        }
        return bestScore > 0;
    }

    static float Angle(Vector2 a, Vector2 b) =>
        MathF.Acos(Math.Clamp(Vector2.Dot(a, b), -1f, 1f)) * (180f / MathF.PI);
}
