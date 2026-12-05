using System;
using System.Linq;
using System.Text.Json;
using Tervain;

static class FieldWorkChecks
{
    static WorldView Snapshot(Journey game) => JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);
    static int Count(Journey game, string item) => Snapshot(game).Inventory.FirstOrDefault(row => row.Id == item)?.Count ?? 0;

    static void Until(Journey game, Func<bool> ready)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            if (ready()) return;
            game.Tick(1f / 60, 0, 0, false);
        }
        throw new Exception("Field action did not reach the required state.");
    }

    public static void Run(Action<bool, string> check)
    {
        var game = new Journey();
        var reeds = Snapshot(game).Nodes.First(node => node.Slot == "rush");
        game.HarvestNode(reeds.Id);
        Until(game, () => game.WorkFraction > .25f);
        float fraction = game.WorkFraction;
        game.HarvestNode(reeds.Id);
        check(game.WorkFraction == fraction, "reselecting the same resource keeps its cut in progress");
        Until(game, () => Count(game, "reeds") == 1);
        check(game.CancelAction(), "an active repeat harvest can be stopped between yields");
        for (int frame = 0; frame < 180; frame++) game.Tick(1f / 60, 0, 0, false);
        check(Count(game, "reeds") == 1, "stopping a harvest keeps completed yields without granting another cut");
        game.HarvestNode(reeds.Id);
        Until(game, () => game.Planned == 0 && game.Work < 0);
        check(Count(game, "reeds") == reeds.Capacity && Snapshot(game).Nodes.Single(n => n.Id == reeds.Id).Remaining == 0,
            "one harvest job consumes the remaining yield and stops at depletion");
        check(Snapshot(game).Recipes.Single(r => r.Id == "rope").MaxBatch == reeds.Capacity,
            "batch crafting counts how many recipes the pack can supply");

        game.CraftBatch("rope", reeds.Capacity + 1);
        Until(game, () => Snapshot(game).Recipes.Single(r => r.Id == "rope").Progress == 1);
        check(game.CancelAction() && Count(game, "reeds") == 0 && Count(game, "rope") == 0,
            "pausing a capped batch keeps the materials reserved and its finished work available");
        check(game.CancelCraft("rope") && Count(game, "reeds") == reeds.Capacity - 1 && Count(game, "rope") == 1,
            "cancelling collects the completed item and releases unworked materials");
        game.CraftBatch("rope", reeds.Capacity);
        Until(game, () => game.Planned == 0 && game.Work < 0);
        check(Count(game, "rope") == reeds.Capacity && Count(game, "reeds") == 0,
            "batch crafting completes the outstanding affordable recipes in order");
    }
}
