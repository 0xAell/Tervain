// SPDX-License-Identifier: Apache-2.0
// Ported from Clockwork Labs' BitCraftPublic at 2b54b028216a4b479997bfbbf9c2b66edec2551c:
// BitCraftServer/packages/game/src/game/entities/inventory_state.rs (add_partial)
// and handlers/inventory/item_stack_move.rs (debit the quantity actually deposited).
// Tervain uses integer item IDs and stack limits in place of database and cargo lookups.
using System;

namespace BitCraft;

internal sealed class ItemPockets
{
    const int AnyItem = -1;
    readonly int[] limits;
    readonly int[] allowed;
    readonly (int Item, int Count)[] pockets;

    // An unrestricted pocket accepts any item. A typed pocket accepts only its assigned ID.
    public ItemPockets(int pocketCount, int[] stackLimits, int[] allowedItems = null)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(pocketCount);
        ArgumentNullException.ThrowIfNull(stackLimits);
        if (Array.Exists(stackLimits, limit => limit <= 0))
            throw new ArgumentException("Stack limits must be positive.", nameof(stackLimits));
        if (allowedItems != null && (allowedItems.Length != pocketCount ||
            Array.Exists(allowedItems, item => item < AnyItem || item >= stackLimits.Length)))
            throw new ArgumentException("Each pocket needs a valid item ID or -1.", nameof(allowedItems));

        limits = (int[])stackLimits.Clone();
        allowed = allowedItems == null ? null : (int[])allowedItems.Clone();
        pockets = new (int, int)[pocketCount];
    }

    public (int Item, int Count) PocketAt(int index) =>
        pockets[index].Count == 0 ? (AnyItem, 0) : pockets[index];

    public void Clear() => Array.Clear(pockets);

    public int Count(int item)
    {
        int total = 0;
        foreach (var pocket in pockets)
            if (pocket.Item == item) total += pocket.Count;
        return total;
    }

    public int RoomFor(int item)
    {
        if ((uint)item >= (uint)limits.Length) return 0;
        long room = 0;
        int held = 0;
        for (int i = 0; i < pockets.Length; i++)
        {
            if (allowed != null && allowed[i] != AnyItem && allowed[i] != item) continue;
            var pocket = pockets[i];
            if (pocket.Count > 0 && pocket.Item != item) continue;
            held += pocket.Count;
            room += limits[item] - pocket.Count;
        }
        // Combined totals are exposed to the game and its save format as signed integers.
        return (int)Math.Min(room, int.MaxValue - held);
    }

    public int AddPartial(int item, int quantity)
    {
        if (quantity <= 0) return 0;
        int accepted = Math.Min(quantity, RoomFor(item));
        int remaining = accepted;
        for (int i = 0; i < pockets.Length && remaining > 0; i++)
        {
            var pocket = pockets[i];
            if (pocket.Count == 0 || pocket.Item != item) continue;
            int fill = Math.Min(remaining, limits[item] - pocket.Count);
            pockets[i].Count += fill;
            remaining -= fill;
        }
        for (int i = 0; i < pockets.Length && remaining > 0; i++)
        {
            if (pockets[i].Count != 0) continue;
            if (allowed != null && allowed[i] != AnyItem && allowed[i] != item) continue;
            int fill = Math.Min(remaining, limits[item]);
            pockets[i] = (item, fill);
            remaining -= fill;
        }
        return accepted;
    }

    public bool Remove(int item, int quantity)
    {
        if (quantity <= 0 || Count(item) < quantity) return false;
        Debit(item, quantity);
        return true;
    }

    void Debit(int item, int quantity)
    {
        for (int i = 0; i < pockets.Length && quantity > 0; i++)
        {
            if (pockets[i].Item != item || pockets[i].Count == 0) continue;
            int taken = Math.Min(quantity, pockets[i].Count);
            pockets[i].Count -= taken;
            quantity -= taken;
        }
    }

    public int TransferTo(ItemPockets destination, int item, int quantity)
    {
        if (destination == null || destination == this || quantity <= 0 || Count(item) < quantity)
            return 0;
        int deposited = destination.AddPartial(item, quantity);
        Debit(item, deposited);
        return deposited;
    }
}
