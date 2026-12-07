using System;
using System.Linq;
using System.Text.Json;
using Tervain;

internal static class ValeFateChecks
{
    static Journey Injured(int spellSlots = 0)
    {
        var save = new Save(9, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, false, false, false, 4,
            World: new SavedWorld([new("stone", 2), new("herb", 1), new("reeds", 1)], [], []),
            SharedSpellSlots: spellSlots);
        return Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    }

    static ValeFateView Journal(Journey journey) =>
        JsonSerializer.Deserialize(journey.ReadTown(), TownDisplayContext.Default.TownView).Fate;

    static int ItemCount(Journey journey, string id)
    {
        using var world = JsonDocument.Parse(journey.ReadWorld());
        return world.RootElement.GetProperty("inventory").EnumerateArray()
            .Where(stack => stack.GetProperty("id").GetString() == id)
            .Sum(stack => stack.GetProperty("count").GetInt32());
    }

    static bool VisitShrine(Journey journey)
    {
        journey.Visit(Journey.FateShrineSite);
        for (int step = 0; step < 900; step++)
        {
            journey.Tick(1f / 60, 0, 0, false);
            if (journey.Planned == 0 && journey.Work < 0) return journey.CanReachSite(Journey.FateShrineSite);
        }
        return false;
    }

    internal static void Run(Action<bool, string> check)
    {
        var traveler = Injured();
        var fresh = Journal(traveler);
        check(fresh.Gods.Length == 3 && fresh.Concerns.Length == 0 && fresh.ShrineSite == Journey.FateShrineSite,
            "a legacy save finds three named gods and no invented debt");
        check(VisitShrine(traveler), "the Threefold shrine is reachable from the arrival shore");
        traveler.RecordFateDeed("landing-lit");
        check(Journal(traveler).ShrineAction.Contains("Brann") && VisitShrine(traveler) && traveler.Hp == DndEncounter.PlayerMaxHp,
            "communal work earns one physical recovery at Brann’s hearth");
        var usedHearth = JsonSerializer.Deserialize(traveler.SaveGame(), SaveContext.Default.Save) with { Hp = 4 };
        traveler = Journey.Load(JsonSerializer.Serialize(usedHearth, SaveContext.Default.Save));
        traveler.RecordFateDeed("wagon-freed");
        check(VisitShrine(traveler) && traveler.Hp == 4,
            "used grace survives a reload and ordinary repeat goodwill cannot refresh it");

        traveler = Injured();
        traveler.RecordFateDeed("watchword-kept");
        traveler.RecordFateDeed("theft", 5);
        check(Journal(traveler).ShrineDetail.Contains("Torren") && VisitShrine(traveler) && traveler.SharedSpellSlots == 0,
            "an unwitnessed theft still closes Nera’s blessing until the original property returns");
        traveler.RecordFateDeed("return-property", 5);
        traveler.RecordFateDeed("coercion", 6);
        check(VisitShrine(traveler) && ItemCount(traveler, "reeds") == 0 && traveler.SharedSpellSlots == 0,
            "magical coercion has its own explicit rush offering and does not itself award power");
        check(VisitShrine(traveler) && VisitShrine(traveler) && traveler.SharedSpellSlots == 1,
            "the bloodless watchword restores exactly one spell slot after resolving separate debts");

        traveler = Injured();
        traveler.RecordFateDeed("assault", 5);
        check(traveler.FateRestInterrupted && traveler.FateRestHealth() == DndEncounter.PlayerMaxHp - 3 &&
            traveler.RestPreview(true).Contains("Wake at 9 HP") && traveler.RestPreview(true).Contains("Troubled rest"),
            "an assault has a concrete rest cost before a vigil");
        check(VisitShrine(traveler) && ItemCount(traveler, "herb") == 0 && !traveler.FateRestInterrupted,
            "a real herb offering and vigil repair the rest penalty");
        traveler.RecordFateDeed("assault", 5);
        check(VisitShrine(traveler) && traveler.FateRestInterrupted,
            "a repeated assault reopens the vow and a missing offering is never consumed");
        traveler.RecordFateDeed("restitution", 5);
        check(VisitShrine(traveler) && !traveler.FateRestInterrupted,
            "a public settlement counts before the vigil without charging a separate offering");

        traveler = Injured();
        traveler.RecordFateDeed("killing", 5);
        traveler.RecordFateDeed("assault", 6);
        check(VisitShrine(traveler) && ItemCount(traveler, "stone") == 1 && ItemCount(traveler, "herb") == 1 &&
            traveler.FateRestInterrupted && Journal(traveler).Concerns.Any(line => line.Contains("next vigil is for Mara")),
            "a memorial takes one stone, names the next vigil, and leaves the remaining rest penalty in place");
        traveler = Journey.Load(traveler.SaveGame());
        check(Journal(traveler).ShrineAction == "Leave a healing herb" && VisitShrine(traveler) &&
            ItemCount(traveler, "herb") == 0 && !traveler.FateRestInterrupted,
            "after reload a separate herb and vigil resolve the remaining rest penalty");

        traveler = Injured();
        traveler.RecordFateDeed("landing-lit");
        traveler.RecordFateDeed("watchword-kept");
        traveler.RecordFateDeed("assault", 5);
        traveler.RecordFateDeed("killing", 5);
        check(VisitShrine(traveler) && ItemCount(traveler, "stone") == 1 && ItemCount(traveler, "herb") == 1 && !traveler.FateRestInterrupted,
            "a death supersedes the lesser vigil and the memorial consumes exactly one stone");
        traveler = Journey.Load(traveler.SaveGame());
        check(Journal(traveler).Concerns.Any(line => line.Contains("Torren")) && VisitShrine(traveler) && traveler.Hp == 4 && traveler.SharedSpellSlots == 0,
            "mourning settles rest and keeps the victim’s name and forfeited shrine grace across saves");
    }
}
