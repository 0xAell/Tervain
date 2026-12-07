using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;
using BitCraft;

namespace Tervain;

internal sealed record WildernessPlace(int Q, int R, string Kind);
internal sealed record WildernessDepletion(int Q, int R, int Remaining, double RecoverAt);
internal sealed record WildernessCaravan(float X, float Z, float Height, float Facing, string Mode, string Block, int CampSide);
internal sealed record WildernessWork(string Kind, int Q, int R, float Progress);
internal sealed record WildernessView(int Seed, float X, float Z, float Height, float Facing, float Speed, int Q, int R,
    WildernessCaravan Caravan, int[] Pack, int[] Cargo, WildernessPlace[] Placements, WildernessWork Work, int[] Route,
    int TerrainRevision, string Notice, int NoticeSeq, bool AccessCargo, int PackPockets, int CargoPockets,
    int StackLimit, int ToolLevel, WildernessTownView Town, WildernessCrewView Crew, WildernessRoomView Interior, WildernessVoyageView Voyage, WildernessTradeView Trade, WildernessOffshoreView Offshore, float Hour);
internal sealed record WildernessInspection(int Biome, int Resource, string Placement, string BuildBlock);
internal sealed record WildernessSave(int Version, int Seed, float X, float Z, float Facing, float CartX, float CartZ,
    float CartFacing, string Mode, int[] Pack, int[] Cargo, int ToolLevel, double Time, WildernessPlace[] Placements,
    WildernessDepletion[] Deposits, float[] Trail, int CampSide, WildernessTownSave Town = null,
    WildernessCrewSave Crew = null, WildernessVesselSave Vessel = null, WildernessTradeSave Trade = null,
    WildernessOffshoreSave Offshore = null);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(WildernessSave))]
[JsonSerializable(typeof(WildernessView))]
[JsonSerializable(typeof(WildernessInspection))]
internal partial class WildernessJson : JsonSerializerContext;

internal sealed partial class WildernessJourney
{
    internal const int ChunkSide = 16;
    internal const int MaxRoute = 96;
    const int PackSize = 3, CargoSize = 10, StackSize = 10;
    const float GatherSeconds = 1.05f, CartGap = 1.14f;
    const double RecoverySeconds = 60;
    static readonly int[] Limits = [StackSize, StackSize, StackSize];
    static readonly string[] Material = ["Timber", "Stone", "Reeds"];
    static readonly Dictionary<string, Recipe> Recipes = new()
    {
        ["build-campfire"] = new("campfire", "Campfire", [2, 2, 0], 2),
        ["build-workbench"] = new("workbench", "Workbench", [4, 2, 0], 3),
        ["build-shelter"] = new("shelter", "Wayfarer shelter", [4, 2, 3], 4),
        ["upgrade-tools"] = new("tools", "Field tools", [2, 2, 0], 3),
    };
    sealed record Recipe(string Kind, string Label, int[] Cost, int Strokes);
    readonly record struct Job(string Kind, HexCoordinates Hex);
    readonly record struct Deposit(int Remaining, double RecoverAt);
    readonly WildernessTerrain terrain;
    readonly ItemPockets pack = new(PackSize, Limits);
    readonly ItemPockets cargo = new(CargoSize, ContractCargoLimits);
    readonly Dictionary<HexCoordinates, WildernessPlace> placements = new();
    readonly Dictionary<HexCoordinates, Deposit> deposits = new();
    readonly PathFinder<HexCoordinates>.PathFinderState search = new();
    readonly WasdDirection direction = new();
    readonly PlayerActionState<Job> action = new();
    readonly Queue<Vector2> trail = new();
    List<HexCoordinates> route = [];
    Job? pending;
    int pathIndex, completedStrokes, terrainRevision, noticeSeq, toolLevel = 1, campSide = -1;
    double time, nextRecoveryScan;
    float facing, cartFacing, speed, trailLength;
    Vector2 player, cart = new HexCoordinates(1, 0).Center();
    string mode = "parked", notice = "";

    internal WildernessJourney(int seed)
    {
        Seed = seed;
        terrain = new WildernessTerrain(seed);
    }

    internal int Seed { get; }
    HexCoordinates PlayerHex => HexCoordinates.FromPosition(player);
    HexCoordinates CartHex => HexCoordinates.FromPosition(cart);
    bool AccessCargo => HasTownCaravan && (IsAboard || PlayerHex.DistanceTo(CartHex) <= 2);
    bool StandingAt(HexCoordinates target) => PlayerHex.DistanceTo(target) <= 1;
    bool CartPresent(HexCoordinates hex) => HasTownCaravan && (hex == CartHex ||
        mode == "camp" && (hex == CampFoot(campSide, -.39f) || hex == CampFoot(campSide, .39f)));

    static int Capacity(int resource) => resource switch { 1 => 5, 2 => 4, 3 => 6, _ => 0 };

    int Resource(HexCoordinates hex) => Resource(hex, terrain.Get(hex).Resource);

    int Resource(HexCoordinates hex, int resource)
    {
        resource = RoadResource(hex, TownResource(hex, resource));
        if (resource != 0 && OffshoreReserved(hex)) return 0;
        return resource != 0 && deposits.TryGetValue(hex, out var deposit) && deposit.Remaining == 0 ? -resource : resource;
    }

    bool Passable(HexCoordinates hex)
    {
        var cell = terrain.Get(hex);
        return cell.Walkable && !TownSolid(hex) && !RoadSolid(hex) && !IsCrewHex(hex) && !placements.ContainsKey(hex) && !CartPresent(hex) && Resource(hex, cell.Resource) is not (1 or 2);
    }

    // The ground rises between adjacent hex centers. Each shared corner averages its three cells.
    float HeightAt(Vector2 point)
    {
        var hex = HexCoordinates.FromPosition(point);
        var center = hex.Center();
        var offset = point - center;
        var height = terrain.Get(hex).Height;
        if (offset.LengthSquared() < 0.00001f) return height;
        float angle = MathF.Atan2(offset.Y, offset.X);
        if (angle < 0) angle += 2 * MathF.PI;
        const float sector = MathF.PI / 3;
        int i = Math.Min(5, (int)(angle / sector));
        ReadOnlySpan<HexCoordinates> offsets = [new(1, 0), new(0, 1), new(-1, 1),
            new(-1, 0), new(0, -1), new(1, -1)];
        var a = new HexCoordinates(hex.X + offsets[i].X, hex.Z + offsets[i].Z);
        var b = new HexCoordinates(hex.X + offsets[(i + 1) % 6].X, hex.Z + offsets[(i + 1) % 6].Z);
        var va = a.Center() - center;
        var vb = b.Center() - center;
        float cross = va.X * vb.Y - va.Y * vb.X;
        float weightA = (offset.X * vb.Y - offset.Y * vb.X) / cross;
        float weightB = (va.X * offset.Y - va.Y * offset.X) / cross;
        return height + weightA * (terrain.Get(a).Height - height) + weightB * (terrain.Get(b).Height - height);
    }

    internal double[] Chunk(int chunkQ, int chunkR)
    {
        if (chunkQ < -WildernessTerrain.Radius / ChunkSide || chunkQ > WildernessTerrain.Radius / ChunkSide ||
            chunkR < -WildernessTerrain.Radius / ChunkSide || chunkR > WildernessTerrain.Radius / ChunkSide) return [];
        var cells = new double[ChunkSide * ChunkSide * 3];
        int offset = 0;
        for (int r = chunkR * ChunkSide; r < (chunkR + 1) * ChunkSide; r++)
        for (int q = chunkQ * ChunkSide; q < (chunkQ + 1) * ChunkSide; q++)
        {
            var hex = new HexCoordinates(q, r);
            var cell = terrain.Get(hex);
            cells[offset++] = cell.Height;
            cells[offset++] = cell.Biome;
            cells[offset++] = Resource(hex, cell.Resource);
        }
        return cells;
    }

    string BuildBlock(HexCoordinates hex, bool includePlayer)
    {
        var cell = terrain.Get(hex);
        if (!cell.Buildable) return "Choose dry ground.";
        if (RoadReserved(hex)) return "Keep the settlement’s lane and berths clear.";
        if (OffshoreReserved(hex)) return "Keep the island’s landing and old structures clear.";
        if (TownResource(hex, cell.Resource) != 0 || TownSolid(hex) || IsCrewHex(hex) || placements.ContainsKey(hex) || CartPresent(hex))
            return "That hex is occupied.";
        if (includePlayer && hex == PlayerHex) return "Choose an empty hex beside you.";
        if (hex.DistanceTo(PlayerHex) > MaxRoute) return "Travel nearer first.";
        if (hex.ImmediateNeighbors().Any(placements.ContainsKey))
            return "Leave one hex between structures.";
        if (mode == "camp" && hex.DistanceTo(CartHex) <= 1) return "Leave room around the caravan.";
        if (CartTrailUses(hex)) return "Leave room for the hitched caravan.";
        return "";
    }

    Vector2 CartRight => new(MathF.Cos(cartFacing), -MathF.Sin(cartFacing));
    Vector2 CartForward => new(MathF.Sin(cartFacing), MathF.Cos(cartFacing));

    HexCoordinates CampFoot(int side, float along) =>
        HexCoordinates.FromPosition(cart + CartRight * (.96f * side) + CartForward * along);

    bool CanUnfoldOn(int side)
    {
        var fromCart = player - cart;
        float across = side * Vector2.Dot(fromCart, CartRight);
        if (across is > .27f and < 1.4f && MathF.Abs(Vector2.Dot(fromCart, CartForward)) < .62f) return false;
        return Clear(CampFoot(side, -.39f)) && Clear(CampFoot(side, .39f));

        bool Clear(HexCoordinates foot)
        {
            var ground = terrain.Get(foot);
            return ground.Buildable && !TownSolid(foot) && !RoadReserved(foot) && !OffshoreReserved(foot) && !IsCrewHex(foot) && Resource(foot, ground.Resource) is not (1 or 2) && !placements.ContainsKey(foot);
        }
    }

    int FindCampSide()
    {
        int preferred = Vector2.Dot(player - cart, CartRight) < 0 ? 1 : -1;
        return CanUnfoldOn(preferred) ? preferred : CanUnfoldOn(-preferred) ? -preferred : 0;
    }

    string CampBlock()
    {
        var cell = terrain.Get(CartHex);
        if (!cell.Buildable) return "Move the caravan onto dry ground.";
        if (TownResource(CartHex, cell.Resource) != 0 || RoadSolid(CartHex) || TownSolid(CartHex) || placements.ContainsKey(CartHex) || FindCampSide() == 0)
            return "Find a clear hex with room for the awning.";
        return "";
    }

    internal WildernessInspection Inspect(int q, int r)
    {
        if (!ValidAxes(q, r)) return new(8, 0, null, "That hex is beyond the map.");
        var hex = new HexCoordinates(q, r);
        var cell = terrain.Get(hex);
        return new(cell.Biome, Resource(hex, cell.Resource), placements.GetValueOrDefault(hex)?.Kind, BuildBlock(hex, true));
    }

    internal WildernessView State()
    {
        var hex = PlayerHex;
        WildernessWork work = null;
        if (action.Current is Job job)
        {
            int strokes = TownStrokes(job) ?? (Recipes.TryGetValue(job.Kind, out var recipe) ? recipe.Strokes : 1);
            work = new(job.Kind, job.Hex.X, job.Hex.Z, TownProgress(job) ?? (completedStrokes + action.Progress(time)) / strokes);
        }
        return new(Seed, player.X, player.Y, HeightAt(player), facing, speed, hex.X, hex.Z,
            new(cart.X, cart.Y, ship ? 0 : HeightAt(cart), cartFacing, HasTownCaravan ? mode : "unbuilt", mode == "parked" && HasTownCaravan ? CampBlock() : "", campSide), Counts(pack), Counts(cargo),
            placements.Values.ToArray(), work,
            route.Skip(pathIndex).SelectMany(cell => new[] { cell.X, cell.Z }).ToArray(),
            terrainRevision, notice, noticeSeq, AccessCargo, PackSize, CargoSize, StackSize, toolLevel,
            TownState(), TownEnabled ? Crew() : null, InteriorState(), VoyageState(), TradeView(), OffshoreView(),
            (float)((time / 16 + 8) % 24));
    }

    static int[] Counts(ItemPockets inventory) => [inventory.Count(0), inventory.Count(1), inventory.Count(2)];

    static bool ValidAxes(int q, int r) => Math.Abs((long)q) <= WildernessTerrain.Radius &&
        Math.Abs((long)r) <= WildernessTerrain.Radius && Math.Abs((long)q + r) <= WildernessTerrain.Radius;

    internal string Command(string kind, int q, int r)
    {
        if (kind == null) return "Choose an action.";
        if (OffshoreCommand(kind, q, r) is { } offshoreResult) return offshoreResult;
        if (TradeCommand(kind, q, r) is { } tradeResult) return tradeResult;
        if (VesselCommand(kind, q, r) is { } vesselResult) return vesselResult;
        if (kind.StartsWith("cabin-", StringComparison.Ordinal)) return CabinStationCommand(kind);
        if (TownEnabled && IsCrewCommand(kind)) return CrewCommand(kind, q, r);
        if (IsAboard && kind is not ("withdraw" or "deposit")) return "Step onto the bank to use the world outside.";
        if (TownCommand(kind, q, r) is { } townResult) return townResult;
        return kind switch
        {
            "cancel" => CancelCommand(),
            "hitch" or "park" or "unpack" or "pack" => ChangeMode(kind),
            "deposit" or "withdraw" => Transfer(kind, q, r),
            "move" or "gather" or "rest" or "upgrade-tools" or "build-campfire" or "build-workbench" or "build-shelter"
                when ValidAxes(q, r) => Order(kind, new(q, r)),
            _ => "That action is unavailable here.",
        };
    }

    string CancelCommand()
    {
        CancelTravelAndWork();
        return "";
    }

    void CancelTravelAndWork()
    {
        CancelCrewApproach();
        CancelTradeApproach();
        CancelOffshoreApproach();
        CloseTownDialogue();
        route.Clear();
        pathIndex = 0;
        pending = null;
        completedStrokes = 0;
        action.Cancel();
    }

    void Announce(string message)
    {
        notice = message;
        noticeSeq++;
    }

    string ChangeMode(string action)
    {
        if (!HasTownCaravan) return "Commission a caravan at the outfitting yard first.";
        if (ship) return "Refit the ship for overland travel first.";
        if (action != "park" && !AccessCargo) return "Move closer to the caravan.";
        switch (action)
        {
            case "hitch":
                if (mode == "hitched") return "";
                if (mode == "camp") return "Pack the camp before hitching up.";
                if (!AttachCaravan()) return "Walk to the caravan’s side to hitch it.";
                mode = "hitched";
                Announce("Caravan hitched. It will follow you.");
                break;
            case "park":
                if (mode != "hitched") return "The caravan is already stopped.";
                if (CartHex == PlayerHex) return "Walk a little farther before parking.";
                mode = "parked";
                trail.Clear();
                trailLength = 0;
                Announce("Caravan parked.");
                break;
            case "unpack":
                if (mode != "parked") return "Park the caravan before setting up camp.";
                var block = CampBlock();
                if (block.Length > 0) return block;
                campSide = FindCampSide();
                mode = "camp";
                Announce("Camp set. You can rest or refit your tools here.");
                break;
            case "pack":
                if (mode != "camp") return "The camp is already packed.";
                mode = "parked";
                Announce("Camp packed. Hitch the caravan to get moving.");
                break;
        }

        CancelTravelAndWork();
        return "";
    }

    bool AttachCaravan()
    {
        // Use a short hex route to join the traveler. Starting from the parked position
        // avoids pulling the wagon through a resource or project on the first step.
        var start = CartHex;
        var finish = PlayerHex;
        search.Reset();
        var reached = PathFinder<HexCoordinates>.ShortestPathToTarget(start, finish, hex => hex.DistanceTo(finish),
            Edges, hex => hex != finish, search, maxNodes: 80, returnPathToClosestNode: false);
        if (reached == null) return false;

        trail.Clear();
        trailLength = 0;
        var end = cart;
        foreach (var hex in reached.Skip(1))
        {
            var waypoint = hex == finish ? player : hex.Center();
            trail.Enqueue(waypoint);
            trailLength += Vector2.Distance(end, waypoint);
            end = waypoint;
        }
        return true;
    }

    string Transfer(string kind, int resource, int quantity)
    {
        if (!AccessCargo) return "Move closer to the caravan.";
        if (resource is < 1 or > 3 || quantity < 0) return "Choose a material to transfer.";
        var source = kind == "deposit" ? pack : cargo;
        var destination = kind == "deposit" ? cargo : pack;
        var count = source.Count(resource - 1);
        if (count == 0) return "There is none of that material to move.";
        var moved = source.TransferTo(destination, resource - 1, quantity == 0 ? count : Math.Min(count, quantity));
        if (moved == 0) return kind == "deposit" ? "The caravan is full." : "Your pack is full.";
        Announce(kind == "deposit" ? $"Stowed {moved} {Material[resource - 1].ToLowerInvariant()}." :
            $"Took {moved} {Material[resource - 1].ToLowerInvariant()}.");
        return "";
    }

    string Order(string kind, HexCoordinates target)
    {
        if (target.DistanceTo(PlayerHex) > MaxRoute) return "Travel nearer first.";
        var job = new Job(kind, target);
        if (action.Current == job || pending == job) return "";
        if (kind == "move")
        {
            if (target != PlayerHex && !Passable(target)) return "Choose a walkable hex.";
        }
        else
        {
            var blocked = WorkBlock(job, false);
            if (blocked.Length > 0) return blocked;
        }

        bool move = kind == "move";
        if (!move && StandingAt(target))
        {
            CancelTravelAndWork();
            BeginWork(job);
            return "";
        }

        var path = Plan(target, move);
        if (path == null) return "There is no clear route from here.";
        CancelTravelAndWork();
        route = path;
        pathIndex = path.Count > 1 ? 1 : 0;
        if (!move) pending = job;
        return "";
    }

    List<HexCoordinates> Plan(HexCoordinates target, bool exact)
    {
        var source = PlayerHex;
        search.Reset();
        bool Destination(HexCoordinates hex) => exact ? hex == target : hex.DistanceTo(target) <= 1;
        float Heuristic(HexCoordinates hex) => Math.Max(0, hex.DistanceTo(target) - (exact ? 0 : 1));
        var reached = PathFinder<HexCoordinates>.Walk(source, Heuristic, Edges, hex => !Destination(hex), 5000, search);
        foreach (var node in reached.Values)
            if (Destination(node.Coord)) return PathFinder<HexCoordinates>.PathToNode(source, node, search);
        return null;
    }

    IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates from)
    {
        foreach (var neighbor in from.ImmediateNeighbors())
        {
            if (!Passable(neighbor)) continue;
            var terrainCell = terrain.Get(neighbor);
            yield return new() { Value = neighbor, Distance = terrainCell.Biome == 1 ? mode == "hitched" ? 2.9f : 1.7f : 1 };
        }
    }

    internal void Tick(float dt, float x, float z)
    {
        if (!float.IsFinite(dt) || !float.IsFinite(x) || !float.IsFinite(z)) return;
        var input = new Vector2(Math.Clamp(x, -1, 1), Math.Clamp(z, -1, 1));
        if (input.LengthSquared() > 1) input = Vector2.Normalize(input);
        float elapsed = Math.Clamp(dt, 0, .15f);
        if (elapsed <= 0) return;
        int steps = (int)MathF.Ceiling(elapsed * 60);
        float slice = elapsed / steps;
        for (int i = 0; i < steps; i++) Step(slice, input);
        if (time >= nextRecoveryScan)
        {
            nextRecoveryScan = time + 1;
            RecoverDeposits();
        }
    }

    void Step(float dt, Vector2 input)
    {
        time += dt;
        if (IsAboard)
        {
            CabinTick(dt, input);
            TickCrew();
            TickTrade(dt);
            TickOffshore();
            return;
        }
        var before = player;
        bool manual = input.LengthSquared() > .001f;
        float walkingSpeed = (mode == "hitched" ? 2.78f : 3.45f) *
            (terrain.Get(PlayerHex).Biome == 1 ? mode == "hitched" ? .51f : .64f : 1);
        if (manual)
        {
            if (route.Count > 0 || action.Current.HasValue || pending.HasValue) CancelTravelAndWork();
            var steering = direction.Steer(input, dt);
            var motion = steering * walkingSpeed * dt;
            if (!TryStep(motion) && !TryStep(new(motion.X, 0))) TryStep(new(0, motion.Y));
        }
        else
        {
            direction.Reset();
            if (pathIndex < route.Count)
            {
                var target = route[pathIndex].Center();
                if (Vector2.DistanceSquared(player, target) < .0001f) pathIndex++;
                else if (!TryStep(Toward(player, target, walkingSpeed * dt)))
                {
                    CancelTravelAndWork();
                    Announce("The route is blocked.");
                }
                else if (Vector2.DistanceSquared(player, target) < .0001f) pathIndex++;
            }
            if (pathIndex >= route.Count)
            {
                route.Clear();
                pathIndex = 0;
                if (pending is Job job)
                {
                    pending = null;
                    BeginWork(job);
                }
            }
        }
        var moved = player - before;
        speed = moved.Length() / dt;
        if (speed > .015f) facing = MathF.Atan2(moved.X, moved.Y);
        if (mode == "hitched") Follow(before, dt);
        if (action.Current is Job work && action.Due(time) && action.TryConsume(work, time)) CompleteStroke(work);
        TickTown();
        TickCrew();
        TickTrade(dt);
        TickOffshore();
    }

    bool TryStep(Vector2 motion)
    {
        var next = player + motion;
        var hex = HexCoordinates.FromPosition(next);
        if (hex != PlayerHex && !Passable(hex)) return false;
        player = next;
        return true;
    }

    static Vector2 Toward(Vector2 from, Vector2 to, float max)
    {
        var delta = to - from;
        var distance = delta.Length();
        return distance <= max ? delta : delta * (max / distance);
    }

    void Follow(Vector2 oldPlayer, float dt)
    {
        if (Vector2.DistanceSquared(oldPlayer, player) > .00000001f)
        {
            trail.Enqueue(player);
            trailLength += Vector2.Distance(oldPlayer, player);
        }
        float allowance = Math.Min(3.85f * dt, trailLength - CartGap);
        while (allowance > .00001f && trail.TryPeek(out var next))
        {
            float distance = Vector2.Distance(cart, next);
            if (distance < .00001f)
            {
                trail.Dequeue();
                continue;
            }
            var delta = Toward(cart, next, allowance);
            var behind = cart + delta;
            if (behind == cart) break;
            var nextHex = HexCoordinates.FromPosition(behind);
            if (nextHex != CartHex && !Passable(nextHex)) break;
            cart = behind;
            cartFacing = MathF.Atan2(delta.X, delta.Y);
            float step = delta.Length();
            trailLength -= step;
            allowance -= step;
            if (distance <= step + .00001f) trail.Dequeue();
        }
    }

    string WorkBlock(Job job, bool atSite)
    {
        if (atSite && !StandingAt(job.Hex)) return "Move closer to finish this work.";
        if (TownWorkBlock(job) is { } townReason) return townReason;
        if (job.Kind == "gather")
        {
            var resource = Resource(job.Hex);
            if (resource <= 0) return resource < 0 ? "This deposit is recovering." : "There is nothing to gather on that hex.";
            return pack.RoomFor(resource - 1) == 0 ? "Your pack is full. Stow some supplies in the caravan." : "";
        }
        var place = placements.GetValueOrDefault(job.Hex)?.Kind;
        bool camp = mode == "camp" && job.Hex == CartHex;
        if (job.Kind == "rest")
            return camp || place is "campfire" or "shelter" ? "" : "Rest at a campfire, shelter, or unpacked caravan.";
        if (job.Kind == "upgrade-tools")
        {
            if (!camp && place != "workbench") return "Refit tools at a workbench or your unpacked caravan.";
            if (toolLevel >= 2) return "Your field tools have already been refitted.";
        }
        else
        {
            var block = BuildBlock(job.Hex, true);
            if (block.Length > 0) return block;
        }
        var recipe = Recipes[job.Kind];
        for (int item = 0; item < recipe.Cost.Length; item++)
            if (pack.Count(item) < recipe.Cost[item])
                return $"You need {recipe.Cost[item]} {Material[item].ToLowerInvariant()} in your pack.";
        return "";
    }

    void BeginWork(Job job)
    {
        var block = WorkBlock(job, true);
        if (block.Length > 0)
        {
            Announce(block);
            return;
        }
        completedStrokes = 0;
        var delta = job.Hex.Center() - player;
        if (delta.LengthSquared() > .001f) facing = MathF.Atan2(delta.X, delta.Y);
        BeginTownWork(job);
        action.Start(job, time, Duration(job));
    }

    float Duration(Job job) => TownDuration(job) ?? (job.Kind switch
    {
        "gather" => ProfessionWork.ExtractionDuration(GatherSeconds, 1 + (toolLevel - 1) * .45f, restedUntil > time ? 1.12f : 1),
        "rest" => 1.65f,
        _ => .72f,
    });

    void CompleteStroke(Job job)
    {
        if (CompleteTownStroke(job)) return;
        var block = WorkBlock(job, true);
        if (block.Length > 0)
        {
            Announce(block);
            return;
        }
        if (job.Kind == "gather")
        {
            int resource = Resource(job.Hex);
            int remaining = deposits.TryGetValue(job.Hex, out var deposit) && deposit.RecoverAt > time
                ? deposit.Remaining : Capacity(resource);
            int amount = ProfessionWork.Hits(remaining, toolLevel, 0, 1).Progress;
            int accepted = pack.AddPartial(resource - 1, amount);
            remaining -= accepted;
            deposits[job.Hex] = new(remaining, time + RecoverySeconds);
            if (remaining == 0) terrainRevision++;
            bool roomForMore = pack.RoomFor(resource - 1) > 0;
            Announce($"+{accepted} {Material[resource - 1].ToLowerInvariant()}" +
                (remaining == 0 ? " · Deposit depleted" : !roomForMore ? " · Pack full" : ""));
            if (remaining > 0 && roomForMore) action.Start(job, action.ScheduledEnd, Duration(job));
            return;
        }
        if (job.Kind == "rest")
        {
            time += RecoverySeconds;
            RecoverDeposits();
            Announce("Rested. Nearby deposits have had time to recover.");
            return;
        }
        var recipe = Recipes[job.Kind];
        int required = recipe.Cost.Sum();
        int delivered = recipe.Cost.Select((quantity, item) => Math.Min(pack.Count(item), quantity)).Sum();
        int funded = ProjectWork.FundedCap(delivered, required, recipe.Strokes);
        completedStrokes = ProjectWork.Advance(completedStrokes, funded, 1);
        if (completedStrokes < recipe.Strokes)
        {
            action.Start(job, action.ScheduledEnd, Duration(job));
            return;
        }
        for (int item = 0; item < recipe.Cost.Length; item++)
            if (recipe.Cost[item] > 0) pack.Remove(item, recipe.Cost[item]);
        if (job.Kind == "upgrade-tools")
        {
            toolLevel = 2;
            Announce("Field tools refitted. Gather faster and take two units per stroke.");
        }
        else
        {
            placements.Add(job.Hex, new(job.Hex.X, job.Hex.Z, recipe.Kind));
            Announce($"{recipe.Label} built.");
        }
    }

    bool CartTrailUses(HexCoordinates hex) =>
        trail.Any(point => HexCoordinates.FromPosition(point) == hex);

    void RecoverDeposits()
    {
        foreach (var hex in deposits.Where(pair => pair.Value.RecoverAt <= time).Select(pair => pair.Key).ToArray())
        {
            if (deposits[hex].Remaining == 0)
            {
                // A felled tree or emptied rock must not regrow through the traveler or wagon.
                if (hex == PlayerHex || hex == CartHex || CartTrailUses(hex)) continue;
                terrainRevision++;
            }
            deposits.Remove(hex);
        }
    }

    internal string Save()
    {
        var data = new WildernessSave(1, Seed, player.X, player.Y, facing, cart.X, cart.Y, cartFacing, mode,
            Counts(pack), Counts(cargo), toolLevel, time, placements.Values.ToArray(), deposits.Select(pair =>
            new WildernessDepletion(pair.Key.X, pair.Key.Z, pair.Value.Remaining, pair.Value.RecoverAt)).ToArray(),
            trail.SelectMany(point => new[] { point.X, point.Y }).ToArray(), campSide, SaveTown(), SaveCrew(), SaveVessel(), SaveTrade(), SaveOffshore());
        return JsonSerializer.Serialize(data, WildernessJson.Default.WildernessSave);
    }

    internal static WildernessJourney Load(string json)
    {
        if (string.IsNullOrEmpty(json) || json.Length > 2_000_000) return null;
        try
        {
            var saved = JsonSerializer.Deserialize(json, WildernessJson.Default.WildernessSave);
            if (saved == null || saved.Version != 1 || saved.Mode is not ("parked" or "hitched" or "camp") ||
                !Point(saved.X, saved.Z) || !Point(saved.CartX, saved.CartZ) || !double.IsFinite(saved.Time) || saved.Time < 0)
                return null;
            var game = new WildernessJourney(saved.Seed)
            {
                player = new(saved.X, saved.Z), facing = saved.Facing,
                cart = new(saved.CartX, saved.CartZ), cartFacing = saved.CartFacing,
                time = saved.Time, mode = saved.Mode, toolLevel = Math.Clamp(saved.ToolLevel, 1, 2),
                campSide = saved.CampSide == 1 ? 1 : -1,
            };
            game.RestoreTown(saved.Town);
            game.RestoreCrew(saved.Crew);
            RestorePockets(game.pack, saved.Pack);
            RestorePockets(game.cargo, saved.Cargo);
            var islandPlacements = new List<WildernessPlace>();
            foreach (var place in saved.Placements ?? [])
            {
                if (place == null || !ValidAxes(place.Q, place.R) || place.Kind is not ("campfire" or "workbench" or "shelter"))
                    continue;
                var hex = new HexCoordinates(place.Q, place.R);
                var cell = game.terrain.Get(hex);
                if (!cell.Buildable) islandPlacements.Add(place);
                else if (game.TownResource(hex, cell.Resource) == 0 && !game.TownSolid(hex)) game.placements.TryAdd(hex, place);
            }
            game.InitializeOffshore();
            foreach (var place in islandPlacements)
            {
                var hex = new HexCoordinates(place.Q, place.R);
                var cell = game.terrain.Get(hex);
                if (cell.Buildable && cell.Resource == 0 && !game.OffshoreReserved(hex)) game.placements.TryAdd(hex, place);
            }
            foreach (var deposit in saved.Deposits ?? [])
            {
                if (deposit == null || !ValidAxes(deposit.Q, deposit.R) || !double.IsFinite(deposit.RecoverAt)) continue;
                var hex = new HexCoordinates(deposit.Q, deposit.R);
                int available = Capacity(game.TownResource(hex, game.terrain.Get(hex).Resource));
                if (deposit.RecoverAt > saved.Time && deposit.Remaining >= 0 && deposit.Remaining < available)
                    game.deposits.TryAdd(hex, new(deposit.Remaining, deposit.RecoverAt));
            }
            game.RestoreTrade(saved.Trade);
            game.RestoreOffshore(saved.Offshore);
            game.RecoverOlderIslandVessel(saved);
            game.RestoreVessel(saved.Vessel);
            if (!(game.IsAboard && game.ship) && !game.terrain.Get(game.PlayerHex).Walkable) return null;
            if (game.HasTownCaravan && (game.ship ? !game.WaterVessel(game.CartHex) : !game.terrain.Get(game.CartHex).Walkable))
                return null;
            if (game.mode == "hitched")
            {
                var end = game.cart;
                var points = saved.Trail ?? [];
                for (int i = 0; i + 1 < Math.Min(points.Length, 3000); i += 2)
                {
                    if (!Point(points[i], points[i + 1])) break;
                    var next = new Vector2(points[i], points[i + 1]);
                    game.trail.Enqueue(next);
                    game.trailLength += Vector2.Distance(end, next);
                    end = next;
                }
                if (end != game.player)
                {
                    game.trail.Enqueue(game.player);
                    game.trailLength += Vector2.Distance(end, game.player);
                }
            }
            return game;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    static bool Point(float x, float z) => float.IsFinite(x) && float.IsFinite(z) &&
        MathF.Abs(x) <= 2 * WildernessTerrain.Radius && MathF.Abs(z) <= 2 * WildernessTerrain.Radius &&
        WildernessTerrain.Contains(HexCoordinates.FromPosition(new(x, z)));

    static void RestorePockets(ItemPockets pockets, int[] counts)
    {
        for (int item = 0; item < Math.Min(counts?.Length ?? 0, Limits.Length); item++)
            pockets.AddPartial(item, Math.Max(0, counts[item]));
    }
}
