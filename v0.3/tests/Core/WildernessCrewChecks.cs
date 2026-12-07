using System;
using System.Linq;
using System.Text.Json;

namespace Tervain;

internal static class WildernessCrewChecks
{
    public static void Run(Action<bool, string> check)
    {
        var journey = new WildernessJourney(7243);
        journey.BeginTown();
        var leda = journey.Crew().People.Single(person => person.Id == "leda");
        check(leda.Present && !leda.Known && journey.PilotName == null, "Greybank starts with a local pilot and no signed crew");
        Talk(journey, leda, check);
        check(journey.Command("crew-listen", 0, 0) == "" &&
            journey.Crew().Dialogue.Line.Contains("shore lights"), "Leda’s history explains the flood and exposes a trail lead");
        var lead = journey.Crew().Wonders.Single(wonder => wonder.Id == "nine-steps");
        check(lead.Known && !lead.Discovered, "the ferry marks become a journal lead before discovery");
        check(journey.Command("crew-insight", 0, 0) == "", "a plausible Insight check can be rolled once");
        var read = journey.Crew().Dialogue.Roll;
        check(read is { Roll: 7, Modifier: 2, Total: 9, Dc: 13, Success: false, OtherRoll: null },
            "a failed Insight check compares the actual Wisdom result with its DC");
        check(journey.Command("crew-persuade", 0, 0) == "", "the traveler can still offer pilot terms after failing Insight");
        var refusal = journey.Crew().Dialogue.Roll;
        check(refusal is { Roll: 1, Total: 3, Dc: 14, Success: false, OtherRoll: null } &&
            journey.Crew().Dialogue.Line.Contains("ferry marks") &&
            !journey.Crew().Dialogue.Choices.Any(option => option.Id == "crew-hire"),
            "a refusal guides the traveler toward earned proof instead of signing an unwilling pilot");

        journey = WildernessJourney.Load(journey.Save());
        Talk(journey, leda, check);
        check(journey.Command("crew-persuade", 0, 0) != "" &&
            !journey.Crew().Dialogue.Choices.Any(option => option.Id == "crew-persuade"),
            "reload preserves a refused appeal and prevents rerolling the same offer");
        check(journey.Command("crew-retainer", 0, 0).Contains("2 reeds"), "the retainer requires supplies the traveler actually carries");
        check(journey.Command("survey", lead.Q, lead.R) == "", "the ferry lead can be approached through the hex world");
        Advance(journey);
        check(journey.Crew().Wonders.Single(wonder => wonder.Id == lead.Id) is { Discovered: true, Detail: var detail } &&
            detail.Contains("ninth") && journey.Crew().Dialogue == null,
            "the walker finds the inscription at its location and leaves the prior conversation");
        Talk(journey, leda, check);
        check(journey.Command("crew-proof", 0, 0) == "" && journey.Command("crew-hire", 0, 0) == "" &&
            journey.HasPilot && journey.PilotName == "Leda Marr" &&
            journey.Crew().Dialogue.Line.Contains("first watch"),
            "showing true proof earns a pilot and leaves her joining reply readable");
        journey.Tick(.1f, 0, 0);
        check(journey.Crew().Dialogue?.Line.Contains("first watch") == true, "hiring does not close the signing line mid-conversation");
        journey = WildernessJourney.Load(journey.Save());
        check(journey.HasPilot && journey.Crew().ActivePilot == "leda" &&
            journey.Crew().People.Single(person => person.Id == "leda") is { Hired: true, Present: false } &&
            journey.Crew().Wonders.Any(wonder => wonder.Id == lead.Id && wonder.Discovered),
            "recruitment and the discovery persist without duplicating the hired pilot on shore");

        foreach (var (personId, wonderId) in new[] { ("ori", "red-nail"), ("sana", "wake-tower") })
        {
            var guide = journey.Crew().People.Single(person => person.Id == personId);
            Talk(journey, guide, check);
            check(journey.Command("crew-listen", 0, 0) == "", $"{guide.Name} explains where to look next");
            var marker = journey.Crew().Wonders.Single(wonder => wonder.Id == wonderId);
            check(marker.Known && journey.Command("survey", marker.Q, marker.R) == "", $"{marker.Name} is reachable by its journal coordinates");
            Advance(journey);
            check(journey.Crew().Wonders.Single(wonder => wonder.Id == wonderId).Discovered,
                $"the player reads {marker.Name} on the road");
        }

        // Reserve this fixture for the cabin hand-off. The starter town check earns the same project
        // manifest and animal team through the actual workstations and yard.
        var travelReady = JsonSerializer.Deserialize(journey.Save(), WildernessJson.Default.WildernessSave);
        travelReady = travelReady with
        {
            X = 0, Z = 0, CartX = .97f, CartZ = 0,
            Town = travelReady.Town with { Charter = true, Plans = true, Animals = 3, Delivered = [1, 1, 1, 1], Labor = 12 },
        };
        journey = WildernessJourney.Load(JsonSerializer.Serialize(travelReady, WildernessJson.Default.WildernessSave));
        check(journey.Command("board", 0, 0) == "" && journey.IsAboard, "the hired pilot can be visited inside the commissioned caravan");
        check(journey.Command("talk-crew", leda.Q, leda.R) == "" && journey.Crew().Dialogue == null,
            "selecting the crew from the door walks to the helm before opening dialogue");
        for (int i = 0; i < 240 && journey.Crew().Dialogue == null; i++) journey.Tick(.05f, 0, 0);
        check(journey.Crew().Dialogue?.Id == "leda" && journey.State().Interior.Z < -1.6f,
            $"the helm conversation opens after walking through the cabin at {journey.State().Interior?.Z}: {journey.State().Notice} ({journey.Crew().Dialogue?.Id})");
        check(journey.Command("crew-debrief", 0, 0) == "" && journey.Command("crew-chart", 0, 0) == "" &&
            journey.Crew().ChartedPassage && journey.Crew().Dialogue.Line.Contains("rescue route"),
            "three traced clues and an onboard conversation reconstruct the public rescue passage");
        journey = WildernessJourney.Load(journey.Save());
        check(journey.Crew().ChartedPassage && journey.IsAboard, "the completed mystery persists within the traveler’s cabin save");

        var favor = new WildernessJourney(2);
        favor.BeginTown();
        var secondLeda = favor.Crew().People.Single(person => person.Id == "leda");
        Talk(favor, secondLeda, check);
        favor.Command("crew-listen", 0, 0);
        favor.Command("crew-insight", 0, 0);
        check(favor.Crew().Dialogue.Roll is { Success: true, Roll: 20, Total: 22 } &&
            favor.Crew().Dialogue.Choices.Single(choice => choice.Id == "crew-persuade").Advantage,
            "successful Insight reveals a motive and makes the matching pitch advantaged");
        favor = WildernessJourney.Load(favor.Save());
        Talk(favor, secondLeda, check);
        favor.Command("crew-persuade", 0, 0);
        check(favor.Crew().Dialogue.Roll is { Roll: 2, OtherRoll: 16, Total: 18, Success: true },
            "the saved RNG continues the two-die sample and the check keeps the higher die");

        var retainer = new WildernessJourney(1);
        retainer.BeginTown();
        retainer.Command("gather", 0, 3);
        Advance(retainer);
        var reedCount = retainer.State().Pack[2];
        var local = retainer.Crew().People.Single(person => person.Id == "leda");
        Talk(retainer, local, check);
        retainer.Command("crew-listen", 0, 0);
        check(reedCount >= 2 && retainer.Command("crew-retainer", 0, 0) == "" &&
            retainer.State().Pack[2] == reedCount - 2,
            "replacement rope consumes supplies and opens a contract without a check");
        check(retainer.Command("crew-retainer", 0, 0) != "" && retainer.State().Pack[2] == reedCount - 2,
            "a completed retainer cannot be spent again");
    }

    static void Talk(WildernessJourney journey, WildernessPersonView person, Action<bool, string> check)
    {
        check(journey.Command("talk-crew", person.Q, person.R) == "", $"can approach and speak to {person.Name}");
        Advance(journey);
        check(journey.Crew().Dialogue?.Id == person.Id, $"conversation with {person.Name} opens in range");
    }

    static void Advance(WildernessJourney journey)
    {
        for (int i = 0; i < 1200; i++)
        {
            var state = journey.State();
            if (state.Route.Length == 0 && state.Work == null && i > 0) return;
            journey.Tick(.1f, 0, 0);
        }
    }
}
