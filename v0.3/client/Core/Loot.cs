using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using BitCraft;

namespace Tervain;

public sealed record SavedLoot(int Id, float X, float Z, SavedStack[] Items);
internal sealed record LootView(int Id, string Name, float X, float Z, float Surface, bool Near, ItemAmount[] Items, int Takeable, ItemAmount[] TakeableItems);

public sealed partial class Journey
{
    const int AldricLoot = 4;
    const float LootReach = 1.65f;
    sealed record LootBody(int Id, Vector2 At)
    {
        public ItemPockets Items { get; } = NewPockets();
        public bool HasItems => PocketItems.Any(item => Items.Count(item) > 0);
    }

    // Keep an emptied body in the save so a reload can never restock the same death.
    readonly Dictionary<int, LootBody> loot = [];

    static string LootName(int id) => id switch
    {
        AldricLoot => "Aldric’s belongings",
        5 => "Torren’s belongings",
        6 => "Mara Venn’s belongings",
        _ => null,
    };

    static Cost[] LootSupplies(int id) => id switch
    {
        AldricLoot => [new(Item.Stone, 1), new(Item.Rope, 1)],
        5 => [new(Item.Wood, 2), new(Item.Rope, 1)],
        6 => [new(Item.Herb, 2), new(Item.Rope, 1)],
        _ => [],
    };

    void RecordLoot(int id, Vector2 at)
    {
        if (loot.ContainsKey(id)) return;
        var body = new LootBody(id, at);
        foreach (var stack in LootSupplies(id)) body.Items.AddPartial((int)stack.Item, stack.Quantity);
        loot.Add(id, body);
        Changed();
    }

    bool LootAvailable() => !IsIndoors && Hp > 0 && (battle == null || battle.Outcome == DndOutcome.Victory);
    bool InLootReach(LootBody body) => Vale.InReach(Player, body.At, LootReach, Built, Blocks);

    int TakeableLoot(LootBody body) => PocketItems.Sum(item => Math.Min(body.Items.Count(item), inventory.RoomFor(item)));

    public string ReadLoot() => JsonSerializer.Serialize(IsIndoors ? [] : loot.Values
        .Where(body => body.HasItems).OrderBy(body => body.Id)
        .Select(body =>
        {
            var fitting = PocketItems.Select(item => Amount((Item)item, Math.Min(body.Items.Count(item), inventory.RoomFor(item))))
                .Where(amount => amount.Count > 0).ToArray();
            return new LootView(body.Id, LootName(body.Id), body.At.X, body.At.Y, Vale.Surface(body.At, Built),
                LootAvailable() && InLootReach(body), Amounts(body.Items), fitting.Sum(amount => amount.Count), fitting);
        }).ToArray(), WorldDisplayContext.Default.LootViewArray);

    public int NearLoot() => !LootAvailable() ? -1 : loot.Values
        .Where(body => body.HasItems && InLootReach(body) && TakeableLoot(body) > 0)
        .OrderBy(body => Vector2.DistanceSquared(Player, body.At)).FirstOrDefault()?.Id ?? -1;

    public bool VisitLoot(int id)
    {
        if (!LootAvailable() || !loot.TryGetValue(id, out var body) || !body.HasItems) return false;
        if (TakeableLoot(body) == 0)
        {
            Say("hint", "Your pack has no room for these supplies.");
            return false;
        }
        // An explicit pickup also dismisses the victory panel. A normal Continue leaves the loot in place.
        if (battle != null && !CombatCommand("continue")) return false;
        Approach(new(ActionKind.Loot, id), body.At, LootReach);
        return true;
    }

    void TakeLoot(int id)
    {
        if (!LootAvailable() || !loot.TryGetValue(id, out var body) || !InLootReach(body)) return;
        var received = new List<string>();
        foreach (int item in PocketItems)
        {
            int taken = body.Items.TransferTo(inventory, item, body.Items.Count(item));
            if (taken > 0) received.Add($"{taken} {ItemNames[item]}");
        }
        if (received.Count == 0)
        {
            if (body.HasItems) Say("hint", "Your pack has no room for these supplies.");
            return;
        }
        Changed();
        var remaining = Amounts(body.Items).Select(item => $"{item.Count} × {item.Name}");
        string result = $"Collected {string.Join(", ", received)}.";
        if (body.HasItems) result += $" Left here: {string.Join(", ", remaining)}.";
        Say("loot", FormattableString.Invariant($"{body.At.X}|{body.At.Y}|{result}"));
    }

    SavedLoot[] SaveLoot() => loot.Values.OrderBy(body => body.Id)
        .Select(body => new SavedLoot(body.Id, body.At.X, body.At.Y, Stacks(body.Items))).ToArray();

    bool HasLootDeath(int id) => id switch
    {
        AldricLoot => GuardHp == 0 && FateHas("killing", WatchwordSite),
        5 or 6 => ResidentCondition(id) == "dead",
        _ => false,
    };

    void LoadLoot(SavedLoot[] saved)
    {
        if (saved == null)
        {
            // Older saves did not record loot. A confirmed death can grant its supplies once.
            if (HasLootDeath(AldricLoot)) RecordLoot(AldricLoot, Guard);
            for (int id = 5; id <= 6; id++)
                if (HasLootDeath(id)) RecordLoot(id, ResidentPosition(id));
            return;
        }
        loot.Clear();
        foreach (var entry in saved)
        {
            if (entry == null || !HasLootDeath(entry.Id)) continue;
            var at = new Vector2(entry.X, entry.Z);
            if (!HexWorld.InPlayArea(at)) continue;
            var body = new LootBody(entry.Id, at);
            if (!loot.TryAdd(entry.Id, body)) continue;
            LoadStacks(entry.Items, body.Items, LootSupplies(entry.Id));
            if (entry.Id == AldricLoot) Guard = at;
            else SetResidentCombatPosition(entry.Id, at);
        }
    }
}
