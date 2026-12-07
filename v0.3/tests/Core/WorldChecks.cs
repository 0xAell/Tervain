using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

static class WorldChecks
{
    static WorldView Snapshot(Journey game) => JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);
    static int Count(Journey game, string id) => Snapshot(game).Inventory.FirstOrDefault(item => item.Id == id)?.Count ?? 0;

    static void WaitForWork(Journey game)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0) return;
        }
        throw new Exception("World action did not finish.");
    }

    static void VerifyFirRegrowth(Journey game, GatherView fir, Action<bool, string> check)
    {
        GatherView Tree(Journey journey) => Snapshot(journey).Nodes.Single(n => n.Id == fir.Id);
        var approach = game.Player;
        game.VisitNode(fir.Id);
        game.Tick(.16f, 0, 0, false);
        float progress = game.WorkFraction;
        game.VisitNode(fir.Id);
        check(progress > 0 && game.WorkFraction == progress && game.CancelAction()
            && Tree(game).Stage == "stump" && game.Timber == fir.Capacity,
            "reselecting a stump keeps timed progress and cancelling leaves its roots and reward intact");

        game.HarvestNode(fir.Id);
        WaitForWork(game);
        check(Tree(game).Stage == "cleared" && game.Timber == fir.Capacity + 1
            && game.ReadNotice().StartsWith("stump-pull|", StringComparison.Ordinal),
            "uprooting clears the stump and grants one timber with its own cue");
        game.HarvestNode(fir.Id);
        WaitForWork(game);
        check(game.Timber == fir.Capacity + 1 && game.NearNode() != fir.Id && game.Go(fir.X, fir.Z),
            "cleared sites no longer qualify for interaction, repeated rewards, or movement collision");
        WaitForWork(game);

        var at = new Vector2(fir.X, fir.Z);
        var saved = JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
        check(Tree(Journey.Load(JsonSerializer.Serialize(saved, SaveContext.Default.Save))).Stage == "cleared"
            && saved.World.Harvest.Single(node => node.Id == fir.Id).RecoverIn > 90,
            "the cleared site and its recovery timer survive reload");
        var away = saved with { World = saved.World with { SavedAt = 1 } };
        game = Journey.Load(JsonSerializer.Serialize(away, SaveContext.Default.Save));
        game.Tick(.16f, 0, 0, false);
        check(Vector2.DistanceSquared(game.Player, at) < .01f && Tree(game).Stage == "cleared",
            "offline regrowth never moves a player who saved on cleared ground");
        check(game.Go(approach.X, approach.Y), "cleared ground stays traversable after the recovery timer expires");
        WaitForWork(game);
        check(Tree(game) is { Stage: "standing" } grown && grown.Remaining == fir.Capacity,
            "the fir regrows with its full yield once the player moves away");
    }

    public static void Run(Action<bool, string> check)
    {
        var game = new Journey();
        game.Visit(2);
        check(game.Planned > 0 && game.ReadNotice() == "", "a distant workshop selection queues travel before showing recipes");
        game.Tick(.16f, -1, 0, false);
        check(game.Planned == 0 && game.ReadNotice() == "", "taking over travel cancels the queued workplace interaction");
        game.Visit(2);
        WaitForWork(game);
        check(game.CanReachSite(2) && game.ReadNotice() == "recipes|", "the public workbench opens its recipes when reached");

        var closedBench = Journey.Load("""{"Version":9,"X":-8,"Z":-4.9,"Hp":12,"Town":{"Briefed":true},"World":{"Inventory":[{"Id":"wood","Count":1},{"Id":"reeds","Count":1}]},"Residents":{"Reports":[{"Victim":6,"Reporter":6,"Crime":"assault","ReportAt":7,"Filed":true}]}}""");
        closedBench.Visit(2);
        check(closedBench.Planned == 0 && closedBench.Work < 0 && !closedBench.Rope &&
            closedBench.ReadNotice().Contains("withholding their tools") &&
            JsonSerializer.Deserialize(closedBench.ReadTown(), TownDisplayContext.Default.TownView).Objective.CraftRecipe == "rope",
            "a filed complaint closes the public bench during the crossing and redirects rope work to the pack");
        check(closedBench.ResidentCrossingAdvice(5).Contains("twist those rushes by hand") &&
            closedBench.ResidentCrossingAdvice(6).Contains("spare rope"),
            "both residents explain the alternate crossing routes when the public bench is closed");
        closedBench.Craft("rope");
        WaitForWork(closedBench);
        check(closedBench.Rope && closedBench.ObjectiveSite == 3 &&
            closedBench.ResidentCrossingAdvice(5).Contains("Lash the timbers"),
            "hand-braiding can repair the crossing without restoring access to the public bench");

        game = new Journey();
        var nodes = Snapshot(game).Nodes;
        check(nodes.Length == 16 && nodes.All(n => n.Remaining == n.Capacity), "the authored resource stands are on valid hexes");
        var wood = nodes.First(n => n.Slot == "pine");
        var stone = nodes.First(n => n.Slot == "stone");
        var reeds = nodes.First(n => n.Slot == "rush");
        var copper = nodes.First(n => n.Slot == "copper");

        var guest = Journey.Load("""{"Version":9,"X":-12.02,"Z":-4.29,"Hp":12}""");
        check(guest.VisitDoor(0), "the test traveler enters the cottage");
        var inside = guest.Player;
        guest.HarvestNode(wood.Id);
        guest.VisitNode(reeds.Id);
        check(guest.IsIndoors && guest.Player == inside && guest.Planned == 0 && guest.Work < 0 &&
            !guest.CheckPlacement("crate", 0, 0, 0).Ok, "outdoor resource and construction actions cannot use a room’s local coordinates");

        game.VisitNode(copper.Id);
        check(copper is { Yield: 0 } && copper.Block.Contains("pickaxe") && game.Planned == 0 &&
            Count(game, "copper") == 0 && Snapshot(game).Nodes.Single(n => n.Id == copper.Id).Remaining == copper.Capacity,
            "a missing pickaxe blocks copper before travel and the resource view explains why");
        var crowded = Journey.Load("""{"Version":9,"X":-12,"Z":0,"Hp":12,"World":{"Inventory":[{"Id":"wood","Count":999},{"Id":"hatchet","Count":1}]}}""");
        crowded.HarvestNode(wood.Id);
        check(Snapshot(crowded).Nodes.Single(n => n.Id == wood.Id) is { Yield: 0, Block: "Make room in your pack first." } &&
            crowded.Planned == 0, "a full pack blocks the gathering route and explains the capacity limit");
        game.VisitNode(wood.Id);
        game.Tick(.16f, 1, 0, false);
        WaitForWork(game);
        check(Count(game, "wood") == 0, "manual movement cancels gathering before its reward");
        game.HarvestNode(wood.Id);
        WaitForWork(game);
        check(Count(game, "wood") == 3 && Snapshot(game).Nodes.Single(n => n.Id == wood.Id) is { Remaining: 0, Stage: "stump", Name: "Fir stump" },
            "continuous extraction adds three timber and leaves a distinct stump for a separate action");
        check(Snapshot(game).Skills.Single(s => s.Id == "woodcutting").Level == 2, "finished harvests raise the relevant skill");
        var save = game.SaveGame();
        game = Journey.Load(save);
        check(Count(game, "wood") == 3 && Snapshot(game).Nodes.Single(n => n.Id == wood.Id).Stage == "stump"
            && Snapshot(game).Skills.Single(s => s.Id == "woodcutting").Level == 2,
            "the unchanged depleted-fir save shape now restores a selectable stump with the original timber and experience");
        VerifyFirRegrowth(Journey.Load(save), wood, check);

        game.VisitNode(reeds.Id);
        WaitForWork(game);
        game.Craft("rope");
        WaitForWork(game);
        check(Count(game, "reeds") == 0 && Count(game, "rope") == 1, "craft consumes the recipe once when work finishes");

        var candidates = HexWorld.Cells.OrderBy(t => Vector2.DistanceSquared(t.Center, game.Player));
        var destination = candidates.First(t => game.CheckPlacement("crate", t.Center.X, t.Center.Y, -1).Ok);
        var at = destination.Center;
        var checkHex = game.CheckPlacement("crate", at.X + .04f, at.Y, -1);
        check(checkHex.Ok && checkHex.Rotation == 5 && (checkHex.X, checkHex.Z) == (at.X, at.Y), "placement preview snaps to a hex and normalizes its six rotations");
        check(game.Place("crate", at.X, at.Y, -1), "a valid nearby hex accepts a construction plan");
        var placed = Snapshot(game).Placements.Single();
        check(placed.Project && placed.Cost.Length == 2 && placed.Delivered.Length == 0
            && Count(game, "wood") == 3 && Count(game, "rope") == 1
            && !game.Place("crate", at.X, at.Y, 1) && !game.Go(at.X, at.Y), "a plan reserves its hex without spending supplies");

        check(game.CheckPlacement("crate", at.X, at.Y, 2).Reason == "A structure or plan already occupies this hex.",
            "a blocked plan identifies the reserved hex even when rotated");

        check(placed.WorkWithPack == placed.WorkRequired, "the plan previews the work the pack can fund");
        game.VisitPlacement(placed.Id);
        for (int frame = 0; frame < 2400 && game.Work < 0 && game.Planned > 0; frame++)
            game.Tick(1f / 60, 0, 0, false);
        var funded = Snapshot(game).Placements.Single();
        check(game.Work >= 0 && funded.Project && funded.WorkDone == 0 && funded.Delivered.Sum(item => item.Count) == 4
            && Count(game, "wood") == 0 && Count(game, "rope") == 0, "one visit delivers materials and starts timed construction");
        game.Tick(.16f, 0, 0, false);
        float progress = game.WorkFraction;
        game.VisitPlacement(placed.Id);
        check(progress > 0 && game.WorkFraction == progress, "reselecting the same build keeps its progress");
        game.Tick(.16f, 1, 0, false);
        check(game.Work < 0 && Snapshot(game).Placements.Single().Delivered.Sum(item => item.Count) == 4,
            "leaving a build keeps its delivered supplies for later");
        game.VisitPlacement(placed.Id);
        WaitForWork(game);
        var built = Snapshot(game).Placements.Single();
        check(!built.Project && built.Id == placed.Id && built.Rotation == placed.Rotation,
            "finished construction keeps the plan’s position, rotation, and identity");

        for (int i = 0; i < stone.Capacity; i++) { game.VisitNode(stone.Id); WaitForWork(game); }
        check(Count(game, "stone") == 3 && !game.Transfer(placed.Id, "stone", 2), "storage interacts only in reach of its owning structure");
        game.VisitPlacement(placed.Id);
        WaitForWork(game);
        check(game.Transfer(placed.Id, "stone", 2)
            && game.PlacementRemovalBlock(placed.Id) == "Take everything out of the crate first."
            && !game.Remove(placed.Id), "a crate stores supplies and protects them from demolition");
        game = Journey.Load(game.SaveGame());
        var restored = Snapshot(game).Placements.Single();
        check(restored.Id == placed.Id && restored.Rotation == 5 && restored.Stored.Single().Count == 2
            && !game.Go(at.X, at.Y), "structure footprint, rotation, and contents restore together");
        check(game.Transfer(placed.Id, "stone", -2) && game.Remove(placed.Id) && game.Go(at.X, at.Y)
            && Count(game, "wood") == 3 && Count(game, "stone") == 3, "empty crate dismantle refunds materials and removes collision");

        var remoteCrafter = Journey.Load("""{"Version":9,"X":-9.5,"Z":3,"Hp":12,"Town":{"Briefed":true},"World":{"Inventory":[{"Id":"wood","Count":2},{"Id":"stone","Count":2},{"Id":"rope","Count":1}]}}""");
        remoteCrafter.Craft("hatchet");
        check(Snapshot(remoteCrafter).Recipes.Single(r => r.Id == "hatchet") is { Approaching: true, CanMake: false, Batch: 0 } &&
            Count(remoteCrafter, "stone") == 2, "a queued workbench approach is visible before any ingredients are charged");
        check(remoteCrafter.CancelAction() && Snapshot(remoteCrafter).Recipes.Single(r => r.Id == "hatchet") is { Approaching: false, CanMake: true } &&
            Count(remoteCrafter, "stone") == 2, "stopping a craft approach restores the recipe without taking materials");
        game.Craft("pickaxe");
        WaitForWork(game);
        check(Count(game, "pickaxe") == 1 && Count(game, "stone") == 0, "tool crafting finds a workbench and consumes its recipe");
        var ready = Snapshot(game).Nodes.Single(n => n.Id == copper.Id);
        game.VisitNode(copper.Id);
        WaitForWork(game);
        check(ready is { Yield: 2, Block: null } && Count(game, "copper") == ready.Yield,
            "the completed pickaxe unlocks mining and the preview matches the credited yield");

        const string buildingSave = """{"Version":4,"X":-10,"Z":3,"Hp":3,"World":{"Inventory":[{"Id":"wood","Count":1},{"Id":"stone","Count":1}]}}""";
        game = Journey.Load(buildingSave);
        var unfundedHex = HexWorld.Cells.OrderBy(t => Vector2.DistanceSquared(t.Center, game.Player))
            .First(t => game.CheckPlacement("crate", t.Center.X, t.Center.Y, 2).Ok).Center;
        var roadHex = HexWorld.Cells
            .Where(t => Vector2.DistanceSquared(t.Center, game.Player) < 16)
            .First(t => game.CheckPlacement("crate", t.Center.X, t.Center.Y, 0).Reason == "Keep the road clear for wagons.");
        check(!game.Place("crate", roadHex.Center.X, roadHex.Center.Y, 0)
            && Snapshot(game).Placements.Length == 0, "an empty wagon lane rejects a new obstacle without reserving its hex");
        var waitingResidentSave = System.Text.Json.Nodes.JsonNode.Parse(buildingSave);
        waitingResidentSave["ResidentClock"] = new System.Text.Json.Nodes.JsonObject
        {
            ["Hours"] = 7.6,
            ["Locations"] = new System.Text.Json.Nodes.JsonArray(new System.Text.Json.Nodes.JsonObject
            {
                ["Site"] = 5, ["X"] = unfundedHex.X, ["Z"] = unfundedHex.Y,
            }),
        };
        var waitingResident = Journey.Load(waitingResidentSave.ToJsonString());
        check(waitingResident.CheckPlacement("crate", unfundedHex.X, unfundedHex.Y, 2).Reason.Contains("the person")
            && !waitingResident.Place("crate", unfundedHex.X, unfundedHex.Y, 2),
            "placement protects a resident standing on an otherwise valid building hex");
        game.SetFreightFootprint(unfundedHex, 0, true);
        check(game.CheckPlacement("crate", unfundedHex.X, unfundedHex.Y, 2).Reason.Contains("delivery cart"),
            "placement protects a delivery cart as it passes through a building hex");
        game.SetFreightFootprint(unfundedHex, 0, false);
        check(game.Place("crate", unfundedHex.X, unfundedHex.Y, 2), "construction can be planned before supplies are gathered");
        int projectId = Snapshot(game).Placements.Single().Id;
        game.VisitPlacement(projectId);
        WaitForWork(game);
        check(!game.Transfer(projectId, "stone", 1), "an unfinished crate does not accept stored inventory");
        game = Journey.Load(game.SaveGame());
        var project = Snapshot(game).Placements.Single();
        check(project.Project && project.Id == projectId && project.Rotation == 2 && project.Delivered.Single().Count == 1
            && Count(game, "wood") == 0, "a partially funded project restores without duplicating its resources");
        string fundedSave = game.SaveGame();
        var fullPackSave = System.Text.Json.Nodes.JsonNode.Parse(fundedSave);
        fullPackSave["World"]["Inventory"].AsArray().Add(
            System.Text.Json.Nodes.JsonNode.Parse("""{"Id":"wood","Count":999}"""));
        var fullPack = Journey.Load(fullPackSave.ToJsonString());
        fullPack.VisitPlacement(projectId, manage: true);
        WaitForWork(fullPack);
        check(fullPack.PlacementRemovalBlock(projectId).StartsWith("Make room in your pack for 1 × ")
            && !fullPack.Remove(projectId) && Snapshot(fullPack).Placements.Single().Delivered.Single().Count == 1,
            "a full pack prevents cancellation and names the space required for its refund");
        check(game.Remove(projectId) && Snapshot(game).Placements.Length == 0 && Count(game, "wood") == 1 && Count(game, "rope") == 0,
            "cancelling a project refunds exactly the supplies delivered");

        const string oldSave = """{"Version":3,"X":-10,"Z":3,"Timber":1,"Rush":0,"Rope":true,"Built":false,"GuardDown":false,"Bell":false,"Hp":3}""";
        game = Journey.Load(oldSave);
        check(Count(game, "wood") == 1 && Count(game, "rope") == 1 && game.ObjectiveSite == 3,
            "previous crossing saves migrate into the field pack without losing quest progress");
    }
}
