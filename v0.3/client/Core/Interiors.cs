using System;
using System.Collections.Generic;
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
    const int LedgerRoomAction = 3;
    static readonly Vector2[] RoomStands = [new(0, 1.75f), new(-1.48f, -.92f), new(1.55f, -.92f), new(0, .60f)];

    bool RoomOffersAction(int action) => action >= 0 && action < RoomStands.Length &&
        (action != LedgerRoomAction || CurrentRoom == 2);
    Vector2 RoomStand(int action)
    {
        var stand = RoomStands[action];
        return CurrentRoom == 1 ? new(-stand.X, stand.Y) : stand;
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

    public int NearRoomAction()
    {
        if (!IsIndoors) return -1;
        for (int i = 0; i < RoomStands.Length; i++)
            if (RoomOffersAction(i) && Vector2.DistanceSquared(Player, RoomStand(i)) <= RoomReach * RoomReach) return i;
        return -1;
    }

    public bool UseRoomAction(int action)
    {
        if (!IsIndoors || !RoomOffersAction(action)) return false;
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
        var door = Doorways[CurrentRoom];
        Cancel();
        ReleaseMovement();
        CurrentRoom = -1;
        Player = Vale.NearestStandable(door.Approach, Built, Blocks);
        Facing = 0;
        Changed();
        if (action >= RoomStands.Length) Visit(action - RoomStands.Length);
    }

    bool RoomStandable(Vector2 p)
    {
        if (!(MathF.Abs(p.X) <= 2.65f && MathF.Abs(p.Y) <= 2.10f)) return false;
        const float body = .16f;
        float x = CurrentRoom == 1 ? -p.X : p.X;
        bool seat = x > -2.44f - body && x < -1.36f + body && p.Y < -1.39f + body;
        bool bed = x > 1.43f - body && x < 2.47f + body && p.Y < -1.31f + body;
        bool recordsTable = CurrentRoom == 2 && MathF.Abs(x) < .70f + body &&
            p.Y > -.48f - body && p.Y < .20f + body;
        return !seat && !bed && !recordsTable;
    }

    bool RoomSegment(Vector2 from, Vector2 to)
    {
        if (!RoomStandable(to)) return false;
        int steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(from, to) / .12f));
        for (int i = 1; i < steps; i++)
            if (!RoomStandable(Vector2.Lerp(from, to, (float)i / steps))) return false;
        return true;
    }

    List<Vector2> InteriorRoute(Vector2 to)
    {
        if (RoomSegment(Player, to)) return [to];
        if (!RoomStandable(to)) return [];
        // Cross in front of the rear furniture, or take a side aisle around the waystation table.
        Vector2[][] detours = [
            [new(Player.X, -.79f), new(to.X, -.79f), to],
            [new(-1.02f, Player.Y), new(-1.02f, to.Y), to],
            [new(1.02f, Player.Y), new(1.02f, to.Y), to],
        ];
        List<Vector2> best = [];
        float shortest = float.PositiveInfinity;
        foreach (var route in detours)
        {
            var from = Player;
            float length = 0;
            foreach (var step in route)
            {
                if (!RoomSegment(from, step)) { length = float.PositiveInfinity; break; }
                length += Vector2.Distance(from, step);
                from = step;
            }
            if (length >= shortest) continue;
            shortest = length;
            best = [.. route];
        }
        return best;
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
