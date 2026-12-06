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
        new("reeve","Mara Venn",-9.25f,.35f,1.6f,.12f,1.06f),
        new("westbank-notice","Westbank notice board",-11,1.9f,1.75f,0,.85f),
        new("dispatch-satchel","Lost dispatch satchel",-8,5,1.45f,-.65f,0),
        new("landing-marker","Landing marker lamp",-3.7f,2.75f,1.55f,-.72f,0),
        new("rillford-waystation","Rillford waystation",14.75f,4.15f,1.70f,0,.65f),
        new("grain-wagon","Stalled grain wagon",-15.7f,.55f,1.65f,0,.85f),
        new("flood-watch", "Old flood post", -5.45f, 1.05f, 1.45f, -.65f, .4f),
        new("aldric-parley", "East watch rail", 4.72f, .76f, 1.25f, -.72f, -.7f),
        new("spring-intake", "Sister Edda’s spring intake", 9.6f, 7.9f, 1.65f, -.7f, .4f),
        new("cracked-sluice", "Cracked sluice", 6.8f, 10.25f, 1.75f, 0, -.95f),
        new("quarry-permit", "Darin’s quarry tally", 16.9f, 8.4f, 1.65f, -.75f, .3f),
        new("water-council", "Rillford water council", 17.55f, 4.5f, 1.75f, .1f, 1.05f),
        new("halvar-ring", "Willow roots below the ferry", -5.9f, 8.8f, 1.35f, -.7f, .25f),
        new("hill-road", "Three Roads junction", 18.05f, 1.0f, 1.55f, .65f, -.5f),
        .. ExpeditionLandmarks(NeonExpeditions.Regions.SelectMany(region => region.Stops).Append(NeonExpeditions.Finale)),
        new("threefold-shrine", "Threefold shrine", -14.7f, 6.35f, 1.55f, 0, .85f),
        new("westbank-market", "Westbank market", -13.2f, 2.08f, 1.72f, 1.22f, .42f),
    ];

    internal static Landmark[] ExpeditionLandmarks(IEnumerable<ExpeditionStop> stops)
    {
        // Vale.Sites and the client use the numeric site ID as the array index.
        const int firstExpeditionSite = 20;
        (int Site, string Id, float X, float Z)[] positions =
        [
            (20, "alder-seep", -16.8f, -5.8f), (21, "millhaven-wharf", -18.2f, -8.7f),
            (22, "grain-ramp", -15.9f, -11.0f), (23, "bramblekeep", -10.45f, -10.7f),
            (24, "windrow", 7.13f, -7.5f), (25, "ancestor-cairn", 15.15f, -7.9f),
            (26, "kragholt", 17.6f, -9.85f), (27, "frost-spire", 12.7f, -11.1f),
            (28, "redstep", -9.9f, 7.2f), (29, "qas-clock", -13.6f, 8.4f),
            (30, "old-marah", -17.8f, 11), (31, "qas-court", -9.55f, 11.7f),
            (32, "vespergate", 18.1f, -2.6f),
        ];

        var stopsBySite = new Dictionary<int, ExpeditionStop>();
        foreach (var stop in stops)
        {
            if (!stopsBySite.TryAdd(stop.Site, stop))
                throw new InvalidOperationException($"Duplicate expedition stop at site {stop.Site}.");
        }

        var landmarks = new Landmark[positions.Length];
        foreach (var position in positions)
        {
            int index = position.Site - firstExpeditionSite;
            if (index < 0 || index >= landmarks.Length || landmarks[index] != null)
                throw new InvalidOperationException($"Expedition landmark site {position.Site} is duplicated or outside the consecutive site range.");
            if (!stopsBySite.Remove(position.Site, out var stop))
                throw new InvalidOperationException($"Expedition landmark site {position.Site} has no authored stop.");
            landmarks[index] = new(position.Id, stop.Name, position.X, position.Z, 1.65f, 0, .95f);
        }
        if (stopsBySite.Count > 0)
            throw new InvalidOperationException($"Expedition stop at site {stopsBySite.Keys.Min()} has no landmark coordinates.");

        return landmarks;
    }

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

    public const float MaxWadeDepth = .54f;
    const float RiverMaskEdge = 1.6f;

    // The river renderer exposes the same level surface at y=0; the hex bed measures the actual immersion.
    public static float WaterDepth(Vector2 point, bool built)
    {
        if (!float.IsFinite(point.X) || !float.IsFinite(point.Y)
            || (built && Deck(point)) || Bank(point.X, point.Y) > RiverMaskEdge) return 0;
        return MathF.Max(0, -Ground(point.X, point.Y));
    }

    internal static Vector2 WadingCurrent(Vector2 at, float depth)
    {
        float drag = Smooth(.025f, MaxWadeDepth, depth);
        if (drag == 0) return Vector2.Zero;
        const float probe = .3f;
        float bend = (RiverX(at.Y + probe) - RiverX(at.Y - probe)) / (2 * probe);
        return new Vector2(bend, 1) * (.43f * drag / MathF.Sqrt(1 + bend * bend));
    }

    public static float SpeedFactor(Vector2 point, Vector2 heading, bool built)
    {
        const float probe = .34f;
        if (built && Deck(point)) return 1;
        var grade = (Surface(point + heading * probe, built) - Surface(point, built)) / probe;
        var slope = MathF.Max(grade, -grade * .44f);
        var shore = 1 - Smooth(.34f, 1.46f, Bank(point.X, point.Y));
        var drag = .46f * Smooth(.04f, MaxWadeDepth, WaterDepth(point, built));
        var road = (1 - Smooth(.35f, .86f, Track(point.X, point.Y))) * (1 - shore);
        return (1 - MathF.Min(.20f, slope * .19f + shore * .10f)) * (1 - drag) * (1 + .085f * road);
    }

    const float BodyRadius = .18f;
    const float MaximumSlope = .82f;
    const float BridgeStep = .40f;

    readonly record struct Footprint(Vector2 Center, Vector2 Half, float Yaw = 0)
    {
        Vector2 Local(Vector2 delta)
        {
            if (Yaw == 0) return delta;
            var (sin, cos) = MathF.SinCos(Yaw);
            return new(delta.X * cos - delta.Y * sin, delta.X * sin + delta.Y * cos);
        }

        public bool Contains(Vector2 point, float clearance)
        {
            var at = Local(point - Center);
            var outside = Vector2.Max(Vector2.Abs(at) - Half, Vector2.Zero);
            return outside.LengthSquared() < clearance * clearance;
        }

        public float ReachInset(Vector2 target, Vector2 direction)
        {
            var at = Local(target - Center);
            var ray = Local(direction);
            var side = (Half.X + BodyRadius - MathF.CopySign(1, ray.X) * at.X) / MathF.Abs(ray.X);
            var end = (Half.Y + BodyRadius - MathF.CopySign(1, ray.Y) * at.Y) / MathF.Abs(ray.Y);
            return MathF.Max(.72f, MathF.Min(side, end) + .035f);
        }
    }

    // Low walls, foundations and steps determine collision. Roof overhangs remain above the walkable edge.
    static readonly Footprint[] Buildings =
    [
        new(new(-12, -6.71f), new(2.48f, 2.13f)),
        new(new(10, -8.74f), new(1.84f, 1.79f), .03f),
        new(new(14.74f, 2.08f), new(1.96f, 1.51f), -.06f),
    ];

    static Footprint Fixture(int site, float halfX, float halfZ, float offsetX = 0, float offsetZ = 0) =>
        new(Sites[site].At + new Vector2(offsetX, offsetZ), new(halfX, halfZ));

    static readonly Dictionary<int, Footprint> TownFixtures = new()
    {
        [0] = Fixture(0, 1.12f, .37f),
        [2] = Fixture(2, 1.28f, .575f),
        [4] = Fixture(4, .86f, .98f, offsetZ: .03f),
        [7] = Fixture(7, .71f, .20f),
        [8] = Fixture(8, .405f, .31f),
        [9] = Fixture(9, .265f, .25f),
        [10] = Fixture(10, .58f, .25f, offsetZ: .015f),
        [11] = Fixture(11, 1.13f, .76f, offsetX: .31f),
        [33] = Fixture(33, .75f, .44f, offsetZ: .04f),
        [Journey.LivingMarketSite] = Fixture(Journey.LivingMarketSite, .84f, .50f, offsetZ: -.07f),
    };
    static bool Near(Vector2 p, float x, float z, float distance) =>
        Vector2.DistanceSquared(p, new(x, z)) < distance * distance;

    static bool Collides(Vector2 p, float clearance = BodyRadius)
    {
        foreach (var shape in Buildings)
            if (shape.Contains(p, clearance)) return true;
        foreach (var shape in TownFixtures.Values)
            if (shape.Contains(p, clearance)) return true;
        for (int i = 12; i < Sites.Length; i++)
            if (i is not (13 or 33 or Journey.LivingMarketSite)
                && Near(p, Sites[i].X, Sites[i].Z, CampaignFootprint(i) + clearance)) return true;
        foreach (var prop in ValeScenery.SolidProps)
            if (Near(p, prop.X, prop.Z, prop.GroundRadius + clearance)) return true;
        if (Near(p, -3.35f, -1.6f, .12f + clearance) || Near(p, 6.34f, 1.56f, .12f + clearance))
            return true;
        var posts = ValeScenery.PaddockPosts;
        var fenceClearance = .10f + clearance;
        if (p.X < posts[0].X - fenceClearance || p.X > posts[^1].X + fenceClearance
            || MathF.Abs(p.Y - posts[0].Y) > .19f + fenceClearance) return false;
        for (int i = 0; i < posts.Length; i++)
        {
            var post = posts[i];
            if (Near(p, post.X, post.Y, fenceClearance)) return true;
            if (i == 0) continue;
            var span = posts[i - 1] - post;
            var fraction = Math.Clamp(Vector2.Dot(p - post, span) / span.LengthSquared(), 0, 1);
            var railClearance = .043f + clearance;
            if (Vector2.DistanceSquared(p, post + span * fraction) < railClearance * railClearance) return true;
        }
        return false;
    }

    internal static float CampaignFootprint(int site) => site switch
    {
        12 or 18 or 19 => .23f,
        15 or 17 or 32 => .53f,
        _ => .40f,
    };

    internal static bool HasFixtureClearance(Vector2 at, float clearance) => !Collides(at, clearance);

    internal static bool NearLandmark(Vector2 at, float padding)
    {
        foreach (var site in Sites)
            if (Near(at, site.X, site.Z, .55f + padding) || Near(at, site.Approach.X, site.Approach.Y, .40f + padding)) return true;
        return false;
    }

    static bool HitsBridgeRail(Vector2 point, bool built)
    {
        // The banks stay open at both ends. The broken deck only retains its two outer spans.
        var along = MathF.Abs(point.X - 1.7f);
        const float railReach = .08f + BodyRadius;
        if (along > 4.13f + railReach || (!built && along < 2.15f - railReach)) return false;
        return MathF.Abs(MathF.Abs(point.Y) - .962f) < railReach;
    }

    public static bool CanStand(Vector2 p, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(p) || occupied?.Invoke(p) == true || HitsBridgeRail(p, built)) return false;
        if (built && Deck(p)) return true;
        return WaterDepth(p, built) <= MaxWadeDepth && !Collides(p);
    }

    internal static bool CanBuildOn(Vector2 point, bool built) =>
        Bank(point.X, point.Y) > .38f && WaterDepth(point, built) == 0
        && HexWorld.TileAt(point).Kind != HexGroundKind.Water && CanStand(point, built);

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

    internal static bool CombatLineOfSight(Vector2 start, Vector2 end, bool built, Func<Vector2, bool> occupied = null,
        float eyeHeight = .90f, float targetHeight = .90f)
    {
        if (!HexWorld.InPlayArea(start) || !HexWorld.InPlayArea(end)) return false;
        float fromHeight = Surface(start, built) + eyeHeight;
        float toHeight = Surface(end, built) + targetHeight;
        int steps = Math.Max(2, (int)MathF.Ceiling(Vector2.Distance(start, end) / .12f));
        for (int i = 1; i < steps; i++)
        {
            float amount = (float)i / steps;
            var sample = Vector2.Lerp(start, end, amount);
            float rayHeight = fromHeight + (toHeight - fromHeight) * amount;
            // Use the terrain and solid footprint data. Water depth and traversable slope do not block sight.
            if (Surface(sample, built) >= rayHeight || Collides(sample, .025f) || occupied?.Invoke(sample) == true)
                return false;
        }
        return true;
    }

    // Compare chest and waist sight lines only after the ordinary attack ray is clear.
    internal static int RangedCoverBonus(Vector2 from, Vector2 target, bool built, Func<Vector2, bool> occupied,
        float eyeHeight = .90f)
    {
        if (!CombatLineOfSight(from, target, built, occupied, eyeHeight, targetHeight: .66f)) return 5;
        return !CombatLineOfSight(from, target, built, occupied, eyeHeight, targetHeight: .43f) ||
            BridgeRailScreens(from, target, built, eyeHeight) ? 2 : 0;
    }

    static bool BridgeRailScreens(Vector2 from, Vector2 target, bool built, float eyeHeight)
    {
        float across = target.Y - from.Y;
        if (MathF.Abs(across) < .001f) return false;
        float origin = Surface(from, built) + eyeHeight;
        float targetGround = Surface(target, built);
        for (int side = -1; side <= 1; side += 2)
        {
            float fraction = (side * .962f - from.Y) / across;
            if (fraction <= 0 || fraction >= 1) continue;
            float along = MathF.Abs(float.Lerp(from.X, target.X, fraction) - 1.7f);
            if (along > 4.13f || (!built && along < 2.15f)) continue;
            // The authored handrail sits above the deck and rises toward the two outer posts.
            float rail = 1.20f + .14f * Math.Clamp((along - 2.15f) / 1.98f, 0, 1);
            if (float.Lerp(origin, targetGround + .90f, fraction) >= rail - .045f &&
                float.Lerp(origin, targetGround + .43f, fraction) <= rail + .045f) return true;
        }
        return false;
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
        foreach (var (site, shape) in TownFixtures)
            if (Near(target, Sites[site].X, Sites[site].Z, .01f)) return shape.ReachInset(target, direction);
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
    const int SearchLimit = 3200;
    readonly PathFinder<HexCoordinates>.PathFinderState search = new();

    public List<Vector2> Route(Vector2 from, Vector2 to, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(from) || !Vale.CanStand(to, built, occupied)) return [];
        if (Vale.Segment(from, to, built, occupied)) return [to];
        if (Snap(from, built, occupied) is not HexCoordinates start || Snap(to, built, occupied) is not HexCoordinates end)
            return [];

        search.Reset();
        var nodes = PathFinder<HexCoordinates>.ShortestPathToTarget(start, end, hex => hex.DistanceTo(end),
            hex => Edges(hex, built, occupied), hex => hex != end, search, SearchLimit, returnPathToClosestNode: false);
        return nodes == null ? [] : Smooth(from, to, nodes, built, occupied);
    }

    static HexCoordinates? Snap(Vector2 position, bool built, Func<Vector2, bool> occupied)
    {
        var hex = HexCoordinates.FromPosition(position);
        foreach (var candidate in hex.ImmediateNeighbors().Prepend(hex).OrderBy(c => Vector2.DistanceSquared(c.Center(), position)))
        {
            var center = candidate.Center();
            if (Vale.CanStand(center, built, occupied) && Vale.Segment(position, center, built, occupied)) return candidate;
        }
        return null;
    }

    static IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates from, bool built, Func<Vector2, bool> occupied)
    {
        var position = from.Center();
        foreach (var neighbor in from.ImmediateNeighbors())
        {
            var destination = neighbor.Center();
            if (!Vale.Segment(position, destination, built, occupied)) continue;
            float slopeCost = .42f * MathF.Abs(Vale.Surface(position, built) - Vale.Surface(destination, built));
            float waterCost = Vale.WaterDepth(position, built) + Vale.WaterDepth(destination, built);
            yield return new() { Value = neighbor, Distance = 1 + slopeCost + waterCost };
        }
    }

    static List<Vector2> Smooth(Vector2 from, Vector2 to, List<HexCoordinates> nodes, bool built, Func<Vector2, bool> occupied)
    {
        var raw = nodes.Select(hex => hex.Center()).ToList();
        if (raw[^1] != to) raw.Add(to);
        var result = new List<Vector2> { from };
        var anchor = from;
        for (var i = 0; i < raw.Count;)
        {
            var last = i;
            while (last + 1 < raw.Count && Vale.Segment(anchor, raw[last + 1], built, occupied)) last++;
            anchor = raw[last];
            if (anchor != result[^1]) result.Add(anchor);
            i = last + 1;
        }
        var rounded = PathCorners.CutCorners(result, CanTraverse, CanCutPath);
        if (rounded.Count > 1) rounded.RemoveAt(0);
        return rounded;

        bool CanTraverse(Vector2 a, Vector2 b) => Vale.Segment(a, b, built, occupied);
        bool CanCutPath(Vector2 a, Vector2 b)
        {
            // Do not introduce a bridge or wading transition in a corner shortcut.
            int surface = SurfaceKind(a);
            int steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / .16f));
            for (int i = 1; i <= steps; i++)
                if (SurfaceKind(Vector2.Lerp(a, b, (float)i / steps)) != surface) return false;
            return CanTraverse(a, b);
        }
        int SurfaceKind(Vector2 point) =>
            built && Vale.Deck(point) ? 2 : Vale.WaterDepth(point, built) > .05f ? 1 : 0;
    }

    public List<Vector2> Approach(Vector2 from, Vector2 target, float reach, bool built, Func<Vector2, bool> occupied = null)
    {
        if (!HexWorld.InPlayArea(from) || !HexWorld.InPlayArea(target) || !float.IsFinite(reach) || reach <= 0) return [];
        if (Vale.InReach(from, target, reach, built, occupied)) return [from];
        if (Snap(from, built, occupied) is not HexCoordinates start) return [];

        var at = HexCoordinates.FromPosition(target);
        var extent = Math.Clamp((int)MathF.Ceiling(reach / (HexCoordinates.OuterRadius * 1.5f)) + 1, 1, 12);
        var goals = new HashSet<HexCoordinates>();
        for (var z = -extent; z <= extent; z++)
        for (var x = -extent; x <= extent; x++)
        {
            var hex = new HexCoordinates(at.X + x, at.Z + z);
            var center = hex.Center();
            if (Vale.CanStand(center, built, occupied) && Vale.InReach(center, target, reach, built, occupied))
                goals.Add(hex);
        }
        if (goals.Count == 0) return [];

        // BitCraft's footprint approach stops one A* search at the first valid interaction tile.
        // Retain Vale's collision and reach tests for determining those tiles.
        search.Reset();
        HexCoordinates? reached = null;
        var visited = PathFinder<HexCoordinates>.Walk(start, HexDistanceToGoals, hex => Edges(hex, built, occupied),
            KeepSearching, SearchLimit, search);
        if (reached is not HexCoordinates end) return [];
        return Smooth(from, end.Center(), PathFinder<HexCoordinates>.PathToNode(start, visited[end], search), built, occupied);

        float HexDistanceToGoals(HexCoordinates hex)
        {
            int nearest = int.MaxValue;
            foreach (var goal in goals) nearest = Math.Min(nearest, hex.DistanceTo(goal));
            return nearest;
        }

        bool KeepSearching(HexCoordinates hex)
        {
            if (!goals.Contains(hex)) return true;
            reached = hex;
            return false;
        }
    }
}
