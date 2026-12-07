using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tervain;
using BitCraft;

static class BitCraftProjectChecks
{
    static WorldView Snapshot(Journey game) => JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);
    static void Finish(Journey game)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0) return;
        }
        throw new Exception("The project did not reach its funded work limit.");
    }

    public static void Run(Action<bool, string> check)
    {
        check(ProjectWork.FundedCap(1, 2, 3) == 1 && ProjectWork.FundedCap(1, 7, 5) == 0
            && ProjectWork.FundedCap(7, 7, 5) == 5 && ProjectWork.FundedCap(99, 7, 5) == 5,
            "construction floors fractional material funding and caps work at recipe completion");

        const string stash = """{"Version":4,"X":-10,"Z":3,"Hp":3,"World":{"Inventory":[{"Id":"wood","Count":1}]}}""";
        var game = Journey.Load(stash);
        var site = HexWorld.Cells.OrderBy(t => Vector2.DistanceSquared(t.Center, game.Player))
            .First(t => game.CheckPlacement("fence", t.Center.X, t.Center.Y, 2).Ok).Center;
        check(game.Place("fence", site.X, site.Y, 2), "the selected fence site is buildable");
        var plan = Snapshot(game).Placements.Single();
        game.VisitPlacement(plan.Id);
        Finish(game);
        plan = Snapshot(game).Placements.Single();
        check(plan.Project && plan.WorkDone == 1 && plan.WorkFunded == 1 && plan.WorkRequired == 3
            && plan.Delivered.Single().Count == 1,
            "a partially funded fence stops exactly at the paid work limit");
        game.VisitPlacement(plan.Id);
        Finish(game);
        check(Snapshot(game).Placements.Single().WorkDone == 1, "revisiting without more materials cannot grant unpaid work");

        var save = game.SaveGame();
        game = Journey.Load(save);
        check(Snapshot(game).Placements.Single().WorkDone == 1, "earned project work survives reload");
        var legacySave = JsonNode.Parse(save);
        var legacyPlan = legacySave["World"]["Placements"][0].AsObject();
        legacyPlan.Remove("WorkDone");
        var old = Snapshot(Journey.Load(legacySave.ToJsonString())).Placements.Single();
        check(old.WorkDone == 0 && old.Delivered.Single().Count == 1,
            "legacy project saves begin with their original delivered materials and no work");
        legacyPlan["WorkDone"] = int.MaxValue;
        var damaged = Journey.Load(legacySave.ToJsonString());
        check(Snapshot(damaged).Placements.Single().WorkDone == 1, "a corrupt work count cannot exceed the funded cap");

        var wood = Snapshot(game).Nodes.First(node => node.Slot == "pine");
        game.VisitNode(wood.Id);
        Finish(game);
        game.VisitPlacement(plan.Id);
        Finish(game);
        var built = Snapshot(game).Placements.Single();
        check(!built.Project && built.Id == plan.Id && built.Rotation == 2 && built.WorkDone == 3,
            "the funded final stage completes the same structure and keeps its identity");

        var data = JsonSerializer.Deserialize(save, SaveContext.Default.Save);
        foreach (int rotation in Enumerable.Range(0, 6))
        {
            var fence = data.World.Placements.Single() with { Rotation = rotation };
            var layout = data with { World = data.World with { Placements = [fence] } };
            var walkway = Journey.Load(JsonSerializer.Serialize(layout, SaveContext.Default.Save));
            float yaw = rotation * MathF.PI / 3;
            var rail = new Vector2(MathF.Cos(yaw), -MathF.Sin(yaw));
            var side = new Vector2(-rail.Y, rail.X);
            var railEnd = site + rail * .35f;
            var besideRail = site + side * .28f;
            check(!walkway.Go(railEnd.X, railEnd.Y)
                && (walkway.Go(besideRail.X, besideRail.Y) || walkway.Go(2 * site.X - besideRail.X, 2 * site.Y - besideRail.Y)),
                $"a fence at rotation {rotation} blocks its rail and leaves an approach along its side");
        }

        var savedSite = data.World.Placements.Single() with {
            Recipe = "crate", Project = false, Contents = [new SavedStack("stone", 998)], Delivered = null
        };
        var nearFull = data with { World = data.World with { Placements = [savedSite], Inventory = [new SavedStack("stone", 4)] } };
        game = Journey.Load(JsonSerializer.Serialize(nearFull, SaveContext.Default.Save));
        check(game.TransferSpace(plan.Id, "stone", true) == 1 && game.Transfer(plan.Id, "stone", 4),
            "a crate previews and accepts the same remaining stack space");
        check(Snapshot(game).Inventory.Single().Count == 3 && Snapshot(game).Placements.Single().Stored.Single().Count == 999,
            "a partial transfer debits only the accepted quantity");
        check(!game.Transfer(plan.Id, "stone", 1), "a full crate refuses further deposits");
        game = Journey.Load(game.SaveGame());
        check(Snapshot(game).Inventory.Single().Count == 3 && Snapshot(game).Placements.Single().Stored.Single().Count == 999,
            "pocket transfers preserve all old-format inventory totals through a save round trip");
    }
}
