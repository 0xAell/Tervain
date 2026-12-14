using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal readonly record struct SoloCrewAccess(bool Claimed, bool HasCaravan, int Crowns, bool HasWheelset = false,
    bool HasCabinRafters = false, bool HasRiverFittings = false, int Persuasion = 2, int Insight = 1, int Investigation = 1,
    int DraftAnimals = 0);
internal sealed record SoloCrewNpc(string Id, string Name, string Role, string Occupation, int Trust, bool Hired, bool Available);
internal sealed record SoloCrewChoice(string Id, string Label, string Detail, string Block = "");
internal sealed record SoloCrewDialogue(string Id, string Speaker, string Line, SoloCrewChoice[] Choices);
internal sealed record SoloCrewRoll(string Id, string Npc, string Skill, int Die, int Modifier, int Dc, int Total, bool Success);
internal sealed record SoloCrewNote(string Id, string Title, string Text);
internal sealed record SoloCrewLead(string Title, string Text, string Target);
internal sealed record SoloCrewView(SoloCrewNpc[] Npcs, SoloCrewDialogue Dialogue, SoloCrewRoll LastRoll,
    SoloCrewNote[] Journal, SoloCrewLead Lead, bool HasDriver, bool HasQuartermaster, bool HasScout,
    bool Briefed, bool RescuedSurveyor, bool LedgerRecovered, bool MysterySolved);
internal sealed record SoloCrewSave(int Version, uint RandomState, string[] Flags, SoloCrewRoll[] Rolls, SoloCrewNote[] Journal);

internal sealed class SoloCrew
{
    const int DriverWage = 12, QuartermasterWage = 8, ScoutWage = 9;

    sealed record Person(string Id, string Name, string Role, string Occupation, string Story, string CheckLabel,
        string Skill, int Dc, string HelpLabel, string HelpDetail, SoloAmount[] Supplies, int Wage);

    static readonly Person[] People =
    [
        new("elin", "Elin Marr", "", "Steward of Rillbank",
            "At the last flood I counted everyone onto the ferry. The official tally was three short. I've kept my own books since.",
            null, null, 0, null, null, [], 0),
        new("ida", "Ida Bell", "driver", "Drover and wheelwright",
            "The Saltwind foreman called a cracked wheel good enough. I left his wagon at the gate. I'll drive for someone who listens when I say stop.",
            "Agree on road rules", "persuasion", 13, "Set up a brake test", "Use two timber and one binding cord to set up a trial at the yard.",
            [new(SoloCatalog.Timber, 2), new(SoloCatalog.Cord, 1)], DriverWage),
        new("fenn", "Fenn Pike", "quartermaster", "Wayhouse hearthkeeper",
            "I kept pots going through a winter that stranded two wagons. When the paper says a sack is full, I still put it on the scale.",
            "Ask what makes a route safe", "insight", 12, "Stock the common pantry", "Give two trail rations for travelers still on the road.",
            [new(SoloCatalog.Rations, 2)], QuartermasterWage),
        new("sable", "Sable Reed", "scout", "Ford watcher",
            "I used to set nets after the watch went home. Now I get paid for knowing which stretches will take a boot and which will take the person in it.",
            "Read Sable's route marks", "investigation", 13, "Show the Bellbarrow rubbing", "Bring the old waymark's rubbing from Bellbarrow.",
            [], ScoutWage),
        new("wren", "Wren Ash", "", "River surveyor",
            "I thought the bank would hold. Overnight the mud let go, and somebody cut the foot rope. The ledger is still in the dry chest.",
            null, null, 0, null, null, [], 0),
    ];
    static readonly Dictionary<string, Person> ById = People.ToDictionary(person => person.Id, StringComparer.Ordinal);

    static readonly SoloCrewNote[] Places =
    [
        new("bellbarrow", "The Bellbarrow waymark", "The old post points toward a ferry berth marked in Elin's private tally. A newer stroke sends travelers downriver."),
        new("bellbarrow-rubbing", "A rubbing of the old bearing", "A paper impression records the earlier bearing and the forked bell stamp. It can identify the surveyors' chest."),
        new("greywake-slip", "Greywake Slip", "A stone slip with low banks links the road to the river. Freight crews can refit here without lowering timbers straight into the current."),
        new("reedbridge-landing", "Reedbridge Landing", "A satchel hangs above a broken path. Sable saw surveyor Wren head along the bank before the water rose."),
        new("stranded-surveyor", "Wren's cut rope", "Wren remains at the bank. She needs someone to help her back onto firm ground."),
        new("memory-ledger", "The memory ledger", "The forked bell on the chest matches the old post. Inside are the crew names and both sets of soundings, with Saltwind's changes entered later."),
        new("saltwind-watch", "Saltwind Watch", "The watch log records a changed ferry bearing on the same date as the corrected ledger. The new route passes the freight company's toll landing."),
    ];
    static readonly Dictionary<string, SoloCrewNote> Landmarks = Places.ToDictionary(place => place.Id, StringComparer.Ordinal);

    readonly HashSet<string> flags = new(StringComparer.Ordinal);
    readonly List<SoloCrewRoll> rolls = [];
    readonly List<SoloCrewNote> journal = [];
    uint random;
    string active;
    string line;

    internal SoloCrew(int seed)
    {
        random = (uint)seed ^ 0x7d35a2b1u;
        if (random == 0) random = 0x9e3779b9u;
    }

    internal bool HasDriver => Has("hire:ida");
    internal bool HasQuartermaster => Has("hire:fenn");
    internal bool HasScout => Has("hire:sable");
    internal bool Briefed => Has("briefed");
    internal bool RescuedSurveyor => Has("rescued");
    internal bool LedgerRecovered => Has("memory-ledger");
    internal bool MysterySolved => Has("reported");
    internal SoloCrewRoll LastRoll => rolls.LastOrDefault();

    bool Has(string id) => flags.Contains(id);
    bool Available(Person person) => person.Id switch
    {
        "sable" => Has("reedbridge-landing"),
        "wren" => Has("stranded-surveyor"),
        _ => true,
    };

    internal SoloCrewView View(SoloCrewAccess access)
    {
        var folks = People.Select(person => new SoloCrewNpc(person.Id, person.Name, person.Role, person.Occupation,
            Trust(person), Has("hire:" + person.Id), Available(person))).ToArray();
        SoloCrewDialogue dialogue = active != null && ById.TryGetValue(active, out var person)
            ? new(person.Id, person.Name, line ?? Greeting(person, access), Choices(person, access).ToArray())
            : null;
        return new(folks, dialogue, LastRoll, journal.ToArray(), Lead(access),
            HasDriver, HasQuartermaster, HasScout, Briefed, RescuedSurveyor, LedgerRecovered, MysterySolved);
    }

    internal string Talk(string id, SoloCrewAccess access)
    {
        if (id == null || !ById.TryGetValue(id, out var person) || !Available(person)) return "There is no one here to speak with.";
        active = id;
        line = Greeting(person, access);
        return "";
    }

    internal void Close() { active = null; line = null; }

    internal string Discover(string id)
    {
        if (id == null || !Landmarks.TryGetValue(id, out var place)) return "There is nothing to investigate here.";
        if (Has(id)) return "";
        if (id == "bellbarrow-rubbing" && !Has("bellbarrow")) return "Read the waymark before taking an impression.";
        if (id == "memory-ledger" && !Has("bellbarrow-rubbing") && !RescuedSurveyor)
            return "A forked bell marks the chest. Check the old waymark or find the surveyor who used it.";
        Note(place);
        return "";
    }

    internal string Choose(string npcId, string choiceId, SoloCrewAccess access, ItemPockets pack, Func<int, bool> payCrowns)
    {
        if (active == null || npcId != active || !ById.TryGetValue(active, out var person) || !Available(person))
            return "Speak with this person before answering.";
        var choice = Choices(person, access).FirstOrDefault(candidate => candidate.Id == choiceId);
        if (choice == null) return "The conversation has moved on.";
        if (choice.Block.Length != 0) return choice.Block;

        switch (choiceId)
        {
            case "history":
                flags.Add("heard:" + person.Id);
                line = person.Story;
                break;
            case "brief":
                Note(new("briefed", "Taking the caravan road",
                    "Elin wants a properly fitted wagon and a driver who will bring people home. Earn a claim, build the running gear at the common bench and speak to Ida."));
                line = "Get a mallet, then put up a claim stake. Start your wagon with planks, a wheelset and cabin rafters. Ida knows the yard. Speak to her before you take a team onto the road.";
                break;
            case "follow-ledger":
                Note(new("brief-ledger", "A discrepancy in Elin's tally",
                    "Elin's brother copied the Bellbarrow bearing before the flood. The names in her tally can be tested against the surveyors' own ledger."));
                line = "My brother Jory walked the old route before the flood, right up to Bellbarrow. His notes say a ferry was sent to the wrong bank. Take a rubbing if the old bell is still there.";
                break;
            case "check":
                line = CheckRelationship(person, access);
                break;
            case "assist":
                if (person.Supplies.Length != 0 && !Take(pack, person.Supplies)) return "Bring the supplies first.";
                flags.Add("helped:" + person.Id);
                line = person.Id switch
                {
                    "ida" => "The brake held under load. That's the sort of thing I like to see before we take a hill.",
                    "fenn" => "Two portions, packed properly. The next people through will have something hot when they stop here.",
                    _ => "That forked bell is the old survey stamp. All right. You've walked out there and seen it for yourself.",
                };
                break;
            case "hire":
                if (payCrowns?.Invoke(person.Wage) != true) return $"Bring {person.Wage} crowns for the first leg.";
                Note(new("hire:" + person.Id, person.Name + " signed on", "The caravan has a " + person.Role + " for the road."));
                line = person.Id switch
                {
                    "ida" when access.DraftAnimals < 2 => "I'll take the front bench. Find us a pair of sound animals and give me the route when you're ready.",
                    "ida" => "I'll check the harness and take the front bench. Tell me our first stop.",
                    "fenn" => "I'll keep the pantry dry and the freight tally honest. Tell Ida I'll be at the yard.",
                    _ => "I'll walk ahead at landings and keep an eye on the towpath. Show me where we're headed.",
                };
                break;
            case "steady-wren":
                var roll = Roll("rescue-wren", person.Id, "persuasion", access.Persuasion, 13);
                if (roll.Success) Rescue("That worked. One foot between the stone and the root, then I was up. Thank you.");
                else line = "I heard you. I still can't see where to put my foot. Tie me a handline and I'll use both hands.";
                break;
            case "lash-wren":
                if (!Take(pack, [new(SoloCatalog.Cord, 2)])) return "Bring two binding cord for the handline.";
                Rescue("The handline held. The chest with the memory ledger is above the old flood mark. Look for a forked bell.");
                break;
            case "road-ida":
                Note(new("road-ida", "Ida's rule of the road", "Ida puts the living ahead of the schedule. The tally will carry the names of the people aboard on each leg."));
                line = "You let me pick when we stop. That's rare. When we get to Reedbridge, write down who's aboard before we sail again. I want us to have a better record than Saltwind's.";
                break;
            case "road-fenn":
                Note(new("road-fenn", "Fenn's spare meal", "Fenn wants a bowl left free at every landing. A stranger may be the first person who can tell the crew what happened upriver."));
                line = "Put one bowl out when we tie up. I used to think an extra meal was a day's supplies gone. Now I count how many times an extra voice told me the bridge was out.";
                break;
            case "road-sable":
                Note(new("road-sable", "Sable's warning marks", "Sable reads the banks for fresh cuts and old flood lines. Saltwind's two marks were cut with different tools."));
                line = "The old cut at Saltwind is broad. It was made with a survey chisel. The second cut is narrow like a cargo hook. Look at the log and ask whose freight moved that week.";
                break;
            case "return-ledger":
                Note(new("reported", "The Bell Ledger",
                    "The rubbing and Wren's soundings exposed a route changed to serve the Saltwind toll landing. Elin keeps the original names and sends a correction to the ferries."));
                line = "These are the missing names. Saltwind's own log has the changed bearing. I'll send the original route back with the next ferry, and enter Jory and the others where they belong.";
                break;
        }
        return "";
    }

    string Greeting(Person person, SoloCrewAccess access)
    {
        if (person.Id == "elin" && !Briefed) return "Mud on your boots already. Are you here to settle, or do you mean to take a wagon out?";
        if (person.Id == "elin" && MysterySolved) return "They'll read the lost names at the next ferry bell. I've put your account with the original soundings.";
        if (person.Id == "elin" && LedgerRecovered) return "You've found the old book. Was the bearing at Saltwind the same as the one written here?";
        if (person.Id == "elin") return access.Claimed ? "The common bench is yours to use. How's the wagon coming?" : "The claim starts with a mallet and a clear, dry spot.";
        if (person.Id == "wren" && RescuedSurveyor) return "The chest has a forked bell burned into the lid. Look above the old flood line.";
        if (person.Id == "wren") return "I'm on the loose bank under the root. Don't step out on it. Can you get a line to me?";
        if (Has("hire:" + person.Id)) return "I'm on your roster. Let me know when the wagon is ready to move.";
        return person.Id switch
        {
            "ida" => "The yard's empty now. I still come out to check the wheel ruts after rain.",
            "fenn" => "If you're traveling, have you worked out what you'll eat when the next hearth is a day away?",
            _ => "Don't follow the new chalk marks past the cut. Wren went that way before the bank gave.",
        };
    }

    IEnumerable<SoloCrewChoice> Choices(Person person, SoloCrewAccess access)
    {
        if (person.Id == "elin")
        {
            if (!Briefed) yield return new("brief", "Ask about the caravan", "Learn what to make and whom to recruit.");
            if (Briefed && !Has("brief-ledger")) yield return new("follow-ledger", "Ask about the lost ferry", "Ask why Elin keeps a private tally.");
            if (LedgerRecovered && Has("saltwind-watch") && !MysterySolved)
                yield return new("return-ledger", "Return the memory ledger", "Show Elin the ledger and the changed bearing from Saltwind.");
            if (!Has("heard:elin")) yield return new("history", "Ask about Rillbank", "Hear what Elin remembers of the last flood.");
            yield break;
        }
        if (person.Id == "wren")
        {
            if (!RescuedSurveyor)
            {
                if (rolls.All(roll => roll.Id != "rescue-wren"))
                    yield return new("steady-wren", "Talk Wren across", "Persuasion DC 13. Talk her through the footholds.");
                yield return new("lash-wren", "Tie a handline", "Use two binding cord to bring Wren back safely.");
            }
            yield break;
        }
        if (Has("hire:" + person.Id))
        {
            if (access.HasCaravan && !Has("road-" + person.Id))
                yield return person.Id switch
                {
                    "ida" => new("road-ida", "Ask about taking the river", "Hear what Ida wants from the crew at each crossing."),
                    "fenn" => new("road-fenn", "Ask about feeding travelers", "Hear why Fenn leaves a place at the table."),
                    _ => new("road-sable", "Ask about the two marks", "Find out what Sable noticed at Saltwind."),
                };
            yield break;
        }
        if (!Has("heard:" + person.Id))
        {
            yield return new("history", "Ask about the work", "Learn what matters to " + person.Name.Split(' ')[0] + ".");
            yield break;
        }
        if (Trust(person) < 2)
        {
            if (rolls.All(roll => roll.Id != "trust:" + person.Id))
                yield return new("check", person.CheckLabel, SkillLabel(person.Skill) + " DC " + person.Dc + ".");
            if (!Has("helped:" + person.Id))
                yield return new("assist", person.HelpLabel, person.HelpDetail,
                    person.Id == "sable" && !Has("bellbarrow-rubbing") ? "Take a rubbing at Bellbarrow first." : "");
            yield break;
        }
        string blocked = person.Id == "ida" && !access.HasWheelset && !access.HasCaravan
            ? "Craft the wheelset before offering Ida the driver's bench."
            : access.Crowns < person.Wage ? $"Bring {person.Wage} crowns for the first leg." : "";
        yield return new("hire", "Offer the " + person.Role + " berth", $"Pay {person.Wage} crowns for the first leg.", blocked);
    }

    int Trust(Person person) =>
        (Has("heard:" + person.Id) ? 1 : 0) + (Has("helped:" + person.Id) ? 1 : 0)
        + (rolls.Any(roll => roll.Id == "trust:" + person.Id && roll.Success) ? 1 : 0);

    string CheckRelationship(Person person, SoloCrewAccess access)
    {
        int modifier = person.Skill == "persuasion" ? access.Persuasion :
            person.Skill == "insight" ? access.Insight : access.Investigation;
        var roll = Roll("trust:" + person.Id, person.Id, person.Skill, modifier, person.Dc);
        return person.Id switch
        {
            "ida" => roll.Success
                ? "You set the destination. I stop us when I have to. That's fair. Show me the wheelset and we'll talk wages."
                : "Staying careful sounds good from a bench. Set up a brake test with me and I'll see what happens under weight.",
            "fenn" => roll.Success
                ? "Yes. Warm food and spare days, before a pretty list of stops. I can work with that."
                : "There's more to it than counting sacks. Fill two portions for the common pantry and we'll see how you pack them.",
            _ => roll.Success
                ? "That's right. Two cuts mean the bank holds. The crossed notch means leave the cart behind. You've got the eye for it."
                : "That last stroke warns of a washed bank. Bring me the old mark from Bellbarrow and I'll show you the difference.",
        };
    }

    static string SkillLabel(string skill) => char.ToUpperInvariant(skill[0]) + skill[1..];

    SoloCrewRoll Roll(string id, string npc, string skill, int modifier, int dc)
    {
        // A nonzero xorshift state visits 1..uint.MaxValue. Reject its uneven tail before mapping to a d20.
        do
        {
            random ^= random << 13;
            random ^= random >> 17;
            random ^= random << 5;
        }
        while (random > uint.MaxValue - (uint.MaxValue % 20));
        int die = (int)((random - 1) % 20) + 1;
        int bonus = Math.Clamp(modifier, -20, 20);
        int total = die + bonus;
        var result = new SoloCrewRoll(id, npc, skill, die, bonus, dc, total, total >= dc);
        rolls.Add(result);
        return result;
    }

    static bool Take(ItemPockets pack, SoloAmount[] supplies)
    {
        if (pack == null || supplies.Any(item => pack.Count(item.Item) < item.Count)) return false;
        foreach (var item in supplies) pack.Remove(item.Item, item.Count);
        return true;
    }

    void Rescue(string response)
    {
        Note(new("rescued", "Wren back on firm ground", "Wren made it off the cut bank and told the crew where the dry chest holds the memory ledger."));
        line = response;
    }

    void Note(SoloCrewNote note)
    {
        if (flags.Add(note.Id)) journal.Add(note);
    }

    SoloCrewLead Lead(SoloCrewAccess access)
    {
        if (!Briefed) return new("Find the steward", "Elin can explain the commons and how to fit out a wagon.", "elin");
        if (!access.Claimed) return new("Earn a place in Rillbank", "Make a mallet, stake dry ground, and deliver the claim supplies.", "claim");
        if (!access.HasWheelset && !access.HasCaravan) return new("Fit the running gear", "The common workbench can turn planks into a wheelset.", "settlement-bench");
        if (!HasDriver) return new("Find a driver", "Speak with Ida at the yard and learn what she'd need to sign on.", "ida");
        if (!access.HasCaravan) return new("Finish the traveling home", "Bring the wheelset, cabin rafters, and the other listed parts to the caravan yard.", "caravan-yard");
        if (!Has("bellbarrow-rubbing")) return new("Read the old road", "Follow Elin's route to Bellbarrow. Read the waymark, then take a rubbing.", "bellbarrow");
        if (!Has("greywake-slip")) return new("Reach Greywake Slip", "The wagon can be refitted at the low stone landing.", "greywake-slip");
        if (!Has("reedbridge-landing")) return new("Make for Reedbridge", "Follow the river to the old landing and listen for news of Wren.", "reedbridge-landing");
        if (!Has("stranded-surveyor")) return new("Find Wren Ash", "Follow the cut bank above Reedbridge to the stranded surveyor.", "stranded-surveyor");
        if (!RescuedSurveyor) return new("Bring Wren to safety", "Speak with Wren at the bank. Take two binding cord if you plan to tie a handline.", "wren");
        if (!LedgerRecovered) return new("Recover the memory ledger", "Look above the flood mark for Wren's chest with the forked bell.", "memory-ledger");
        if (!Has("saltwind-watch")) return new("Check the Saltwind bearing", "Compare Wren's ledger with the watch's original ferry record.", "saltwind-watch");
        if (!MysterySolved) return new("Return to Elin", "Bring Elin the ledger and the bearing recorded at Saltwind.", "elin");
        return null;
    }

    internal SoloCrewSave Save() =>
        new(1, random, flags.OrderBy(flag => flag, StringComparer.Ordinal).ToArray(), rolls.ToArray(), journal.ToArray());

    internal static SoloCrew Load(SoloCrewSave saved, int seed)
    {
        var crew = new SoloCrew(seed);
        if (saved is not { Version: 1 }) return crew;
        if (saved.RandomState != 0) crew.random = saved.RandomState;
        foreach (string flag in (saved.Flags ?? []).Take(50))
            if (!string.IsNullOrEmpty(flag) && flag.Length <= 48) crew.flags.Add(flag);

        foreach (var roll in (saved.Rolls ?? []).Take(10))
            if (roll != null && roll.Id != null && roll.Npc != null && ById.ContainsKey(roll.Npc) &&
                roll.Die is >= 1 and <= 20 && roll.Modifier is >= -20 and <= 20 && roll.Dc is >= 1 and <= 30 &&
                roll.Total == roll.Die + roll.Modifier && roll.Success == (roll.Total >= roll.Dc) &&
                crew.rolls.All(old => old.Id != roll.Id)) crew.rolls.Add(roll);

        foreach (var note in (saved.Journal ?? []).Take(32))
            if (note?.Id != null && crew.Has(note.Id) && !string.IsNullOrWhiteSpace(note.Title) && !string.IsNullOrWhiteSpace(note.Text)
                && crew.journal.All(old => old.Id != note.Id)) crew.journal.Add(note);
        return crew;
    }
}
