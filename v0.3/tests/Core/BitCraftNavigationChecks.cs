using System;
using System.Collections.Generic;
using System.Numerics;
using Tervain;

internal static class BitCraftNavigationChecks
{
    public static void Run(Action<bool, string> check)
    {
        var navigator = new Navigator();
        var bank = Vale.Sites[3].At;
        var opposite = new Vector2(8, 0);
        check(navigator.Approach(bank, opposite, 1.2f, built: false).Count == 0,
            "an unreachable interaction does not return a partial route into the unbridged river");
        var crossed = navigator.Approach(bank, opposite, 1.2f, built: true);
        check(FollowsLegalSegments(bank, crossed, built: true) && Vale.InReach(crossed[^1], opposite, 1.2f, built: true),
            "the repaired crossing lets the same interaction search reach a valid bank hex");

        var start = new Vector2(7.2f, -8.9f);
        var target = new Vector2(12.5f, -8.9f);
        const float reach = 1.35f;
        var approach = navigator.Approach(start, target, reach, built: true);
        check(approach.Count > 1 && FollowsLegalSegments(start, approach, built: true) &&
            Vale.InReach(approach[^1], target, reach, built: true),
            "one goal-set search routes around the lodge to an open interaction hex");
        var priorGoal = approach[^1];
        bool Occupied(Vector2 point) => Vector2.DistanceSquared(point, priorGoal) < .25f;
        var detour = navigator.Approach(start, target, reach, built: true, Occupied);
        check(FollowsLegalSegments(start, detour, built: true, Occupied) && detour[^1] != priorGoal &&
            Vale.InReach(detour[^1], target, reach, built: true, Occupied),
            "the interaction search finds another reachable goal when the previously chosen hex is occupied");
        var still = navigator.Approach(detour[^1], target, reach, built: true, Occupied);
        check(still.Count == 1 && still[0] == detour[^1], "an interaction already in range keeps the traveler's world position");
    }

    static bool FollowsLegalSegments(Vector2 start, IEnumerable<Vector2> path, bool built,
        Func<Vector2, bool> occupied = null)
    {
        bool found = false;
        foreach (var waypoint in path)
        {
            if (!Vale.Segment(start, waypoint, built, occupied)) return false;
            start = waypoint;
            found = true;
        }
        return found;
    }
}
