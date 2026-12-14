// SPDX-License-Identifier: Apache-2.0
// Adapted from Clockwork Labs' BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c:
// BitCraftServer/packages/game/src/game/handlers/player/player_complete_task.rs, plus the
// traveler_task_state.rs and traveler_task_credit_state.rs slot and refresh rules.
// The commission writers, rotation, goods, and settlement progression are Tervain's.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using BitCraft;

namespace Tervain;

internal readonly record struct SoloContractAccess(bool Claimed, int Rank, bool RiverTrade, int CrownRoom = int.MaxValue);
internal sealed record SoloCommissionView(string Id, string Key, string Title, string Client, string Description,
    SoloAmount[] Inputs, SoloAmount Reward, int Crowns, string Status, string Block, double ExpiresAt);
internal sealed record SoloContractReceipt(string Id, string Key, string Title, SoloAmount[] Inputs, SoloAmount Reward,
    int Crowns, string Skill, int Experience, double Clock);
internal sealed record SoloContractsView(int Completed, double NextRefresh, SoloCommissionView[] Offers,
    SoloContractReceipt[] Receipts, double Remaining);
internal sealed record SoloContractsSave(int Version, int Window, bool StarterFilled, int Completed,
    string[] Fulfilled, SoloContractReceipt[] Receipts);

internal sealed class SoloContracts(int seed)
{
    const int Period = 180;
    const int HistorySize = 12;

    sealed record Commission(string Key, string Title, string Client, string Description, SoloAmount[] Inputs,
        SoloAmount Reward, int Crowns, string Skill, int Experience);

    static readonly Commission Starter = new("commons-supplies", "Mend the Commons Marker", "Elin Marr",
        "The marker at the bend has split. Bring wood for a new post and reeds to lash it before the drovers arrive.",
        [new(SoloCatalog.Timber, 2), new(SoloCatalog.Reeds, 2)], new(SoloCatalog.Cord, 1), 4, "foraging", 35);

    static readonly Commission[] Repairs =
    [
        new("ford-repairs", "Repair the Ford Rail", "Elin Marr",
            "The spring water pulled a rail out of the ford. The road crew has a use for a replacement and stone to brace it.",
            [new(SoloCatalog.Timber, 4), new(SoloCatalog.Stone, 3)], new(SoloCatalog.Rations, 1), 17, "masonry", 55),
        new("thatch-bundles", "Bind New Ferry Thatch", "Mara Fen",
            "Packs have been getting wet on Mara's landing. She needs reeds and lashings to patch the shelter roof.",
            [new(SoloCatalog.Reeds, 6), new(SoloCatalog.Cord, 2)], new(SoloCatalog.Rations, 1), 18, "woodworking", 55),
        new("road-steps", "Set the Wayhouse Steps", "Elin Marr",
            "A tired traveler slipped at the wayhouse. The steward is setting aside stone and sound planks so it can be fixed.",
            [new(SoloCatalog.Stone, 5), new(SoloCatalog.Planks, 2)], new(SoloCatalog.Rations, 1), 19, "masonry", 60),
    ];

    static readonly Commission[] Bulk =
    [
        new("road-stock", "Stock the Road Crew", "Elin Marr",
            "The crew is replacing the rotten approaches before the next freight carts come through. They need a full parcel.",
            [new(SoloCatalog.Planks, 6), new(SoloCatalog.Stone, 4)], default, 26, "woodworking", 85),
        new("kiln-levy", "Lay Out the Kiln Order", "Mara Fen",
            "Two stewards upstream asked for kiln-fired stock. Mara is packing the next ferry delivery.",
            [new(SoloCatalog.Bricks, 4), new(SoloCatalog.Clay, 2)], default, 24, "masonry", 85),
    ];

    static readonly Commission Fish = new("ferry-supper", "Supper for the Ferrymen", "Mara Fen",
        "The ferrymen draw in at dusk. Set aside a pair of fresh fish and enough tinder for their fire.",
        [new(SoloCatalog.RiverFish, 2), new(SoloCatalog.Timber, 1)], new(SoloCatalog.Rations, 1), 18, "foraging", 65);

    static readonly Dictionary<string, Commission> Catalog =
        Repairs.Concat(Bulk).Append(Starter).Append(Fish).ToDictionary(entry => entry.Key, StringComparer.Ordinal);

    readonly HashSet<string> fulfilled = new(StringComparer.Ordinal);
    readonly List<SoloContractReceipt> receipts = new(HistorySize);
    int window;
    int completed;
    bool starterFilled;

    internal void Advance(double clock)
    {
        int next = WindowAt(clock);
        if (next <= window) return;
        window = next;
        fulfilled.Clear();
    }

    internal SoloContractsView View(ItemPockets pack, SoloContractAccess access, double clock)
    {
        Advance(clock);
        double refresh = (window + 1L) * Period;
        return new(completed, refresh, Posted(access).Select(entry =>
        {
            string id = OfferId(entry, window);
            bool filled = WasFilled(id);
            return new SoloCommissionView(id, entry.Key, entry.Title, entry.Client, entry.Description,
                (SoloAmount[])entry.Inputs.Clone(), entry.Reward, entry.Crowns, filled ? "fulfilled" : "open",
                filled ? "That commission has already been filled." : Block(pack, access, entry),
                entry == Starter ? 0 : refresh);
        }).ToArray(), receipts.Select(Copy).ToArray(), Math.Max(0, refresh - (ValidClock(clock) ? clock : 0)));
    }

    internal string Fill(ItemPockets pack, string id, SoloContractAccess access, double clock,
        Func<int, bool> creditCrowns, out SoloContractReceipt receipt)
    {
        receipt = null;
        if (string.IsNullOrEmpty(id) || !ValidClock(clock)) return "Choose a posted commission.";
        Advance(clock);
        if (WasFilled(id)) return "That commission has already been filled.";
        var entry = Posted(access).FirstOrDefault(order => OfferId(order, window) == id);
        if (entry == null) return "The steward has posted a new list. Check the current commissions.";

        string block = Block(pack, access, entry);
        if (block.Length != 0) return block;

        // Returning the intake to the pack releases the exact quantities if the reward
        // cannot fit. The purse callback must also reject the entire credit on failure.
        foreach (var input in entry.Inputs) pack.Remove(input.Item, input.Count);
        int added = 0;
        bool settled = false;
        try
        {
            if (entry.Reward.Count > 0)
            {
                added = pack.AddPartial(entry.Reward.Item, entry.Reward.Count);
                if (added != entry.Reward.Count) return "Free a pocket for the commission reward.";
            }

            if (entry.Crowns > 0 && creditCrowns?.Invoke(entry.Crowns) != true)
                return "Your purse cannot hold the full commission reward.";
            settled = true;
        }
        finally
        {
            if (!settled)
            {
                if (added > 0) pack.Remove(entry.Reward.Item, added);
                foreach (var input in entry.Inputs) pack.AddPartial(input.Item, input.Count);
            }
        }

        if (entry == Starter) starterFilled = true;
        else fulfilled.Add(id);
        if (completed < int.MaxValue) completed++;
        receipt = new(id, entry.Key, entry.Title, (SoloAmount[])entry.Inputs.Clone(), entry.Reward,
            entry.Crowns, entry.Skill, entry.Experience, clock);
        if (receipts.Count == HistorySize) receipts.RemoveAt(0);
        receipts.Add(Copy(receipt));
        return "";
    }

    IEnumerable<Commission> Posted(SoloContractAccess access)
    {
        if (!starterFilled) yield return Starter;
        if (!access.Claimed) yield break;
        yield return Repairs[Rotation(Repairs.Length)];
        if (access.Rank >= 2) yield return Bulk[Rotation(Bulk.Length, 1)];
        if (access.RiverTrade) yield return Fish;
    }

    int Rotation(int count, uint offset = 0) => (int)(((ulong)(uint)seed + (uint)window + offset) % (uint)count);
    bool WasFilled(string id) => id == Starter.Key ? starterFilled : fulfilled.Contains(id);

    static string Block(ItemPockets pack, SoloContractAccess access, Commission entry)
    {
        if (pack == null || entry.Inputs.Any(input => pack.Count(input.Item) < input.Count))
            return "Bring the full list of requested goods.";
        if (entry.Crowns > access.CrownRoom) return "Your purse cannot hold the full commission reward.";
        return "";
    }

    static bool ValidClock(double clock) => double.IsFinite(clock) && clock >= 0;
    static int WindowAt(double clock) => ValidClock(clock)
        ? (int)Math.Min(Math.Floor(clock / Period), int.MaxValue - 1d)
        : 0;

    static string OfferId(Commission entry, int period) => entry == Starter
        ? entry.Key
        : entry.Key + ":" + period.ToString(CultureInfo.InvariantCulture);

    static SoloContractReceipt Copy(SoloContractReceipt receipt) =>
        receipt with { Inputs = (SoloAmount[])receipt.Inputs.Clone() };

    internal SoloContractsSave Save(double clock)
    {
        Advance(clock);
        return new(1, window, starterFilled, completed, fulfilled.OrderBy(id => id, StringComparer.Ordinal).ToArray(),
            receipts.Select(Copy).ToArray());
    }

    internal static SoloContracts Load(SoloContractsSave saved, int seed, double clock)
    {
        var contracts = new SoloContracts(seed);
        if (saved is { Version: 1 })
        {
            contracts.window = Math.Clamp(saved.Window, 0, WindowAt(clock));
            contracts.starterFilled = saved.StarterFilled;
            var activeIds = Catalog.Values.Where(order => order != Starter)
                .Select(order => OfferId(order, contracts.window)).ToHashSet(StringComparer.Ordinal);
            foreach (string id in saved.Fulfilled ?? [])
                if (activeIds.Contains(id)) contracts.fulfilled.Add(id);

            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var receipt in (saved.Receipts ?? []).Where(row => ValidReceipt(row, clock) && seen.Add(row.Id)).TakeLast(HistorySize))
            {
                contracts.receipts.Add(Copy(receipt));
                if (receipt.Id == Starter.Key) contracts.starterFilled = true;
                if (activeIds.Contains(receipt.Id)) contracts.fulfilled.Add(receipt.Id);
            }
            int known = Math.Max(contracts.receipts.Count, contracts.fulfilled.Count + (contracts.starterFilled ? 1 : 0));
            contracts.completed = Math.Max(known, saved.Completed);
        }

        contracts.Advance(clock);
        return contracts;
    }

    static bool ValidReceipt(SoloContractReceipt receipt, double now) =>
        receipt?.Key != null && Catalog.TryGetValue(receipt.Key, out var entry) &&
        ValidClock(receipt.Clock) && receipt.Clock <= now && receipt.Id == OfferId(entry, WindowAt(receipt.Clock)) &&
        receipt.Inputs is { Length: > 0 and <= 4 } && receipt.Inputs.All(ValidAmount) &&
        (receipt.Reward == default || ValidAmount(receipt.Reward)) &&
        receipt.Crowns is > 0 and <= 1000 && receipt.Experience is > 0 and <= 1000 &&
        Array.IndexOf(SoloCatalog.Skills, receipt.Skill) >= 0;

    static bool ValidAmount(SoloAmount amount) =>
        amount.Item >= SoloCatalog.Timber && amount.Item <= SoloCatalog.Items.Length && amount.Count is > 0 and <= 1000;
}
