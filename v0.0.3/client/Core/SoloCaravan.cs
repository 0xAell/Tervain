using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal readonly record struct SoloCaravanCell(int Q, int R);
internal sealed record SoloCaravanRoom(string Kind, int X, int Z, bool Walkable);
internal sealed record SoloCaravanSave(SoloCaravanCell? Site, int Stage, string Mode, float Facing, bool Aboard,
    int DeckX, int DeckZ, string FirstHitch, string SecondHitch, string[] Animals, bool Rigged, int[] Delivered,
    double BuildAt, SoloCaravanCell[] Route, double NextStepAt, SoloAmount[] Storage);
internal sealed record SoloCaravanView(bool Exists, string Stage, string Mode, int Q, int R, float Facing, bool Aboard,
    int DeckX, int DeckZ, string FirstHitch, string SecondHitch, string[] Animals, bool Travelling,
    int? DestinationQ, int? DestinationR, int[] Route, double BuildRemaining, SoloAmount[] Needed,
    SoloAmount[] Delivered, SoloCaravanRoom[] Rooms, SoloAmount[] Storage, int StorageUsed, int StorageLimit, float X, float Z);

internal sealed class SoloCaravan
{
    internal const int Wheelset = 27, Rafters = 28, RiverFittings = 29;
    internal const int StorageLimit = 20;
    const int RouteLimit = 140;
    const double MaxClock = 1_000_000_000_000;
    const string Land = "land", Ship = "ship";
    static readonly string[] Stages = ["frame", "wheels", "cabin", "ready"];
    static readonly string[] AnimalNames = ["yak-birch", "yak-moss", "horse-willow"];
    static readonly (SoloAmount[] Materials, double Seconds)[] BuildStages =
    [
        ([new(SoloCatalog.Planks, 4), new(SoloCatalog.Cord, 2)], 6),
        ([new(Wheelset, 2)], 8),
        ([new(Rafters, 2), new(SoloCatalog.WovenPanels, 2)], 10),
    ];
    static readonly SoloCaravanRoom[] Rooms =
    [
        new("bed", -1, -1, false),
        new("galley", 1, -1, false),
        new("storage", -1, 1, false),
        new("chart", 1, 1, false),
        new("helm", 0, 2, true),
    ];

    readonly ItemPockets storage;
    readonly int itemLimit;
    readonly HashSet<string> owned = new(StringComparer.Ordinal);
    readonly List<HexCoordinates> route = [];
    int stage;
    bool rigged;
    int[] delivered = new int[BuildStages[0].Materials.Length];
    double buildAt;
    double nextStepAt;

    internal SoloCaravan(int[] stackLimits)
    {
        storage = new(StorageLimit, stackLimits);
        itemLimit = stackLimits.Length;
    }

    internal HexCoordinates? Cell { get; private set; }
    internal string Mode { get; private set; } = Land;
    internal float Facing { get; private set; }
    internal bool Aboard { get; private set; }
    internal int DeckX { get; private set; }
    internal int DeckZ { get; private set; }
    internal string FirstHitch { get; private set; }
    internal string SecondHitch { get; private set; }
    internal bool IsBuilt => Cell.HasValue && stage == BuildStages.Length;
    internal bool Travelling => route.Count != 0;
    internal bool ReadyToMove => IsBuilt && (Mode == Ship ? rigged : FirstHitch != null && SecondHitch != null);
    internal bool HasRiverRig => rigged;
    internal static IReadOnlyList<SoloCaravanRoom> Fixtures => Rooms;
    double Pace => Mode == Ship ? .95 : FirstHitch == "horse-willow" || SecondHitch == "horse-willow" ? 1.15 : 1.35;

    internal string Found(HexCoordinates at, HexCoordinates exit)
    {
        if (Cell.HasValue) return "You already have a caravan or project.";
        if (!SoloTerrain.Valid(at) || at.DistanceTo(exit) != 1)
            return "Choose a transport site inside the survey.";
        Cell = at;
        Facing = Heading(at, exit);
        return "";
    }

    internal string Supply(ItemPockets pack)
    {
        if (!Cell.HasValue || IsBuilt || pack == null) return "There is no caravan project to supply.";
        if (buildAt > 0) return "This stage already has its materials.";
        var materials = BuildStages[stage].Materials;
        bool changed = false;
        for (int i = 0; i < materials.Length; i++)
        {
            var item = materials[i];
            int count = Math.Min(item.Count - delivered[i], pack.Count(item.Item));
            if (count <= 0 || !pack.Remove(item.Item, count)) continue;
            delivered[i] += count;
            changed = true;
        }
        return changed ? "" : "Bring a material still needed for this stage.";
    }

    internal string Build(double now)
    {
        if (!ValidClock(now)) return "Building is unavailable.";
        AdvanceBuild(now);
        if (!Cell.HasValue || IsBuilt) return "There is no unfinished caravan.";
        if (buildAt != 0) return "This stage is already under construction.";
        var work = BuildStages[stage];
        if (work.Materials.Where((item, i) => delivered[i] < item.Count).Any())
            return "Deliver the remaining materials first.";
        buildAt = now + work.Seconds;
        return "";
    }

    void AdvanceBuild(double now)
    {
        if (buildAt <= 0 || buildAt > now) return;
        stage++;
        delivered = IsBuilt ? [] : new int[BuildStages[stage].Materials.Length];
        buildAt = 0;
    }

    internal bool OwnsAnimal(string id) => owned.Contains(id);
    internal bool CanAcquireAnimal(string id) => AnimalNames.Contains(id, StringComparer.Ordinal) && !OwnsAnimal(id);
    internal bool AcquireAnimal(string id) => CanAcquireAnimal(id) && owned.Add(id);

    internal string Hitch(string first, string second)
    {
        if (!IsBuilt || Mode != Land || Travelling) return "Hitch animals to a parked land caravan.";
        if (first == null && second == null)
        {
            FirstHitch = SecondHitch = null;
            return "";
        }
        if (first == second || !OwnsAnimal(first) || !OwnsAnimal(second))
            return "Choose two different hired animals.";
        FirstHitch = first;
        SecondHitch = second;
        return "";
    }

    internal string Fit(string mode, HexCoordinates at, ItemPockets pack, Func<string, HexCoordinates, bool> eligible)
    {
        if (!IsBuilt || Travelling || Cell is not HexCoordinates from) return "Park the finished caravan at a berth first.";
        if (!ValidMode(mode) || mode == Mode || !SoloTerrain.Valid(at) || from.DistanceTo(at) != 1 ||
            eligible?.Invoke(mode, at) != true) return "Choose a suitable refit and an adjacent berth.";
        if (mode == Ship && !rigged)
        {
            if (pack?.Remove(RiverFittings, 1) != true) return "Bring the river fittings for the first river refit.";
            rigged = true;
        }
        Mode = mode;
        Cell = at;
        Facing = Heading(from, at);
        return "";
    }

    internal string Board()
    {
        if (!IsBuilt || Travelling) return "Board the finished caravan while it is parked.";
        if (Aboard) return "You are already aboard.";
        Aboard = true;
        DeckX = DeckZ = 0;
        return "";
    }

    internal string Leave()
    {
        if (!Aboard) return "You are already ashore.";
        if (Travelling) return "Stop at a berth before stepping off.";
        Aboard = false;
        return "";
    }

    internal bool SetDeck(int x, int z)
    {
        if (!IsBuilt || !Aboard || !DeckWalkable(x, z) || Math.Abs(x - DeckX) + Math.Abs(z - DeckZ) > 1)
            return false;
        DeckX = x;
        DeckZ = z;
        return true;
    }

    internal bool AtFixture(string kind) => Aboard && IsBuilt && Rooms.Any(room => room.Kind == kind &&
        Math.Abs(room.X - DeckX) + Math.Abs(room.Z - DeckZ) <= 1);

    static bool DeckWalkable(int x, int z) => x is >= -1 and <= 1 && z is >= -2 and <= 2 &&
        !Rooms.Any(room => room.X == x && room.Z == z && !room.Walkable);

    internal string Transfer(ItemPockets pack, int item, int count, bool deposit)
    {
        if (!IsBuilt || pack == null || item <= 0 || item >= itemLimit || count <= 0)
            return "Choose a cargo stack and quantity.";
        var source = deposit ? pack : storage;
        var destination = deposit ? storage : pack;
        int amount = Math.Min(count, source.Count(item));
        if (amount == 0) return "That stack is empty.";
        return source.TransferTo(destination, item, amount) > 0 ? "" : "Make room for that cargo.";
    }

    // Receives an already planned route. Position changes only at the simulation clock
    // and every single edge is checked again, so changes to geography can stop a trip.
    internal string SetRoute(HexCoordinates[] steps, double now,
        Func<string, HexCoordinates, HexCoordinates, bool> canTravel)
    {
        if (!ReadyToMove || Cell is not HexCoordinates from) return "Finish the transport and hitch two animals for land travel.";
        if (!ValidClock(now) || canTravel == null || steps == null || steps.Length is < 1 or > RouteLimit + 1)
            return "Choose a nearer destination.";
        var path = steps[0] == from ? steps[1..] : steps;
        if (path.Length is < 1 or > RouteLimit) return "Choose a nearer destination.";
        if (!RouteValid(from, path, Mode, canTravel)) return "The transport has no clear route there.";

        route.Clear();
        route.AddRange(path);
        Facing = Heading(from, route[0]);
        nextStepAt = now + Pace;
        return "";
    }

    internal string Advance(double now, Func<string, HexCoordinates, HexCoordinates, bool> canTravel)
    {
        if (!ValidClock(now)) return "";
        AdvanceBuild(now);
        while (Travelling && now >= nextStepAt)
        {
            var from = Cell.Value;
            var next = route[0];
            if (canTravel?.Invoke(Mode, from, next) != true)
            {
                Stop();
                return "The transport stopped because the route is blocked.";
            }
            Facing = Heading(from, next);
            Cell = next;
            route.RemoveAt(0);
            if (Travelling) Facing = Heading(next, route[0]);
            nextStepAt += Pace;
        }
        if (!Travelling) nextStepAt = 0;
        return "";
    }

    internal void Stop()
    {
        route.Clear();
        nextStepAt = 0;
    }

    internal SoloCaravanView View(double now)
    {
        if (ValidClock(now)) AdvanceBuild(now);
        var materials = Cell.HasValue && !IsBuilt ? BuildStages[stage].Materials : [];
        var at = Cell.GetValueOrDefault();
        HexCoordinates? destination = Travelling ? route[^1] : null;
        var pose = Travelling ? Vector2.Lerp(at.Center(), route[0].Center(),
            (float)Math.Clamp(1 - (nextStepAt - now) / Pace, 0, 1)) : at.Center();
        return new(Cell.HasValue, Cell.HasValue ? Stages[stage] : "none", Mode, at.X, at.Z, Facing, Aboard,
            DeckX, DeckZ, FirstHitch, SecondHitch, Owned(), Travelling, destination?.X, destination?.Z,
            route.SelectMany(cell => new[] { cell.X, cell.Z }).ToArray(), buildAt == 0 ? 0 : Math.Max(0, buildAt - now),
            (SoloAmount[])materials.Clone(), materials.Select((item, i) => item with { Count = delivered[i] }).ToArray(),
            IsBuilt ? (SoloCaravanRoom[])Rooms.Clone() : [], Contents(),
            Enumerable.Range(0, StorageLimit).Count(i => storage.PocketAt(i).Count > 0), StorageLimit, pose.X, pose.Y);
    }

    string[] Owned() => AnimalNames.Where(owned.Contains).ToArray();

    SoloAmount[] Contents() => Enumerable.Range(0, StorageLimit).Select(i => storage.PocketAt(i))
        .Where(item => item.Count > 0).GroupBy(item => item.Item)
        .Select(group => new SoloAmount(group.Key, group.Sum(item => item.Count))).OrderBy(item => item.Item).ToArray();

    internal SoloCaravanSave Save() => new(Cell is { } cell ? new(cell.X, cell.Z) : null, stage, Mode, Facing,
        Aboard, DeckX, DeckZ, FirstHitch, SecondHitch, Owned(), rigged, (int[])delivered.Clone(), buildAt,
        route.Select(cell => new SoloCaravanCell(cell.X, cell.Z)).ToArray(), nextStepAt, Contents());

    internal static SoloCaravan Load(SoloCaravanSave saved, double now, int[] stackLimits,
        Func<string, HexCoordinates, HexCoordinates, bool> canTravel)
    {
        if (!ValidClock(now) || stackLimits == null) return null;
        var caravan = new SoloCaravan(stackLimits);
        if (saved == null) return caravan;
        if (saved.Animals == null || saved.Delivered == null || saved.Route == null || saved.Storage == null ||
            !ValidMode(saved.Mode) || !float.IsFinite(saved.Facing) || Math.Abs(saved.Facing) > MathF.PI + .001f ||
            saved.Stage is < 0 or > 3 || !DeckWalkable(saved.DeckX, saved.DeckZ) ||
            !double.IsFinite(saved.BuildAt) || saved.BuildAt < 0 || !double.IsFinite(saved.NextStepAt) ||
            saved.NextStepAt < 0 || saved.Route.Length > RouteLimit) return null;
        foreach (var animal in saved.Animals)
            if (!caravan.AcquireAnimal(animal)) return null;
        if (!ValidHitches(saved, caravan)) return null;
        if (saved.Site is { } site)
        {
            var at = new HexCoordinates(site.Q, site.R);
            if (!SoloTerrain.Valid(at)) return null;
            caravan.Cell = at;
        }
        if (!ValidBuild(saved, caravan.Cell.HasValue, now)) return null;
        if (saved.Storage.Length > StorageLimit) return null;
        var items = new HashSet<int>();
        foreach (var item in saved.Storage)
        {
            if (item.Item <= 0 || item.Item >= stackLimits.Length || item.Count <= 0 || !items.Add(item.Item) ||
                caravan.storage.RoomFor(item.Item) < item.Count) return null;
            caravan.storage.AddPartial(item.Item, item.Count);
        }

        caravan.stage = saved.Stage;
        caravan.Mode = saved.Mode;
        caravan.Facing = saved.Facing;
        caravan.Aboard = saved.Aboard;
        caravan.DeckX = saved.DeckX;
        caravan.DeckZ = saved.DeckZ;
        caravan.FirstHitch = saved.FirstHitch;
        caravan.SecondHitch = saved.SecondHitch;
        caravan.rigged = saved.Rigged;
        caravan.delivered = (int[])saved.Delivered.Clone();
        caravan.buildAt = saved.BuildAt;
        if (saved.Route.Length > 0)
        {
            if (!caravan.ReadyToMove || caravan.Cell is not HexCoordinates current ||
                saved.NextStepAt <= 0 || saved.NextStepAt > now + caravan.Pace) return null;
            var path = saved.Route.Select(cell => new HexCoordinates(cell.Q, cell.R)).ToArray();
            if (!RouteValid(current, path, caravan.Mode, null)) return null;
            if (RouteValid(current, path, caravan.Mode, canTravel))
            {
                caravan.route.AddRange(path);
                caravan.nextStepAt = saved.NextStepAt;
            }
        }
        caravan.AdvanceBuild(now);
        return caravan;
    }

    static bool ValidBuild(SoloCaravanSave saved, bool exists, double now)
    {
        bool ready = exists && saved.Stage == BuildStages.Length;
        if (!ready && (saved.Mode != Land || saved.Aboard || saved.Storage.Length != 0 ||
            saved.Route.Length != 0 || saved.Rigged || saved.FirstHitch != null || saved.DeckX != 0 || saved.DeckZ != 0)) return false;
        if (saved.Mode == Ship && !saved.Rigged || saved.Route.Length == 0 && saved.NextStepAt != 0) return false;
        if (ready) return saved.BuildAt == 0 && saved.Delivered.Length == 0;
        if (!exists && (saved.Stage != 0 || saved.BuildAt != 0 || saved.Delivered.Any(value => value != 0)))
            return false;
        var work = BuildStages[saved.Stage];
        return saved.Delivered.Length == work.Materials.Length &&
            saved.Delivered.Select((count, i) => count >= 0 && count <= work.Materials[i].Count).All(valid => valid)
            && (saved.BuildAt == 0 || saved.BuildAt <= now + work.Seconds &&
                work.Materials.Where((item, i) => saved.Delivered[i] != item.Count).Any() == false);
    }

    static bool ValidHitches(SoloCaravanSave saved, SoloCaravan caravan) =>
        saved.FirstHitch == null && saved.SecondHitch == null ||
        saved.FirstHitch != saved.SecondHitch && caravan.OwnsAnimal(saved.FirstHitch) && caravan.OwnsAnimal(saved.SecondHitch);

    static bool RouteValid(HexCoordinates from, IEnumerable<HexCoordinates> steps, string mode,
        Func<string, HexCoordinates, HexCoordinates, bool> canTravel)
    {
        foreach (var next in steps)
        {
            if (!SoloTerrain.Valid(next) || from.DistanceTo(next) != 1 || canTravel?.Invoke(mode, from, next) == false)
                return false;
            from = next;
        }
        return true;
    }

    static bool ValidMode(string mode) => mode is Land or Ship;
    static bool ValidClock(double clock) => double.IsFinite(clock) && clock >= 0 && clock <= MaxClock;
    static float Heading(HexCoordinates from, HexCoordinates next)
    {
        var step = next.Center() - from.Center();
        return MathF.Atan2(step.X, step.Y);
    }
}
