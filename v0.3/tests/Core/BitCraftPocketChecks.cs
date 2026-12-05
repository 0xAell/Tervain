using System;
using BitCraft;

static class BitCraftPocketChecks
{
    public static void Run(Action<bool, string> check)
    {
        var mixed = new ItemPockets(4, [4, 2], [1, -1, -1, -1]);
        check(mixed.AddPartial(0, 5) == 5 && mixed.PocketAt(0) == (-1, 0) &&
            mixed.PocketAt(1) == (0, 4) && mixed.PocketAt(2) == (0, 1),
            "empty pockets respect the allowed item and overflow in pocket order");
        check(mixed.Remove(0, 4) && mixed.AddPartial(0, 4) == 4 &&
            mixed.PocketAt(1) == (0, 1) && mixed.PocketAt(2) == (0, 4),
            "a matching partial stack fills before an earlier empty pocket");
        check(mixed.AddPartial(1, 5) == 4 && mixed.PocketAt(0) == (1, 2) &&
            mixed.PocketAt(3) == (1, 2) && mixed.RoomFor(1) == 0,
            "a different item never displaces an occupied pocket");

        var crate = new ItemPockets(1, [3, 1], [0]);
        crate.AddPartial(0, 1);
        check(mixed.TransferTo(crate, 0, 5) == 2 && mixed.Count(0) == 3 && crate.Count(0) == 3,
            "a whole-stack request leaves everything that could not fit in its source");
        check(mixed.TransferTo(crate, 0, 1) == 0 && mixed.TransferTo(crate, 1, 1) == 0 &&
            mixed.TransferTo(mixed, 0, 1) == 0 && mixed.Count(0) == 3 && crate.Count(1) == 0,
            "full, ineligible and same-inventory transfers cannot move or create items");
        check(crate.TransferTo(mixed, 0, 4) == 0 && !crate.Remove(0, 4) && crate.Count(0) == 3,
            "a stale request for more than the source holds leaves both inventories alone");
        check(crate.TransferTo(mixed, 0, 1) == 1 && mixed.Count(0) == 4 && crate.Count(0) == 2,
            "moving back to the pack preserves the combined item count");
        check(mixed.AddPartial(-1, 2) == 0 && mixed.AddPartial(2, 2) == 0 &&
            mixed.AddPartial(0, -1) == 0 && mixed.TransferTo(crate, 0, 0) == 0,
            "invalid item IDs and nonpositive quantities have no effect");
        mixed.Clear();
        check(mixed.Count(0) == 0 && mixed.Count(1) == 0 && mixed.RoomFor(0) == 12,
            "clearing an inventory for a save restore preserves its slot permissions");

        var large = new ItemPockets(2, [int.MaxValue]);
        large.AddPartial(0, int.MaxValue - 1);
        check(large.AddPartial(0, 3) == 1 && large.Count(0) == int.MaxValue && large.RoomFor(0) == 0,
            "aggregate item counts always fit the signed integer used in saves");
    }
}
