using System;
using System.Linq;
using System.Text.Json;
using Tervain;

static class FieldWorkChecks
{
    static WorldView Snapshot(Journey game) => JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);
    static int Count(Journey game, string item) => Snapshot(game).Inventory.FirstOrDefault(row => row.Id == item)?.Count ?? 0;
    static Save SaveOf(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save save) => Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    static ValeLivingView Market(Journey game) => JsonSerializer.Deserialize(game.ReadLivingVale(), LivingValeDisplayContext.Default.ValeLivingView);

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

        var save = SaveOf(new Journey());
        var stall = Vale.Sites[34].Approach;
        game = Restore(save with
        {
            X = stall.X, Z = stall.Y, Hp = DndEncounter.PlayerMaxHp,
            ResidentClock = save.ResidentClock with { Hours = 8.3 },
            World = new SavedWorld([new("wood", 15)], [], []), LivingVale = null,
        });
        var before = Market(game);
        var nearlyFull = SaveOf(game);
        nearlyFull.LivingVale.Stock[0] = 2;
        var fuelLimited = Restore(nearlyFull with { LivingVale = nearlyFull.LivingVale with { Fuel = 11 } });
        var rabbitQuote = Market(fuelLimited).Goods.Single(good => good.Id == "rabbit");
        check(rabbitQuote is { CanBarter: false, Block: "The oven can take 1 timber, but this trade costs 2" } &&
            !fuelLimited.BarterLivingVale("rabbit") && fuelLimited.Timber == 15 &&
            Market(fuelLimited).Goods.Single(good => good.Id == "rabbit").Stock == 2,
            "a bin with one space explains why a two-timber quote is refused without charging or removing stock");

        bool filledPack = game.BarterLivingVale("bread") && game.BarterLivingVale("rabbit") &&
            game.BarterLivingVale("cloth") && game.BarterLivingVale("herbs");
        var after = Market(game);
        var fullHealthLoaf = Snapshot(game).Inventory.Single(item => item.Id == "bread");
        check(!fullHealthLoaf.CanUse && fullHealthLoaf.Healing == 0 && fullHealthLoaf.Recovery > 0 &&
            fullHealthLoaf.UseBlock == "Already at full health.",
            "a full-health traveler sees a provision with no healing available");
        check(filledPack && game.Hp == DndEncounter.PlayerMaxHp && Count(game, "bread") == 1 && Count(game, "rabbit") == 1 &&
            Count(game, "cloth") == 1 && Count(game, "herb") == 1 && after.Goods.Zip(before.Goods).All(pair => pair.First.Stock == pair.Second.Stock - 1 &&
                pair.First.InPack == pair.Second.InPack + 1 && pair.First.LastInStock == (pair.First.Stock == 1)) &&
            after.Fuel - before.Fuel == 15 - game.Timber && !game.UseProvision("bread") && Count(game, "bread") == 1,
            "a healthy traveler can take each market good to their pack, reducing stock and supplying fuel, without wasting a loaf");

        save = SaveOf(game);
        game = Restore(save with { Hp = 6 });
        check(!game.UseProvision("rabbit") && game.UseProvision("bread") && game.Hp == 8 && Count(game, "bread") == 0,
            "a saved loaf can be eaten later while injured, and raw meat cannot restore health");
        game.Craft("roast-rabbit");
        check(game.Planned == 0 && game.Work < 0 && Count(game, "rabbit") == 1,
            "cooking without a reachable completed campfire does not reserve or consume meat");
        game.Craft("dressing");
        Until(game, () => game.Planned == 0 && game.Work < 0);
        check(Count(game, "cloth") == 0 && Count(game, "herb") == 0 && Count(game, "dressing") == 1 &&
            game.UseProvision("dressing") && game.Hp == 11 && Count(game, "dressing") == 0,
            "the purchased cloth and herbs become one usable dressing without duplicating its ingredients");

        save = SaveOf(game);
        game = Restore(save with
        {
            World = save.World with { Inventory = [new("rabbit", 2)], Placements = [new(1, "campfire", -7, 4, 0, [])] },
        });
        var fire = Snapshot(game).Placements.Single(placement => placement.Slot == "campfire");
        save = SaveOf(game);
        game = Restore(save with { X = fire.X - .9f, Z = fire.Z });
        game.CraftBatch("roast-rabbit", 2);
        Until(game, () => Snapshot(game).Recipes.Single(recipe => recipe.Id == "roast-rabbit").Progress == 1);
        game = Journey.Load(game.SaveGame());
        game.CraftBatch("roast-rabbit", 2);
        Until(game, () => game.Planned == 0 && game.Work < 0);
        var roast = Snapshot(game).Inventory.Single(item => item.Id == "roast-rabbit");
        check(roast.CanUse && roast.Healing == 1 && roast.Recovery > roast.Healing,
            "an injured traveler sees only the health the portion will actually restore");
        check(game.CanUsePlacement(fire.Id) && Count(game, "rabbit") == 0 && Count(game, "roast-rabbit") == 2 &&
            game.UseProvision("roast-rabbit") && game.Hp == DndEncounter.PlayerMaxHp && Count(game, "roast-rabbit") == 1,
            "a two-rabbit batch resumes at its campfire after reload and only the portion used leaves the pack");

        game = Restore(SaveOf(new Journey()) with
        {
            X = stall.X, Z = stall.Y,
            ResidentClock = save.ResidentClock with { Hours = 8.3 },
            World = new SavedWorld([new("wood", 15), new("bread", 12)], [], []), LivingVale = null,
        });
        before = Market(game);
        check(!game.BarterLivingVale("bread") && game.Timber == 15 && Count(game, "bread") == 12 &&
            Market(game).Goods.Single(good => good.Id == "bread") == before.Goods.Single(good => good.Id == "bread") && Market(game).Fuel == before.Fuel,
            "a full stack rejects the entire barter without spending timber or altering market stock");
    }
}
