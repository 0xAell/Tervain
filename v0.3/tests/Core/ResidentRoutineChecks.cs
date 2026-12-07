using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;

namespace Tervain;

internal static class ResidentRoutineChecks
{
    public static void Run(Action<bool, string> check)
    {
        var ferry = Journey.Load("""{"Version":7,"X":-10,"Z":3,"Hp":12,"ResidentClock":{"Hours":8.4,"LastLongRest":-100}}""");
        var home = ferry.ResidentPosition(5);
        var initialClock = ferry.ResidentTimeHours;
        TravelTime(ferry, 9);
        check(Vector2.Distance(ferry.ResidentPosition(5), home) > 1 && ferry.ResidentActivity(5).Contains("tackle"),
            "Torren physically follows his morning route to the workbench");
        var time = ferry.ResidentTimeHours;
        var position = ferry.ResidentPosition(5);
        var restored = Journey.Load(ferry.SaveGame());
        check(time > initialClock && Math.Abs(restored.ResidentTimeHours - time) < 1e-8
            && Vector2.Distance(restored.ResidentPosition(5), position) < .01f,
            "clock and resident positions survive save and reload without snapping home");
        restored.Visit(5);
        TravelTime(restored, 5);
        bool spoke = false;
        for (string notice; (notice = restored.ReadNotice()).Length != 0;)
            spoke |= notice.StartsWith("talk|Torren");
        check(spoke, "talk routes follow the resident's live position after the workday moves them");

        var talking = Journey.Load("""
            {"Version":8,"X":-5.9,"Z":-2.4,"Hp":12,"ResidentClock":{"Hours":8.4},
             "World":{"Harvest":[{"Id":3,"Remaining":0,"RecoverIn":0.25}]}}
            """);
        var speaker = talking.ResidentPosition(5);
        var beforeTalk = talking.ResidentTimeHours;
        var beforeRecovery = talking.WorldRevision;
        for (int i = 0; i < 10; i++) talking.TickConversation(.1f, 5);
        check(talking.ResidentPosition(5) == speaker && talking.ResidentTimeHours > beforeTalk &&
            talking.WorldRevision > beforeRecovery && talking.ReadCombat() == "null",
            "conversation holds the speaker while the clock and world resources continue in real time without initiative");

        var distant = Journey.Load("""{"Version":9,"X":-2.1,"Z":4,"Hp":12,"ResidentClock":{"Hours":8.4}}""");
        var beforeInterruption = distant.ResidentPosition(5);
        bool continued = distant.TickConversation(.1f, 5);
        check(!continued && distant.ResidentPosition(5) != beforeInterruption,
            "an out-of-reach conversation closes and the resident continues their route");

        var reeve = Journey.Load("""{"Version":7,"X":-10,"Z":3,"Hp":12,"Built":true,"Bell":true,"GuardDown":true,"ResidentClock":{"Hours":11.6,"LastLongRest":-100}}""");
        TravelTime(reeve, 30);
        check(reeve.ResidentPosition(6).X > 6.3f && reeve.ResidentActivity(6).Contains("Rillford"),
            "Mara walks across the repaired span to meet the carters after the bell");
        check(reeve.ResidentSnapshot().Length == 14, "routine snapshot includes both residents and authoritative elevations");

        var camp = Journey.Load("""
            {"Version":7,"X":-2.1,"Z":4,"Hp":3,"SharedSpellSlots":0,
             "Residents":{"RandomState":1},
             "World":{"Placements":[{"Id":1,"Recipe":"campfire","Q":-7,"R":4,"Rotation":0}]}}
            """);
        var exposed = Journey.Load("""{"Version":9,"X":-2.1,"Z":4,"Hp":3}""");
        check(!exposed.CanShortRest() && !exposed.CanLongRest() && !exposed.HasRestShelter() &&
            exposed.ShortRestBlock().Contains("Find shelter") && camp.HasRestShelter() && camp.CanShortRest() && camp.RestHitDice == 1,
            "rest needs a reachable shelter and older travelers receive their unused Hit Die");
        double beforeShort = camp.ResidentTimeHours;
        camp.VisitPlacement(1);
        TravelTime(camp, 8);
        check(camp.Hp == 8 && camp.RestHitDice == 0 && camp.SharedSpellSlots == 0 &&
            Math.Abs(camp.ResidentTimeHours - beforeShort - 1 - 8d / 60d) < .01,
            "a campfire visit spends a rolled Hit Die for an hour-long rest without restoring spell slots");
        camp = Journey.Load(camp.SaveGame());
        check(!camp.ShortRest() && camp.RestHitDice == 0 && camp.Hp == 8 && camp.ShortRestBlock().Contains("No Hit Dice"),
            "an exhausted Hit Die persists after reload and prevents repeating short-rest healing");
        camp.VisitPlacement(1);
        check(camp.Planned == 0 && camp.Work < 0 && camp.CampfireRestBlock(1).Contains("No Hit Dice"),
            "an unavailable campfire rest does not start travel or work");
        var preview = Journey.Load("""
            {"Version":9,"X":-2.1,"Z":4,"Hp":3,"ResidentClock":{"Hours":23.5,"LastLongRest":-100}}
            """);
        check(preview.RestPreview(false).Contains("Ends Day 2 · 00:30") &&
            preview.RestPreview(true).Contains("Ends Day 2 · 07:30"),
            "both rest previews report the correct in-world date and hour across midnight");
        double beforeRest = camp.ResidentTimeHours;
        check(camp.LongRest() && camp.Hp == DndEncounter.PlayerMaxHp && camp.RestHitDice == 1 && camp.SharedSpellSlots == DndEncounter.MaxSpellSlots &&
            Math.Abs(camp.ResidentTimeHours - beforeRest - 8) < .01 && !Journey.Load(camp.SaveGame()).LongRest(),
            "a long campfire rest restores health, the Hit Die and spells and persists its daily limit");
        var rested = Journey.Load(camp.SaveGame());
        check(rested.ShortRestBlock().Contains("no health to recover") && rested.LongRestBlock().Contains("16 h"),
            "a rested traveler is told why short rest is unavailable and when a long rest can begin");

        var unwelcome = Journey.Load("""
            {"Version":9,"X":-12.02,"Z":-4.29,"Hp":3,
             "Residents":{"Entries":[{"Site":5,"Assaulted":true}]}}
            """);
        check(unwelcome.VisitDoor(0) && unwelcome.HasRestShelter() &&
            unwelcome.ShortRestBlock().Contains("Torren will not offer") &&
            !unwelcome.ShortRest() && !unwelcome.LongRest() && unwelcome.Hp == 3,
            "an assaulted host refuses a bed without preventing the traveler from leaving");
        check(Journey.Load(unwelcome.SaveGame()).LongRestBlock() == unwelcome.LongRestBlock(),
            "a hostile host's refusal persists across reload");

        Journey Waystation(bool filed, bool settled) => Journey.Load($$"""
            {"Version":9,"X":15.62,"Z":3.94,"Hp":3,"Built":true,
             "Residents":{"Reports":[{"Victim":6,"Reporter":6,"Crime":"assault","ReportAt":8,
             "Filed":{{(filed ? "true" : "false")}},"Settled":{{(settled ? "true" : "false")}}}]} }
            """);
        var reported = Waystation(true, false);
        var pending = Waystation(false, false);
        var paid = Waystation(true, true);
        check(reported.VisitDoor(2) && reported.LongRestBlock().Contains("withholding lodging") &&
            pending.VisitDoor(2) && pending.CanLongRest() && paid.VisitDoor(2) && paid.CanLongRest(),
            "waykeepers only withhold beds after a violence complaint is filed and reopen lodging after restitution");

        var reedhouse = Journey.Load("""
            {"Version":9,"X":9.02,"Z":-6.66,"Hp":3,"Built":true,"Room":{"Id":1,"X":0,"Z":1.75}}
            """);
        check(reedhouse.IsIndoors && reedhouse.UseRoomAction(1), "the Reedhouse can route to its mirrored bench");
        TravelTime(reedhouse, 4);
        check(reedhouse.Player.X > 0 && reedhouse.Hp > 3,
            "the Reedhouse bench is usable on the right side of the room");
        var herbalist = Journey.Load("""
            {"Version":9,"X":9.02,"Z":-6.66,"Hp":6,"Built":true,"Room":{"Id":1,"X":0,"Z":1.75},
             "World":{"Inventory":[{"Id":"cloth","Count":1},{"Id":"herb","Count":1}]}}
            """);
        check(herbalist.UseRoomAction(4), "the Reedhouse table routes to the side aisle");
        herbalist.Craft("dressing");
        var queuedDressing = JsonSerializer.Deserialize(herbalist.ReadWorld(), WorldDisplayContext.Default.WorldView);
        check(queuedDressing.Recipes.Single(recipe => recipe.Id == "dressing") is { Approaching: true, CanMake: false }
            && queuedDressing.Inventory.Count(item => item.Id is "cloth" or "herb" && item.Count == 1) == 2,
            "the table queues the same recipe in the pack and charges materials only on arrival");
        TravelTime(herbalist, 8);
        var dressing = JsonSerializer.Deserialize(herbalist.ReadWorld(), WorldDisplayContext.Default.WorldView).Inventory;
        check(herbalist.NearRoomAction() == 4 && dressing.Any(item => item is { Id: "dressing", Count: 1 }) &&
            dressing.All(item => item.Id != "cloth" && item.Id != "herb") &&
            Journey.Load(herbalist.SaveGame()).UseProvision("dressing"),
            "the Reedhouse table spends the normal materials and the resulting dressing survives reload");
        List<string> craftContacts = [];
        for (string notice = herbalist.ReadNotice(); notice.Length > 0; notice = herbalist.ReadNotice())
            if (notice.StartsWith("craft-contact|")) craftContacts.Add(notice);
        check(craftContacts.SequenceEqual(["craft-contact|herb-crush", "craft-contact|cloth-wrap"]),
            "the herbalist table plays two distinct contact cues during a completed work cycle");
        var waystation = Waystation(false, false);
        check(waystation.VisitDoor(2) && !waystation.Go(0, -.14f) && waystation.Go(0, -1.35f),
            "the waystation table blocks clicks on its footprint and accepts a route around it");
        bool usedAisle = false;
        for (int frame = 0; frame < 480 && waystation.Planned > 0; frame++)
        {
            waystation.Tick(1f / 60, 0, 0, false);
            usedAisle |= Math.Abs(waystation.Player.X) > .86f;
        }
        check(usedAisle && Vector2.Distance(waystation.Player, new(0, -1.35f)) < .08f,
            "the traveler follows a side aisle around the table and reaches the back of the waystation");

        var cottage = Journey.Load("""
            {"Version":9,"X":-12.02,"Z":-4.29,"Room":{"Id":0,"X":2.8,"Z":0}}
            """);
        check(cottage.IsIndoors && cottage.Player.X > 2.65f && !cottage.Go(-2.78f, .44f) &&
            cottage.Go(-2.82f, -.38f), "the cottage uses its visible floor but blocks the barrel footprint");
        TravelTime(cottage, 8);
        check(Vector2.Distance(cottage.Player, new(-2.82f, -.38f)) < .08f &&
            Vector2.Distance(Journey.Load(cottage.SaveGame()).Player, cottage.Player) < .01f,
            "the cottage routes around the barrel and restores the reached position");

        var indoors = Journey.Load("""
            {"Version":9,"X":9.02,"Z":-6.66,"Hp":12,"Built":true,"GuardDown":true,"Bell":true,
             "Town":{"Briefed":true},"Room":{"Id":1,"X":0,"Z":-1.2,"Facing":0}}
            """);
        check(indoors.CurrentRoom == 1 && indoors.VisitDoor(2) && indoors.Planned > 0,
            "following the waystation objective from the Reedhouse queues an exit and onward travel");
        indoors.Tick(.12f, 1, 0, false);
        check(indoors.CurrentRoom == 1 && indoors.Planned == 0,
            "manual movement cancels the queued indoor departure");
        indoors.VisitDoor(2);
        TravelTime(indoors, 24);
        check(indoors.CurrentRoom == 2 && indoors.Objective == "Record the crossing in the ledger",
            "one doorway request exits shelter and reaches the unfiled waystation ledger");

        var reporting = Journey.Load("""
            {"Version":9,"X":15.62,"Z":3.94,"Hp":12,"Built":true,"GuardDown":true,"Bell":true,
             "Town":{"Briefed":true}}
            """);
        check(reporting.Objective == "Enter Rillford waystation" &&
            JsonSerializer.Deserialize(reporting.ReadTown(), TownDisplayContext.Default.TownView).Objective.DoorId == 2,
            "the exterior crossing objective points to the actual waystation door");
        check(reporting.VisitDoor(2) && reporting.ObjectiveSite == 10 &&
            reporting.Objective == "Record the crossing in the ledger" &&
            JsonSerializer.Deserialize(reporting.ReadTown(), TownDisplayContext.Default.TownView).Objective.DoorId == null,
            "the waystation entry gives the ledger objective without prematurely filing the report");
        reporting.Visit(10);
        TravelTime(reporting, 4);
        check(reporting.IsIndoors && reporting.ObjectiveSite == 14 && reporting.NearRoomAction() == 3 &&
            Journey.Load(reporting.SaveGame()).ObjectiveSite == 14,
            "the records table files the same crossing report and hands off to The Dry Bell without leaving the room");

        var lodged = Journey.Load("""
            {"Version":9,"X":-12.02,"Z":-4.29,"Hp":3,"SharedSpellSlots":0,"Residents":{"RandomState":1},
             "World":{"Harvest":[{"Id":3,"Remaining":0,"RecoverIn":35}]}}
            """);
        check(!lodged.CanShortRest() && lodged.VisitDoor(0) && lodged.IsIndoors && lodged.CanShortRest() &&
            lodged.UseRoomAction(1), "the same rest rules recognize an entered cottage and route to its bench");
        TravelTime(lodged, 4);
        var replenished = JsonSerializer.Deserialize(lodged.ReadWorld(), WorldDisplayContext.Default.WorldView).Nodes.Single(node => node.Id == 3);
        check(replenished.Remaining == replenished.Capacity, "the skipped hour restores a depleted stand as the world keeps running during rest");
        lodged = Journey.Load(lodged.SaveGame());
        check(lodged.IsIndoors && lodged.Hp == 8 && lodged.RestHitDice == 0 && lodged.UseRoomAction(2),
            "the bench's short rest and spent die persist inside the cottage");
        TravelTime(lodged, 4);
        check(lodged.Hp == DndEncounter.PlayerMaxHp && lodged.RestHitDice == 1 &&
            lodged.SharedSpellSlots == DndEncounter.MaxSpellSlots && lodged.UseRoomAction(0),
            "the cottage bed provides a long rest before the traveler leaves");
        TravelTime(lodged, 4);
        check(!lodged.IsIndoors && !lodged.CanLongRest(),
            "leaving a rested room returns the traveler outside with the daily limit intact");
    }

    static void TravelTime(Journey world, int seconds)
    {
        for (int i = 0; i < seconds * 10; i++) world.Tick(.1f, 0, 0, false);
    }
}
