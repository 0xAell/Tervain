// SPDX-License-Identifier: Apache-2.0
// Adapted from Clockwork Labs' BitCraftPublic revision 2b54b028216a4b479997bfbbf9c2b66edec2551c:
// BitCraftServer/packages/game/src/game/handlers/player_craft/passive_craft_{queue,process,collect,cancel}.rs.
// Tervain supplies the stations, recipe quantities, durations, browser clock and local inventory.
using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal enum SoloPassiveResult
{
    Accepted, Invalid, Full, MissingInputs, PackFull, MissingJob, NotReady, AlreadyReady, StaleRequest,
}

internal enum SoloPassivePhase { Queued, Processing, Ready }

internal sealed record SoloPassiveJob(int Id, int Q, int R, string Recipe, int Count, double QueuedAt,
    double? StartedAt, double Duration, SoloPassivePhase Phase, SoloAmount[] Reserved, SoloAmount Output)
{
    internal double End => StartedAt.GetValueOrDefault() + Duration;
}

internal sealed record SoloPassiveSave(int NextId, SoloPassiveJob[] Jobs);
internal sealed record SoloPassiveView(int Id, string Recipe, int Count, string Status, double Remaining, SoloAmount Output);
internal sealed record SoloPassiveStationView(int Q, int R, bool Active);
internal sealed record SoloWorkshopView(int NextId, int Capacity, string[] Recipes, SoloPassiveView[] Jobs);

internal sealed class SoloPassiveQueue
{
    internal const int MaxBatch = 5;
    const int MaxItemQuantity = 1000;
    const double MaxDuration = 600;
    readonly Dictionary<HexCoordinates, Station> stations = [];

    sealed record Station(string Kind)
    {
        internal List<SoloPassiveJob> Jobs { get; } = [];
    }

    internal int NextId { get; private set; } = 1;

    internal static bool Supports(string stationKind, string recipeId) => UnitTime(stationKind, recipeId) > 0;
    internal static int Capacity(string stationKind) => stationKind switch { "bench" => 3, "kiln" => 4, _ => 0 };
    static int Slots(string stationKind) => stationKind switch { "bench" => 1, "kiln" => 2, _ => 0 };

    static int UnitTime(string stationKind, string recipeId) => (stationKind, recipeId) switch
    {
        ("bench", "planks") => 15,
        ("bench", "woven-panels") => 20,
        ("kiln", "bricks") => 19,
        ("kiln", "ingot") => 27,
        ("kiln", "hearth-tiles") => 35,
        _ => 0,
    };

    internal SoloPassiveResult Queue(ItemPockets pack, HexCoordinates at, string kind, SoloRecipe recipe,
        int count, double now, out int jobId, int expectedId = 0)
    {
        jobId = 0;
        var definition = SoloCatalog.Recipes.FirstOrDefault(candidate => candidate.Id == recipe?.Id);
        int unitTime = UnitTime(kind, definition?.Id);
        if (pack == null || definition == null || definition.Station != kind || unitTime == 0
            || !SoloTerrain.Valid(at) || !ValidClock(now) || count is < 1 or > MaxBatch || NextId == int.MaxValue)
            return SoloPassiveResult.Invalid;
        if (expectedId != 0 && expectedId != NextId) return SoloPassiveResult.StaleRequest;

        stations.TryGetValue(at, out var station);
        if (station != null)
        {
            if (station.Kind != kind) return SoloPassiveResult.Invalid;
            if (station.Jobs.Count >= Capacity(kind)) return SoloPassiveResult.Full;
        }

        var reserved = definition.Inputs.GroupBy(item => item.Item)
            .Select(stack => new SoloAmount(stack.Key, stack.Sum(item => item.Count) * count)).ToArray();
        if (reserved.Any(item => pack.Count(item.Item) < item.Count)) return SoloPassiveResult.MissingInputs;

        // Check every item before debiting so a rejected batch leaves the pack intact.
        foreach (var item in reserved) pack.Remove(item.Item, item.Count);
        if (station == null)
        {
            station = new Station(kind);
            stations.Add(at, station);
        }

        Advance(station, now);
        jobId = NextId++;
        var output = definition.Output with { Count = definition.Output.Count * count };
        station.Jobs.Add(new(jobId, at.X, at.Z, definition.Id, count, now, null, unitTime * count,
            SoloPassivePhase.Queued, reserved, output));
        FillSlots(station, now);
        return SoloPassiveResult.Accepted;
    }

    internal SoloPassiveResult Collect(ItemPockets pack, HexCoordinates at, int id, double now, out SoloAmount output)
    {
        output = default;
        if (pack == null || !ValidClock(now)) return SoloPassiveResult.Invalid;
        if (!stations.TryGetValue(at, out var station)) return SoloPassiveResult.MissingJob;
        Advance(station, now);
        int index = station.Jobs.FindIndex(job => job.Id == id);
        if (index < 0) return SoloPassiveResult.MissingJob;

        var job = station.Jobs[index];
        if (job.Phase != SoloPassivePhase.Ready) return SoloPassiveResult.NotReady;
        if (pack.RoomFor(job.Output.Item) < job.Output.Count) return SoloPassiveResult.PackFull;

        pack.AddPartial(job.Output.Item, job.Output.Count);
        output = job.Output;
        Remove(at, station, index, now);
        return SoloPassiveResult.Accepted;
    }

    internal SoloPassiveResult Cancel(ItemPockets pack, HexCoordinates at, int id, double now)
    {
        if (pack == null || !ValidClock(now)) return SoloPassiveResult.Invalid;
        if (!stations.TryGetValue(at, out var station)) return SoloPassiveResult.MissingJob;
        Advance(station, now);
        int index = station.Jobs.FindIndex(job => job.Id == id);
        if (index < 0) return SoloPassiveResult.MissingJob;

        var job = station.Jobs[index];
        if (job.Phase == SoloPassivePhase.Ready) return SoloPassiveResult.AlreadyReady;
        if (!Refund(pack, job.Reserved)) return SoloPassiveResult.PackFull;
        Remove(at, station, index, now);
        return SoloPassiveResult.Accepted;
    }

    static bool Refund(ItemPockets pack, SoloAmount[] reserved)
    {
        // Different ingredients compete for the same empty pockets. Roll back any accepted
        // credits if the full refund cannot fit, and leave the job available to retry.
        for (int i = 0; i < reserved.Length; i++)
        {
            var item = reserved[i];
            int accepted = pack.AddPartial(item.Item, item.Count);
            if (accepted == item.Count) continue;
            if (accepted > 0) pack.Remove(item.Item, accepted);
            for (int j = 0; j < i; j++) pack.Remove(reserved[j].Item, reserved[j].Count);
            return false;
        }
        return true;
    }

    void Remove(HexCoordinates at, Station station, int index, double now)
    {
        station.Jobs.RemoveAt(index);
        if (station.Jobs.Count == 0) stations.Remove(at);
        else FillSlots(station, now);
    }

    internal SoloPassiveView[] View(HexCoordinates at, double now)
    {
        if (!ValidClock(now) || !stations.TryGetValue(at, out var station)) return [];
        Advance(station, now);
        return station.Jobs.Select(job => new SoloPassiveView(job.Id, job.Recipe, job.Count,
            job.Phase switch
            {
                SoloPassivePhase.Queued => "queued",
                SoloPassivePhase.Processing => "processing",
                _ => "ready",
            }, job.Phase == SoloPassivePhase.Processing ? Math.Max(0, job.End - now) : 0,
            job.Output)).ToArray();
    }

    static void Advance(Station station, double now)
    {
        // Finish earlier slots first. The next job starts when a slot was freed, even if
        // the station has been offscreen for multiple job durations.
        while (true)
        {
            int first = -1;
            for (int i = 0; i < station.Jobs.Count; i++)
            {
                var job = station.Jobs[i];
                if (job.Phase != SoloPassivePhase.Processing || job.End > now) continue;
                if (first < 0 || job.End < station.Jobs[first].End) first = i;
            }
            if (first < 0) return;

            var finished = station.Jobs[first];
            station.Jobs[first] = finished with { Phase = SoloPassivePhase.Ready };
            FillSlots(station, finished.End);
        }
    }

    static void FillSlots(Station station, double from)
    {
        int free = Slots(station.Kind) - station.Jobs.Count(job => job.Phase == SoloPassivePhase.Processing);
        for (int i = 0; i < station.Jobs.Count && free > 0; i++)
        {
            var job = station.Jobs[i];
            if (job.Phase != SoloPassivePhase.Queued) continue;
            station.Jobs[i] = job with { StartedAt = Math.Max(from, job.QueuedAt), Phase = SoloPassivePhase.Processing };
            free--;
        }
    }

    internal SoloPassiveStationView[] Stations(double now)
    {
        var view = new List<SoloPassiveStationView>(stations.Count);
        foreach (var (hex, station) in stations)
        {
            Advance(station, now);
            view.Add(new(hex.X, hex.Z, station.Jobs.Any(job => job.Phase == SoloPassivePhase.Processing)));
        }
        return view.ToArray();
    }

    internal SoloPassiveSave Save() => new(NextId, stations.Values.SelectMany(station => station.Jobs)
        .OrderBy(job => job.Id).Select(job => job with { Reserved = (SoloAmount[])job.Reserved.Clone() }).ToArray());

    internal static SoloPassiveQueue Load(SoloPassiveSave save, double now, Func<HexCoordinates, string> stationAt)
    {
        if (!ValidClock(now) || stationAt == null) return null;
        if (save == null) return new();
        if (save.Jobs == null || save.NextId < 1 || save.Jobs.Any(job => job == null)) return null;

        var queue = new SoloPassiveQueue { NextId = save.NextId };
        var ids = new HashSet<int>();
        foreach (var job in save.Jobs.OrderBy(job => job.Id))
        {
            var at = new HexCoordinates(job.Q, job.R);
            if (!SoloTerrain.Valid(at) || job.Id < 1 || job.Id >= save.NextId || !ids.Add(job.Id)) return null;
            string kind = stationAt(at);
            if (!Supports(kind, job.Recipe) || !ValidJob(job, now)) return null;

            if (!queue.stations.TryGetValue(at, out var station))
            {
                station = new Station(kind);
                queue.stations.Add(at, station);
            }
            if (station.Jobs.Count >= Capacity(kind)) return null;
            station.Jobs.Add(job with { Reserved = (SoloAmount[])job.Reserved.Clone() });
        }

        foreach (var station in queue.stations.Values)
        {
            int running = station.Jobs.Count(job => job.Phase == SoloPassivePhase.Processing);
            if (running > Slots(station.Kind) ||
                running < Slots(station.Kind) && station.Jobs.Any(job => job.Phase == SoloPassivePhase.Queued)) return null;
            Advance(station, now);
        }
        return queue;
    }

    static bool ValidJob(SoloPassiveJob job, double now)
    {
        if (job.Count is < 1 or > MaxBatch || !ValidClock(job.QueuedAt) || job.QueuedAt > now
            || !double.IsFinite(job.Duration) || job.Duration <= 0 || job.Duration > MaxDuration
            || !ValidItem(job.Output) || job.Reserved is not { Length: > 0 and <= 8 }
            || job.Reserved.Any(item => !ValidItem(item))
            || job.Reserved.Select(item => item.Item).Distinct().Count() != job.Reserved.Length) return false;

        if (job.Phase == SoloPassivePhase.Queued) return !job.StartedAt.HasValue;
        if (job.StartedAt is not double start || !ValidClock(start) || start < job.QueuedAt || start > now) return false;
        return job.Phase == SoloPassivePhase.Processing || job.Phase == SoloPassivePhase.Ready && job.End <= now;
    }

    static bool ValidItem(SoloAmount item) =>
        item.Item is >= SoloCatalog.Timber and <= SoloCatalog.WovenPanels && item.Count is > 0 and <= MaxItemQuantity;

    static bool ValidClock(double now) => double.IsFinite(now) && now >= 0;
}
