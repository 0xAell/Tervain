using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal sealed record WildernessPersonView(string Id, string Name, string Role, int Q, int R,
    float X, float Z, float Height, bool Present, bool Hired, int Trust, bool Known, string Bio,
    string Activity, float InteriorX, float InteriorZ, string Bond, string BondDetail);
internal sealed record WildernessWonderView(string Id, string Name, int Q, int R, bool Known,
    bool Discovered, string Detail);
internal sealed record WildernessCrewChoice(string Id, string Label, string Detail = null, string Skill = null,
    int? Modifier = null, int? Dc = null, bool Advantage = false);
internal sealed record WildernessCrewDialogue(string Id, string Name, string Role, string Line,
    SavedResidentRoll Roll, WildernessCrewChoice[] Choices);
internal sealed record WildernessCrewView(WildernessPersonView[] People, WildernessWonderView[] Wonders,
    WildernessCrewDialogue Dialogue, string ActivePilot, bool ChartedPassage);
internal sealed record WildernessCrewMemberSave(string Id, bool Heard, bool Promised, bool Proof, bool Hired,
    bool Debriefed, SavedResidentRoll Insight, SavedResidentRoll Persuasion, int Bond = 0);
internal sealed record WildernessCrewSave(WildernessCrewMemberSave[] People, string[] Discovered,
    string[] Rumors, ulong RandomX, ulong RandomY, bool Charted = false, string[] SharedMemories = null);

internal sealed partial class WildernessJourney
{
    const int CrewInsightModifier = 2, CrewPersuasionModifier = 2;

    sealed record Companion(string Id, string Name, string Role, HexCoordinates Home, Vector2 Cabin,
        string Bio, string Greeting, string Story, string Motive, string Misread, int InsightDc, int PersuasionDc,
        string Appeal, string Agreement, string Refusal, string Wonder, int RetainerItem, string RetainerLabel,
        string RetainerReply, string ProofLabel, string ProofReply, string Enlist, string Debrief,
        string Activity, bool Pilot);

    sealed record Wonder(string Id, string Name, HexCoordinates Anchor, string Rumor, string Discovery);

    static readonly Companion[] Companions =
    [
        new("leda", "Leda Marr", "River pilot", new(-5, 4), new(-.50f, -2.72f),
            "Leda piloted grain convoys until the flood washed out the lower landing. She now tends the rescue line and keeps a ledger of names that never came home.",
            "“A wagon goes where the team points. A boat goes where the water points. Tell me which one you’re looking to build.”",
            "“We were carrying seed when the shore lights went out. Two boats trusted the charts and ran aground. I found the stone steps by counting what I could feel under the rudder. The yard’s never paid for a second set of lights.”",
            "Leda touches the ledger when she names the boats. She wants a captain who will stop when someone calls for help, even with a full cargo.",
            "Leda closes the ledger. “You can ask me where the river goes. The rest takes time.”",
            13, 14,
            "“You call the halt when the water turns. I’ll answer the shore lamps.”",
            "“Put that in the ship’s terms. Every whistle gets answered, and if I call the halt no cargo buys another stroke.”",
            "“Folk always promise a halt before the boat leaves. Show me you bothered to read the old ferry marks, or help replace the rescue line.”",
            "nine-steps", 2, "Leave 2 reeds for the rescue line",
            "Leda coils the reeds by the rope rack. “This will keep the line whole through another season. I can work with someone who remembers the shore.”",
            "Show the ferry’s second tally",
            "“There were eight lights, then nine. My brother set the last one. You know where he stood now, which means someone else can find it too.”",
            "“I’ll take first watch and hold the reins when we’re ashore. Chart a destination from the helm and I’ll take us there.”",
            "“The third hand on those tally boards isn’t my brother’s. There was someone else helping the boats after the official count stopped.”",
            "Checking the rescue line", true),
        new("ori", "Ori Flint", "Teamster", new(25, 10), new(1.13f, .16f),
            "Ori hauled slate with his mother’s yak team. Since the fires beyond the alder ridge, he trades what he knows about the road for warm meals and safe ground to sleep on.",
            "“Hold there. Come around the hut where I can see your hands. Did you come through the ford, or are you lost?”",
            "“My mother left red nails wherever a loaded team could pass. Someone moved our marks last winter. You can still see which ones she set, if you know to look underneath.”",
            "He checks your boots and watches the team trail. Ori will trust someone who cares what the animals can bear.",
            "He squints at you from under a hand. “You want to know me, walk a day with the people who carry the load.”",
            12, 13,
            "“I need a teamster who’ll set the pace for the animals.”",
            "“Then we break at the crest, we walk the shale, and neither yak gets sold just because a buyer offers silver.”",
            "“That’s easy to say from the dry side of the trail. Find the red nail or help set this marker upright. Then we can talk terms.”",
            "red-nail", 0, "Leave 2 timber for the fallen trail marker",
            "Ori braces the post while you set the two pieces in the ground. “That saves the next driver a loose wheel. I owe you a stretch of road.”",
            "Tell him how the red nail was set",
            "“Barb facing downhill. That’s hers. Someone left a copy that points into the wash, but now we can tell which is which.”",
            "“I’ll see to the lashings and the team. Give me somewhere I can sleep without minding my pockets.”",
            "“The copied marks used the old salt merchants’ tally, same as on that account board. Whoever sent the wagons into the wash knew exactly whose load they were moving.”",
            "Checking the road above the ford", false),
        new("sana", "Sana Quill", "Surveyor and galley hand", new(43, -31), new(-1.18f, 2.15f),
            "Sana once drew legal charts for the levy office. She left when the office began charging for routes it had erased, and now trades river news over a cookpot.",
            "“There’s room by the cookpot if you don’t mind bitter tea. Do you need a road that exists, or the one marked on the grant?”",
            "“I measured half the safe channels around the mere. My master scraped three out of the record and sent tax men the only clean copies. The people who needed the charts most never saw them.”",
            "Sana will only risk her neck for a crew that shares discoveries. A safe passage kept secret is exactly what she left the levy office to escape.",
            "“I’m not waiting on someone rich to buy a map. Have the tea, and then ask me what I actually want.”",
            14, 15,
            "“Come chart the shoreline with us. We’ll leave a copy at every landing.”",
            "“I keep a copy for the crew, and we leave another at the tower. If you find a safer crossing tomorrow, promise me you’ll put that one up too.”",
            "“I’ve heard promises about free charts before. Find the marker at the wake tower and bring me its inscription, or leave stone for a post the tide won’t take.”",
            "wake-tower", 1, "Leave 2 stone to secure the public chart post",
            "Sana pushes a flat stone under the post and tugs it twice. “That will do. Keep that same rule aboard and I’ll sign.”",
            "Share the wake tower inscription",
            "“The basins were never all toll roads. The older lettering is a rescue agreement. The office took down the markers because anyone could use them.”",
            "“I’ll keep the galley going and work the helm when it needs another hand. I’d like to draw a road without erasing anyone from it.”",
            "“Our tower and Leda’s steps are on the same register. If Ori’s family still has a copy of their marks, we can finish the chart.”",
            "Sketching channels from shore", true),
    ];

    static readonly Wonder[] CrewWonders =
    [
        new("nine-steps", "The Nine Ferry Steps", new(9, 5),
            "Look for nine cut steps on the old track heading east from town. Leda remembers counting them in the dark.",
            "Eight slots in the stone held lamps. A ninth was cut by hand beside the lowest step. Under it, a list of rescue crews counts the people aboard each boat, never what they carried."),
        new("red-nail", "The Red Nail Cairn", new(33, 11),
            "Follow the high road east of the ford. Ori’s family used downhill-facing nails to mark a safe wagon route.",
            "The older nail has a barb bent toward the road, as Ori described. A newer one points down the wash. The tally on its head belongs to the same merchants who charged for passage at the ford."),
        new("wake-tower", "The Wake Tower", new(58, -39),
            "Sana’s public chart was copied from a tower on the western shore of the blue mere.",
            "Someone chiseled toll prices into the tower after it was built. Salt in the grooves preserves older words beneath them. Those words name the same rescue line as the ferry steps and the road marked by the red nails."),
    ];

    readonly Dictionary<string, WildernessCrewMemberSave> crewMembers = new(StringComparer.Ordinal);
    readonly HashSet<string> crewDiscoveries = new(StringComparer.Ordinal);
    readonly HashSet<string> crewRumors = new(StringComparer.Ordinal);
    readonly HashSet<string> sharedCrewMemories = new(StringComparer.Ordinal);
    HexCoordinates[] crewHomes, wonderHomes;
    CommonRNG crewDice;
    bool chartedPassage;
    string crewSpeaker, crewLine;
    SavedResidentRoll crewRoll;
    WildernessCrewView crewView;
    (HexCoordinates Hex, bool Wonder)? crewApproach;

    internal bool HasPilot => TownEnabled && ActivePilot != null;
    internal bool HasTeamster => TownEnabled && CrewHired("ori");
    internal string PilotName => ActivePilot?.Name;

    internal static bool IsCrewCommand(string kind) => kind is
        "talk-crew" or "survey" or "crew-listen" or "crew-proof" or "crew-retainer" or "crew-insight" or
        "crew-persuade" or "crew-hire" or "crew-debrief" or "crew-chart" or "crew-bond" or "crew-share-meal" or "crew-coast-talk" or "crew-lantern-talk" or "crew-end";

    Companion ActivePilot
    {
        get
        {
            foreach (var person in Companions)
                if (person.Pilot && CrewHired(person.Id)) return person;
            return null;
        }
    }

    bool CrewHired(string id) => crewMembers.TryGetValue(id, out var member) && member.Hired;

    WildernessCrewMemberSave Member(string id) => crewMembers.GetValueOrDefault(id) ??
        new(id, false, false, false, false, false, null, null);

    void LocateCrew()
    {
        if (crewHomes != null) return;
        var occupied = new HashSet<HexCoordinates>();
        crewHomes = Companions.Select(person => FindLandmark(person.Home, occupied)).ToArray();
        wonderHomes = CrewWonders.Select(wonder => FindLandmark(wonder.Anchor, occupied)).ToArray();
    }

    HexCoordinates FindLandmark(HexCoordinates anchor, HashSet<HexCoordinates> occupied)
    {
        for (int radius = 0; radius <= 11; radius++)
        {
            for (int r = -radius; r <= radius; r++)
            for (int q = -radius; q <= radius; q++)
            {
                var hex = new HexCoordinates(anchor.X + q, anchor.Z + r);
                if (hex.DistanceTo(anchor) != radius || occupied.Contains(hex)) continue;
                var tile = terrain.Get(hex);
                if (!tile.Buildable || TownSolid(hex) || TownResource(hex, tile.Resource) != 0) continue;
                if (!hex.ImmediateNeighbors().Any(n => !TownSolid(n) &&
                    terrain.Get(n) is { Walkable: true, Resource: not (1 or 2) })) continue;
                occupied.Add(hex);
                return hex;
            }
        }
        return anchor;
    }

    bool CrewCanSpeak(Companion person, HexCoordinates hex)
    {
        if (IsAboard)
            return CrewHired(person.Id) && Vector2.DistanceSquared(cabinPosition, CabinSeat(person)) <= 1.6f;
        return StandingAt(hex) && (!CrewHired(person.Id) || crewSpeaker == person.Id);
    }

    Vector2 CabinSeat(Companion person) => person == ActivePilot ? Companions[0].Cabin : person.Cabin;

    internal bool IsCrewHex(HexCoordinates hex)
    {
        if (!TownEnabled) return false;
        LocateCrew();
        for (int i = 0; i < crewHomes.Length; i++)
            if (crewHomes[i] == hex && !CrewHired(Companions[i].Id)) return true;
        return wonderHomes.Contains(hex);
    }

    static int CrewTrust(WildernessCrewMemberSave member) =>
        (member.Heard ? 1 : 0) + (member.Proof ? 2 : 0) + (member.Promised ? 1 : 0) +
        (member.Persuasion?.Success == true ? 1 : 0) + (member.Debriefed ? 1 : 0) + member.Bond;

    internal WildernessCrewView Crew()
    {
        if (!TownEnabled) return null;
        if (crewView != null) return crewView;
        LocateCrew();
        var pilot = ActivePilot;
        var people = new WildernessPersonView[Companions.Length];
        for (int i = 0; i < Companions.Length; i++)
        {
            var person = Companions[i];
            var record = Member(person.Id);
            var hex = crewHomes[i];
            var at = hex.Center();
            var activity = record.Hired ? person == pilot ? "On helm watch" : "Aboard the caravan" : person.Activity;
            var seat = CabinSeat(person);
            people[i] = new(person.Id, person.Name, person.Role, hex.X, hex.Z, at.X, at.Y, terrain.Get(hex).Height,
                !record.Hired || !IsAboard && crewSpeaker == person.Id, record.Hired, CrewTrust(record), record.Heard, record.Heard ? person.Bio : null,
                activity, seat.X, seat.Y, BondTitle(record), BondDetail(record));
        }

        var wonders = new WildernessWonderView[CrewWonders.Length];
        for (int i = 0; i < CrewWonders.Length; i++)
        {
            var wonder = CrewWonders[i];
            var hex = wonderHomes[i];
            bool seen = crewDiscoveries.Contains(wonder.Id);
            bool known = seen || crewRumors.Contains(wonder.Id);
            wonders[i] = new(wonder.Id, wonder.Name, hex.X, hex.Z, known, seen,
                seen ? wonder.Discovery : known ? wonder.Rumor : null);
        }

        WildernessCrewDialogue dialogue = null;
        if (crewSpeaker != null && Array.Find(Companions, person => person.Id == crewSpeaker) is { } speaker)
            dialogue = new(speaker.Id, speaker.Name, speaker.Role, crewLine, crewRoll,
                CrewChoices(speaker, Member(speaker.Id)).ToArray());
        crewView = new(people, wonders, dialogue, pilot?.Id, chartedPassage);
        return crewView;
    }

    bool CanContract(WildernessCrewMemberSave member) => member.Heard &&
        (member.Promised || member.Proof || member.Persuasion?.Success == true);

    IEnumerable<WildernessCrewChoice> CrewChoices(Companion person, WildernessCrewMemberSave member)
    {
        if (member.Hired)
        {
            if (IsAboard && BondChoice(member) is { } choice) yield return choice;
            if (IsAboard && BeaconLit && member.Bond > 0 && !sharedCrewMemories.Contains("coast:" + person.Id))
                yield return new("crew-coast-talk", CoastConversation(person.Id).Prompt);
            else if (IsAboard && HasOffshoreSoundings && member.Bond > 0 && !sharedCrewMemories.Contains("lantern:" + person.Id))
                yield return new("crew-lantern-talk", LanternConversation(person.Id).Prompt);
            if (!member.Debriefed && crewDiscoveries.Contains(person.Wonder))
                yield return new("crew-debrief", "Ask what the marker tells us", "Discuss what you found together.");
            if (!chartedPassage && person.Pilot && crewDiscoveries.Count == CrewWonders.Length)
                yield return new("crew-chart", "Put the old rescue route on a public chart",
                    "Combine the clues from the steps, the cairn and the tower.");
            yield return new("crew-end", "Back to work");
            yield break;
        }

        if (!member.Heard) yield return new("crew-listen", "Ask what brought you here");
        if (member.Heard && !CanContract(member))
        {
            if (member.Insight == null) yield return new("crew-insight", "Read what they’re holding back",
                null, "Insight", CrewInsightModifier, person.InsightDc);
            if (member.Persuasion == null)
                yield return new("crew-persuade", person.Appeal, "Offer terms that address their concern.",
                    "Persuasion", CrewPersuasionModifier, person.PersuasionDc, member.Insight?.Success == true);
            if (crewDiscoveries.Contains(person.Wonder))
                yield return new("crew-proof", person.ProofLabel, "Show what you found.");
            yield return new("crew-retainer", person.RetainerLabel, "Help with the work before asking for a commitment.");
        }
        if (CanContract(member)) yield return new("crew-hire", "Offer a place in the crew",
            person.Pilot ? "They can take the helm or drive your team." : "They take responsibility for the animals and lashings.");
        yield return new("crew-end", "Leave");
    }

    internal string CrewCommand(string kind, int q, int r)
    {
        if (!IsCrewCommand(kind)) return null;
        if (!TownEnabled) return "Crew are only available in The Long Road.";
        LocateCrew();
        if (kind == "crew-end")
        {
            CloseCrewDialogue();
            return "";
        }
        if (kind is "talk-crew" or "survey") return VisitCrewLocation(kind, new(q, r));
        if (crewSpeaker == null) return "Speak with someone first.";
        int index = Array.FindIndex(Companions, person => person.Id == crewSpeaker);
        if (index < 0 || !CrewCanSpeak(Companions[index], crewHomes[index]))
        {
            CloseCrewDialogue();
            return "You’re out of speaking range.";
        }
        return ResolveCrewChoice(Companions[index], kind);
    }

    string VisitCrewLocation(string kind, HexCoordinates target)
    {
        bool wonder = kind == "survey";
        if (wonder && IsAboard) return "Go ashore to read the marker.";
        var sites = wonder ? wonderHomes : crewHomes;
        int index = Array.IndexOf(sites, target);
        if (index < 0) return wonder ? "That’s not a trail marker." : "Nobody is there to speak with.";
        if (!wonder && Member(Companions[index].Id).Hired != IsAboard)
            return IsAboard ? "They aren’t aboard." : "They’re aboard the caravan.";
        if (!IsAboard && target.DistanceTo(PlayerHex) > MaxRoute) return "Travel nearer first.";
        bool near = wonder ? StandingAt(target) : CrewCanSpeak(Companions[index], target);
        if (near)
        {
            if (!IsAboard) CancelTravelAndWork();
            return OpenCrewLocation(wonder, index);
        }

        if (IsAboard)
        {
            var seat = CabinSeat(Companions[index]);
            var error = InteriorWalk(0, Math.Clamp(seat.Y, -2.28f, 2.75f));
            if (error.Length > 0) return error;
            CloseCrewDialogue();
            crewApproach = (target, false);
            return "";
        }

        var path = Plan(target, false);
        if (path == null) return "There’s no clear approach.";
        CancelTravelAndWork();
        CloseCrewDialogue();
        route = path;
        pathIndex = path.Count > 1 ? 1 : 0;
        crewApproach = (target, wonder);
        return "";
    }

    void CloseCrewDialogue()
    {
        if (crewSpeaker == null) return;
        crewSpeaker = null;
        crewView = null;
    }

    string OpenCrewLocation(bool wonder, int index)
    {
        crewView = null;
        if (wonder)
        {
            var site = CrewWonders[index];
            crewRumors.Add(site.Id);
            bool fresh = crewDiscoveries.Add(site.Id);
            Announce(fresh ? $"Journal updated · {site.Name}" : site.Name);
            return "";
        }
        var person = Companions[index];
        var member = Member(person.Id);
        crewSpeaker = person.Id;
        crewLine = member.Hired ? person.Enlist : member.Heard ? person.Agreement : person.Greeting;
        if (member.Heard && !member.Hired && !CanContract(member))
            crewLine = member.Persuasion is { Success: false } ? person.Refusal : person.Story;
        crewRoll = null;
        return "";
    }

    void CancelCrewApproach() => crewApproach = null;

    void TickCrew()
    {
        if (!TownEnabled) return;
        if (crewSpeaker != null)
        {
            int index = Array.FindIndex(Companions, person => person.Id == crewSpeaker);
            if (index < 0 || !CrewCanSpeak(Companions[index], crewHomes[index])) CloseCrewDialogue();
        }
        if (crewApproach is not { } visit || (IsAboard ? cabinRoute.Count : route.Count) != 0) return;
        crewApproach = null;
        int arrived = Array.IndexOf(visit.Wonder ? wonderHomes : crewHomes, visit.Hex);
        if (arrived < 0) return;
        bool reached = visit.Wonder ? StandingAt(visit.Hex) : CrewCanSpeak(Companions[arrived], visit.Hex);
        if (reached) OpenCrewLocation(visit.Wonder, arrived);
    }

    string ResolveCrewChoice(Companion person, string kind)
    {
        var member = Member(person.Id);
        if (!CrewChoices(person, member).Any(choice => choice.Id == kind))
            return "That choice isn’t available in this conversation.";
        if (kind == "crew-retainer" && !pack.Remove(person.RetainerItem, 2))
            return $"Bring 2 {Material[person.RetainerItem].ToLowerInvariant()} in your pack.";
        if (kind == "crew-share-meal" && meals < 1) return "Cook a meal in the galley first.";
        crewRoll = null;
        switch (kind)
        {
            case "crew-listen":
                crewRumors.Add(person.Wonder);
                member = member with { Heard = true };
                crewLine = person.Story;
                break;
            case "crew-insight":
                var insight = RollCrewCheck(kind, "Insight", CrewInsightModifier, person.InsightDc, false);
                member = member with { Insight = insight };
                crewRoll = insight;
                crewLine = insight.Success ? person.Motive : person.Misread;
                break;
            case "crew-persuade":
                var persuasion = RollCrewCheck(kind, "Persuasion", CrewPersuasionModifier,
                    person.PersuasionDc, member.Insight?.Success == true);
                member = member with { Persuasion = persuasion };
                crewRoll = persuasion;
                crewLine = persuasion.Success ? person.Agreement : person.Refusal;
                break;
            case "crew-retainer":
                member = member with { Promised = true };
                crewLine = person.RetainerReply;
                break;
            case "crew-proof":
                member = member with { Proof = true };
                crewLine = person.ProofReply;
                break;
            case "crew-hire":
                member = member with { Hired = true };
                crewLine = person.Enlist;
                Announce($"{person.Name} joined the crew.");
                break;
            case "crew-share-meal":
                meals--;
                member = member with { Bond = 1 };
                crewLine = "Sana takes the first bowl to the window. “The levy office made us eat at separate tables. You can tell a great deal about a crew by who gets a hot supper. Here, let me show you how I bank the stove so the next pot won’t take so long.”";
                Announce("Sana banks the stove · Galley meals cook faster.");
                break;
            case "crew-bond":
                member = member with { Bond = member.Bond + 1 };
                crewLine = BondReply(member);
                Announce("Journal updated · " + BondTitle(member));
                break;
            case "crew-coast-talk":
                RecordCrewMemory("coast:" + person.Id);
                crewLine = CoastConversation(person.Id).Reply;
                Announce("Journal updated · " + CoastConversation(person.Id).Memory);
                break;
            case "crew-lantern-talk":
                RecordCrewMemory("lantern:" + person.Id);
                var lantern = LanternConversation(person.Id);
                crewLine = lantern.Reply;
                Announce("Journal updated · " + lantern.Memory);
                break;
            case "crew-debrief":
                member = member with { Debriefed = true };
                crewLine = person.Debrief;
                break;
            case "crew-chart":
                chartedPassage = true;
                crewLine = "“The three marks match. This was a rescue route, open to anyone carrying people out. We’ll leave a copy where the next crew can find it.”";
                Announce("Journal updated · The Rescue Passage");
                break;
        }
        crewMembers[person.Id] = member;
        crewView = null;
        return "";
    }

    int SharedDeliveries => sharedCrewMemories.Count(memory => memory.StartsWith("order:", StringComparison.Ordinal));
    float TeamsterPace => HasTeamster ? Member("ori").Bond >= 1 ? 1.18f : 1.08f : 1;
    float PilotPace => ActivePilot?.Id == "leda" && Member("leda").Bond >= 1 ? 1.12f : 1;
    bool BankedGalley => CrewHired("sana") && Member("sana").Bond >= 1;

    void RecordCrewMemory(string memory)
    {
        if (TownEnabled && sharedCrewMemories.Add(memory)) crewView = null;
    }

    void NoteCrewDelivery(string stopId)
    {
        if (stopId is "alderreach" or "larkspur" or "kilnwatch" or "reedgate" or "saltcross" or "beaconfall")
            RecordCrewMemory("order:" + stopId);
    }

    void NoteCrewLeg(bool sailed, int hexes)
    {
        if (hexes < 4) return;
        if (sailed && CrewHired("leda")) RecordCrewMemory("sailed");
        if (!sailed && HasTeamster) RecordCrewMemory("team-road");
    }

    WildernessCrewChoice BondChoice(WildernessCrewMemberSave member) => (member.Id, member.Bond) switch
    {
        ("leda", 0) when sharedCrewMemories.Contains("sailed") => new("crew-bond", "Ask why she counted the steps",
            "Talk about your first passage together."),
        ("leda", 1) when SharedDeliveries >= 2 => new("crew-bond", "Open the rescue ledger again",
            "You’ve answered more than one landing’s request."),
        ("ori", 0) when sharedCrewMemories.Contains("team-road") => new("crew-bond", "Ask how he reads the team",
            "Talk over a real leg of road with Juniper and Flint."),
        ("ori", 1) when crewDiscoveries.Contains("red-nail") && SharedDeliveries >= 1 => new("crew-bond", "Offer a copy of his mother’s marks",
            "The rescued load and the cairn tell the same story."),
        ("sana", 0) when meals > 0 => new("crew-share-meal", "Share a hot supper with Sana",
            "Serve one of your cooked meals."),
        ("sana", 1) when chartedPassage => new("crew-bond", "Ask whose name goes on the chart",
            "You’ve made the rescue route public together."),
        _ => null,
    };

    static string BondTitle(WildernessCrewMemberSave member) => (member.Id, member.Bond) switch
    {
        ("leda", 1) => "The ninth step",
        ("leda", 2) => "A ledger of arrivals",
        ("ori", 1) => "The team’s pace",
        ("ori", 2) => "His mother’s road",
        ("sana", 1) => "A place at the table",
        ("sana", 2) => "A chart for everyone",
        _ => null,
    };

    string BondDetail(WildernessCrewMemberSave member) => sharedCrewMemories.Contains("lantern:" + member.Id)
        ? LanternConversation(member.Id).Detail :
        sharedCrewMemories.Contains("coast:" + member.Id) ? CoastConversation(member.Id).Detail : (member.Id, member.Bond) switch
    {
        ("leda", 0) when member.Hired => "Finish a river leg with Leda, then speak at the helm.",
        ("leda", 1) => "Leda knows how the hull responds to your crew. She makes better time on water.",
        ("leda", 2) => "You carry both a delivery ledger and a list of people brought safely home.",
        ("ori", 0) when member.Hired => "Travel overland with Ori and the draft pair, then talk aboard.",
        ("ori", 1) => "Ori has tuned the harness and pace. The draft pair walk faster with the same load.",
        ("ori", 2) => "Ori passed on the old marks to keep working teams away from the wash.",
        ("sana", 0) when member.Hired => "Cook a meal in the galley and share it with Sana.",
        ("sana", 1) => "Sana’s banked stove makes the next meal quicker to cook.",
        ("sana", 2) => "Sana signed the chart on behalf of the crews who use it.",
        _ => null,
    };

    static string BondReply(WildernessCrewMemberSave member) => (member.Id, member.Bond) switch
    {
        ("leda", 1) => "Leda keeps a hand on the rail. “I counted because I couldn’t bear to count the people until we were all off the water. Today I knew who’d be on the other end of the line. I can put more sail on her with a crew I trust.”",
        ("leda", 2) => "Leda draws a line across the page. “These are the households that had enough after we came. Put their names on this side. Leave room for the next crew.”",
        ("ori", 1) => "“Flint takes his time on the turn. Juniper listens for the other bell. Once I set the straps where they want them, we don’t need to fight every step.” Ori tucks the spare lash into your hand.",
        ("ori", 2) => "Ori folds the tracing around a red nail. “Put this up at a stall where drivers stop. My mother didn’t keep it hidden. She wanted people to get through.”",
        ("sana", 2) => "Sana leaves the name line empty until you hand her the pen. “Write ‘For the crew who needs it.’ Then make sure there’s a copy where the levy men would have put a price.”",
        _ => "",
    };

    static (string Prompt, string Reply, string Memory, string Detail) CoastConversation(string id) => id switch
    {
        "leda" => ("Watch the light with Leda",
            "Leda waits for the beam to pass twice. “The ninth step was where I stood waiting for someone to come back. If you’re out beyond the bar now, you can count the light instead. I’ll take the late watch.”",
            "The light beyond the bar", "Leda took the first night watch under the light you helped restore."),
        "ori" => ("Ask what happens to the team at sea",
            "“The keeper wants my fit for his supply harness,” Ori says. “I’ll leave him the measurements. Next time Flint hears that bell there’ll be a dry stall for him. I’d like the road to have places we can come back to.”",
            "A dry stall at Beaconfall", "Ori left his harness measurements with the keeper and arranged stalls for Juniper and Flint."),
        _ => ("Help Sana copy the harbor chart",
            "Sana brings a second sheet to the chart table. “This copy goes in the lantern room for whoever comes in after us. The keeper asked me what to charge. I told her a name in the arrivals book would do.”",
            "A chart in the lantern room", "Sana left harbor soundings free to copy beside Beaconfall’s arrivals book."),
    };

    (string Prompt, string Reply, string Memory, string Detail) LanternConversation(string id) => id switch
    {
        "leda" => ("Use the old signal at watch change",
            "Leda shades the cabin lantern twice, lower each time. “That was how you told the people behind you there was still a way through. I thought we’d lost the meaning. Teach it to whoever takes your watch.”",
            "The low light", "Leda brought the old rescue signal back into use at the change of watch."),
        "ori" => ("Show Ori how the sounding lead works",
            "Ori tests the new line against the reach of his arm. “Means I can tell when the bottom’s coming up before it hits the boards. The team do better when I’m already beside them.” He knots the line where he can find it in the dark.",
            "A knot above the shoal", "Ori marked the sounding line so the draft pair can be settled before a shoal crossing."),
        _ => ("Help Sana enter the rescue account",
            offshoreVerdict == "public"
                ? "Sana copies the names beside the new chart. “People should know who came back for them. I’ll leave the next page blank for whatever the families want to add.”"
                : "Sana writes the new soundings on one sheet and folds the other into an envelope. “A skipper needs the depths. The families can decide what happens to the rest.”",
            "Sana’s second copy", "Sana kept the recorder’s promise while putting the new soundings into the crew’s own log."),
    };

    SavedResidentRoll RollCrewCheck(string kind, string skill, int modifier, int dc, bool advantage)
    {
        var random = crewDice ??= new CommonRNG(unchecked(Seed ^ (int)0xa826c137));
        int first = Die(random);
        int? other = advantage ? Die(random) : null;
        int total = Math.Max(first, other ?? first) + modifier;
        return new(kind, first, other, modifier, total, dc, total >= dc, skill);

        static int Die(CommonRNG source)
        {
            const ulong limit = ulong.MaxValue - ulong.MaxValue % 20;
            ulong sample;
            do sample = source.Next(); while (sample >= limit);
            return (int)(sample % 20) + 1;
        }
    }

    internal WildernessCrewSave SaveCrew() => !TownEnabled ? null : new(
        Companions.Select(person => Member(person.Id)).ToArray(),
        CrewWonders.Where(wonder => crewDiscoveries.Contains(wonder.Id)).Select(wonder => wonder.Id).ToArray(),
        CrewWonders.Where(wonder => crewRumors.Contains(wonder.Id)).Select(wonder => wonder.Id).ToArray(),
        crewDice?.x ?? 0, crewDice?.y ?? 0, chartedPassage, sharedCrewMemories.Order(StringComparer.Ordinal).ToArray());

    internal void RestoreCrew(WildernessCrewSave saved)
    {
        if (!TownEnabled || saved == null) return;
        foreach (var person in Companions)
        {
            var member = saved.People?.FirstOrDefault(record => record?.Id == person.Id);
            if (member != null) crewMembers[person.Id] = member with { Bond = Math.Clamp(member.Bond, 0, 2) };
        }
        foreach (var wonder in CrewWonders)
        {
            if (saved.Discovered?.Contains(wonder.Id) == true) crewDiscoveries.Add(wonder.Id);
            if (saved.Rumors?.Contains(wonder.Id) == true) crewRumors.Add(wonder.Id);
        }
        if ((saved.RandomX | saved.RandomY) != 0)
            crewDice = new CommonRNG(Seed) { x = saved.RandomX, y = saved.RandomY };
        chartedPassage = saved.Charted && crewDiscoveries.Count == CrewWonders.Length;
        foreach (var memory in saved.SharedMemories ?? [])
            if (memory is "sailed" or "team-road" or "order:alderreach" or "order:larkspur" or "order:kilnwatch"
                or "order:reedgate" or "order:saltcross" or "order:beaconfall" or "coast:leda" or "coast:ori" or "coast:sana"
                or "offshore:false-lantern" or "lantern:leda" or "lantern:ori" or "lantern:sana")
                sharedCrewMemories.Add(memory);
    }
}
