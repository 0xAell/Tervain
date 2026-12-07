using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedRoom(int Id, float X, float Z, float Facing);
public sealed record Doorway(int Id, string Name, float X, float Z, float ApproachX, float ApproachZ)
{
    [JsonIgnore] public Vector2 Approach => new(ApproachX, ApproachZ);
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Doorway[]))]
internal partial class InteriorJsonContext : JsonSerializerContext { }

public sealed partial class Journey
{
    internal static readonly Doorway[] Doorways = [
        new(0, "Ferryman’s cottage", -12.02f, -4.96f, -12.02f, -4.29f),
        new(1, "Reedhouse", 9.02f, -7.66f, 9.02f, -6.66f),
        new(2, "Rillford waystation", 15.62f, 3.32f, 15.62f, 3.94f),
    ];
    const int WaystationRoom = 2, LedgerRoomAction = 3, DressingRoomAction = 4;
    static readonly Vector2[] RoomStands =
        [new(0, 1.75f), new(-1.48f, -.92f), new(1.55f, -.92f), new(0, .60f), new(2.22f, -.35f)];

    static int DoorExitAction => RoomStands.Length + Vale.Sites.Length;
    static int RecordExitAction => DoorExitAction + Doorways.Length;

    bool RoomOffersAction(int action) => action switch
    {
        LedgerRoomAction => CurrentRoom == WaystationRoom,
        DressingRoomAction => CurrentRoom == 1,
        >= 0 and <= 2 => true,
        _ => false,
    };
    Vector2 RoomStand(int action)
    {
        var stand = RoomStands[action];
        return CurrentRoom == 1 && action is 1 or 2 ? new(-stand.X, stand.Y) : stand;
    }

    const float DoorReach = .68f;
    const float RoomReach = .66f;
    public int CurrentRoom { get; private set; } = -1;
    public bool IsIndoors => CurrentRoom >= 0;
    public float PlayerSurface => IsIndoors ? 0 : Vale.Surface(Player, Built);
    public float DestinationSurface => IsIndoors ? 0 : Vale.Surface(Destination, Built);
    Vector2 SavePosition => IsIndoors ? Doorways[CurrentRoom].Approach : Player;

    public static string ReadDoors() => JsonSerializer.Serialize(Doorways, InteriorJsonContext.Default.DoorwayArray);

    bool CanUseDoor(int id) => !IsIndoors && !CombatLocked && HeldResidentSite < 0 && id >= 0 && id < Doorways.Length && (id == 0 || Built);

    public int NearDoor()
    {
        foreach (var door in Doorways)
            if (CanUseDoor(door.Id) && DoorInReach(door)) return door.Id;
        return -1;
    }

    bool DoorInReach(Doorway door) => Vector2.DistanceSquared(Player, door.Approach) <= DoorReach * DoorReach &&
        Vale.Segment(Player, door.Approach, Built, Blocks);

    public bool VisitDoor(int id)
    {
        if (IsIndoors && !CombatLocked && HeldResidentSite < 0 && id >= 0 && id < Doorways.Length
            && id != CurrentRoom && (id == 0 || Built))
            return ApproachRoomAction(DoorExitAction + id, 0);
        if (!CanUseDoor(id)) return false;
        var door = Doorways[id];
        var target = new WorkTarget(ActionKind.Door, id);
        if (DoorInReach(door)) { EnterDoor(id); return IsIndoors; }
        if (RouteTo(target, nav.Route(Player, door.Approach, Built, Blocks))) return true;
        Say("hint", "There is no clear route to this doorway.");
        return false;
    }

    void EnterDoor(int id)
    {
        if (!CanUseDoor(id) || !DoorInReach(Doorways[id])) return;
        Cancel();
        ReleaseMovement();
        roll = strike = 0;
        CurrentRoom = id;
        Player = RoomStands[0];
        Facing = MathF.PI;
        Changed();
    }

    public int NearRoomAction() => NearbyRoomActions().FirstOrDefault(-1);

    public int[] NearbyRoomActions() => !IsIndoors ? [] :
        Enumerable.Range(0, RoomStands.Length)
            .Where(RoomOffersAction)
            .Select(action => (Action: action, Distance: Vector2.DistanceSquared(Player, RoomStand(action))))
            .Where(candidate => candidate.Distance <= RoomReach * RoomReach)
            .OrderBy(candidate => candidate.Distance)
            .ThenByDescending(candidate => candidate.Action)
            .Select(candidate => candidate.Action)
            .ToArray();

    public bool UseRoomAction(int action)
    {
        if (!IsIndoors || !RoomOffersAction(action)) return false;
        if (action == DressingRoomAction)
        {
            int recipe = RecipeId("dressing");
            if (activeWork == new WorkTarget(ActionKind.Craft, recipe) || QueuedCraftRecipe(arrivalAction) == recipe)
                return true;
            string block = CraftAvailability(Recipes[recipe], CraftJobFor(recipe));
            if (block.Length > 0)
            {
                Say("hint", block);
                return false;
            }
        }
        return ApproachRoomAction(action, action);
    }

    bool ApproachRoomAction(int action, int stand)
    {
        if (Vector2.DistanceSquared(Player, RoomStand(stand)) <= RoomReach * RoomReach)
        { DoRoomAction(action); return true; }
        return RouteTo(new(ActionKind.Room, action), InteriorRoute(RoomStand(stand)));
    }

    void DoRoomAction(int action)
    {
        if (!IsIndoors) return;
        int stand = action >= RoomStands.Length ? 0 : action;
        if (!RoomOffersAction(stand) || Vector2.DistanceSquared(Player, RoomStand(stand)) > RoomReach * RoomReach) return;
        if (stand == 1)
        {
            if (!ShortRest()) Say("hint", ShortRestBlock());
            return;
        }
        if (stand == 2)
        {
            if (!LongRest()) Say("hint", LongRestBlock());
            return;
        }
        if (stand == LedgerRoomAction)
        {
            if (CanUseTownSite(WaystationSite)) CompleteTownSite(WaystationSite);
            else Say("hint", TownSiteDetail(WaystationSite));
            return;
        }
        if (stand == DressingRoomAction)
        {
            Facing = MathF.PI / 2;
            Craft("dressing");
            return;
        }
        var door = Doorways[CurrentRoom];
        Cancel();
        ReleaseMovement();
        CurrentRoom = -1;
        Player = Vale.NearestStandable(door.Approach, Built, Blocks);
        Facing = 0;
        Changed();
        if (action == RecordExitAction) GuideWestbankRecord();
        else if (action >= DoorExitAction) VisitDoor(action - DoorExitAction);
        else if (action >= RoomStands.Length) Visit(action - RoomStands.Length);
    }

    const float RoomBody = .16f;
    const float RoomHalfWidth = 3.0f;
    const float RoomHalfDepth = 2.42f;

    readonly record struct RoomObstacle(float Left, float Right, float Back, float Front)
    {
        public bool Blocks(Vector2 point) =>
            point.X > Left - RoomBody && point.X < Right + RoomBody &&
            point.Y > Back - RoomBody && point.Y < Front + RoomBody;

        public Vector2[] Corners()
        {
            const float margin = RoomBody + .02f;
            return [new(Left - margin, Back - margin), new(Right + margin, Back - margin),
                new(Left - margin, Front + margin), new(Right + margin, Front + margin)];
        }
    }

    // Ground footprints of the furniture drawn in interior.js, in room coordinates.
    static readonly RoomObstacle[][] RoomFurniture = [
        [new(-2.44f, -1.36f, -2.20f, -1.50f), new(1.43f, 2.47f, -2.70f, -1.28f),
            new(-3.33f, -2.17f, -2.54f, -1.82f), new(-.54f, .78f, -2.75f, -2.19f),
            new(-3.34f, -2.68f, .11f, .77f), new(-3.17f, -2.80f, 1.84f, 2.22f),
            new(2.66f, 3.12f, -2.45f, -1.93f)],
        [new(1.36f, 2.44f, -2.20f, -1.50f), new(-2.47f, -1.43f, -2.70f, -1.28f),
            new(-2.76f, -2.34f, 1.41f, 1.69f), new(2.75f, 3.29f, -.69f, -.01f),
            new(-3.25f, -2.79f, .04f, .87f), new(-3.25f, -2.79f, 1.20f, 1.66f),
            new(-3.12f, -2.66f, -2.45f, -1.93f)],
        [new(-2.44f, -1.36f, -2.20f, -1.50f), new(1.43f, 2.47f, -2.70f, -1.28f),
            new(-.70f, .70f, -.48f, .20f), new(-.98f, .98f, -2.75f, -2.23f),
            new(-3.27f, -2.77f, .33f, .83f), new(-3.27f, -2.77f, .95f, 1.45f),
            new(-3.27f, -2.77f, 1.56f, 2.06f), new(2.66f, 3.12f, -2.45f, -1.93f)],
    ];

    bool RoomStandable(Vector2 point)
    {
        if (!(MathF.Abs(point.X) <= RoomHalfWidth && MathF.Abs(point.Y) <= RoomHalfDepth)) return false;
        foreach (var furniture in RoomFurniture[CurrentRoom])
            if (furniture.Blocks(point)) return false;
        return true;
    }

    bool RoomSegment(Vector2 from, Vector2 to)
    {
        if (!RoomStandable(to)) return false;
        int steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(from, to) / .035f));
        for (int i = 1; i < steps; i++)
            if (!RoomStandable(Vector2.Lerp(from, to, (float)i / steps))) return false;
        return true;
    }

    List<Vector2> InteriorRoute(Vector2 to)
    {
        if (!RoomStandable(to)) return [];
        if (RoomSegment(Player, to)) return [to];

        // The rooms are small. Connect visible furniture corners and take the shortest walk.
        List<Vector2> points = [Player, to];
        foreach (var furniture in RoomFurniture[CurrentRoom])
            foreach (var corner in furniture.Corners())
                if (RoomStandable(corner)) points.Add(corner);

        var distance = new float[points.Count];
        Array.Fill(distance, float.PositiveInfinity);
        distance[0] = 0;
        var previous = new int[points.Count];
        var settled = new bool[points.Count];
        for (int step = 0; step < points.Count; step++)
        {
            int current = -1;
            for (int i = 0; i < points.Count; i++)
                if (!settled[i] && float.IsFinite(distance[i]) && (current < 0 || distance[i] < distance[current]))
                    current = i;
            if (current < 0) return [];
            if (current == 1)
            {
                List<Vector2> route = [];
                for (int i = 1; i != 0; i = previous[i]) route.Add(points[i]);
                route.Reverse();
                return route;
            }
            settled[current] = true;
            for (int next = 1; next < points.Count; next++)
            {
                if (settled[next]) continue;
                float candidate = distance[current] + Vector2.Distance(points[current], points[next]);
                if (candidate >= distance[next] || !RoomSegment(points[current], points[next])) continue;
                distance[next] = candidate;
                previous[next] = current;
            }
        }
        return [];
    }

    SavedRoom CaptureRoom() => IsIndoors ? new(CurrentRoom, Player.X, Player.Y, Facing) : null;

    void LoadRoom(SavedRoom saved)
    {
        if (saved == null || !CanUseDoor(saved.Id)) return;
        var point = new Vector2(saved.X, saved.Z);
        CurrentRoom = saved.Id;
        Player = RoomStandable(point) ? point : RoomStands[0];
        Facing = float.IsFinite(saved.Facing) ? saved.Facing : MathF.PI;
    }
}
