using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;

namespace Tervain;

internal static class WildernessVesselChecks
{
    public static void Run(Action<bool, string> check)
    {
        var fresh = new WildernessJourney(7243);
        fresh.BeginTown();
        check(fresh.Command("board", 0, 0).Contains("commissioning") &&
            fresh.Command("hitch", 0, 0).Contains("Commission"), "a starter must earn the caravan before boarding");
        var saved = JsonSerializer.Deserialize(fresh.Save(), WildernessJson.Default.WildernessSave);
        saved = saved with
        {
            Pack = [2, 2, 3], Cargo = [4, 1, 2],
            Town = saved.Town with { Charter = true, Plans = true, Animals = 3, Delivered = [1, 1, 1, 1], Labor = 12 },
            Crew = saved.Crew with
            {
                People = saved.Crew.People.Select(person => person.Id is "leda" or "sana" ?
                    person with { Hired = true, Heard = true } : person).ToArray(),
            },
        };
        var journey = WildernessJourney.Load(JsonSerializer.Serialize(saved, WildernessJson.Default.WildernessSave));
        check(journey.Command("board", 0, 0) == "" && journey.IsAboard, "a commissioned home can be boarded");
        check(journey.InteriorWalk(-.85f, -.9f).Contains("furniture"), "the galley has a solid footprint");
        PlaceAt("chart");
        var prepared = journey.State();
        var launch = new HexCoordinates(prepared.Voyage.LaunchQ.Value, prepared.Voyage.LaunchR.Value);
        check(journey.Command("vessel-go", launch.X, launch.Z) == "", "the pilot accepts a land course to the charted launch");
        var beginning = journey.State();
        check(journey.Command("interior-bunk", 0, 0) == "", "the player can approach their bunk while the wagon travels");
        Advance(journey, 3);
        var underway = journey.State();
        check(underway.Voyage.Moving && underway.Interior.Contact == "bunk" &&
            Vector2.Distance(new(beginning.X, beginning.Z), new(underway.X, underway.Z)) > 4,
            "the vessel moves under the hired pilot while the player walks to a station");
        journey = WildernessJourney.Load(journey.Save());
        check(journey.State().Voyage is { Form: "caravan", Moving: true, Animals: 2 } &&
            journey.State().Cargo.SequenceEqual([4, 1, 2]), "an underway pilot and cargo survive reload together");
        Until(() => !journey.State().Voyage.Moving, 80);
        var atLaunch = journey.State();
        check(atLaunch.Q == launch.X && atLaunch.R == launch.Z && atLaunch.Voyage.CanRefit,
            "the hired pilot reaches a dry bank that can commission a hull");
        check(journey.Command("refit", 0, 0) == "", "a commissioned team can start a river refit from the bank");
        Advance(journey, 6);
        var half = journey.State().Voyage.RefitProgress;
        check(half is > .38f and < .6f && journey.State().Voyage.Form == "caravan", "refuelling and hull work take time at the bank");
        journey = WildernessJourney.Load(journey.Save());
        check(journey.State().Voyage.RefitProgress is > .38f and < .6f && journey.IsAboard, "partial hull work resumes after reload");
        Until(() => journey.State().Voyage.Form == "ship", 22);
        var afloat = journey.State();
        check(afloat.Voyage.Form == "ship" && afloat.Cargo.SequenceEqual([4, 1, 2]) &&
            afloat.Voyage.Animals == 2 && afloat.Caravan.Height == 0, "hull change preserves furniture state, cargo and stabled animals");
        var shoreline = new HexCoordinates(afloat.Q, afloat.R);
        check(journey.Command("interior-door", 0, 0) == "", "a ship at the launch can put the player ashore");
        Until(() => !journey.IsAboard, 10);
        var bank = journey.State();
        check(!journey.IsAboard && bank.Voyage.Form == "ship", "the ship stays moored while the player steps ashore");
        journey = WildernessJourney.Load(journey.Save());
        check(journey != null && !journey.IsAboard && journey.State().Voyage.Form == "ship" &&
            journey.State().Q == bank.Q && journey.State().R == bank.R &&
            journey.State().Caravan.X == bank.Caravan.X && journey.State().Caravan.Z == bank.Caravan.Z,
            "a player exploring on foot reloads ashore beside their still-moored ship");
        check(journey.Command("board", 0, 0) == "" && journey.IsAboard, "the saved moored ship can be boarded again");

        check(journey.Command("fish", 0, 0) == "", "the moored boat lets the player fish");
        Until(() => journey.State().Voyage.Fish == 1, 7);
        PlaceAt("galley");
        check(journey.Command("cabin-cook", 0, 0) == "", "fresh fish and tinder can be cooked at the galley");
        Until(() => journey.State().Voyage.Meals == 1, 7);
        check(journey.State().Pack[2] == 2 && journey.State().Voyage.Fish == 0 &&
            journey.Command("cabin-eat", 0, 0) == "" && journey.State().Voyage.Rested,
            "galley cooking consumes its inputs and food confers a real resting benefit");
        check(journey.Command("fish", 0, 0) == "", "a second catch can supply the crew’s supper");
        Until(() => journey.State().Voyage.Fish == 1, 7);
        PlaceAt("galley");
        check(journey.Command("cabin-cook", 0, 0) == "", "a cooked meal can be served to the surveyor");
        Until(() => journey.State().Voyage.Meals == 1, 7);
        var sana = journey.Crew().People.Single(person => person.Id == "sana");
        check(journey.Command("talk-crew", sana.Q, sana.R) == "", "walk to Sana aboard");
        Until(() => journey.Crew().Dialogue?.Id == sana.Id, 10);
        check(journey.Command("crew-share-meal", 0, 0) == "" && journey.State().Voyage.Meals == 0 &&
            journey.Crew().People.Single(person => person.Id == "sana").Bond == "A place at the table",
            "sharing supper uses a real meal and records a lasting crew bond");
        journey.Command("crew-end", 0, 0);
        PlaceAt("bench");
        check(journey.Command("cabin-tools", 0, 0) == "", "the traveling bench refits tools with carried materials");
        Until(() => journey.State().ToolLevel == 2, 7);
        check(journey.State().Pack.SequenceEqual([0, 0, 1]), "the bench only charges the upgrade once");

        PlaceAt("helm");
        var terrain = new WildernessTerrain(7243);
        var openWater = Enumerable.Range(-8, 17).SelectMany(dq => Enumerable.Range(-8, 17)
            .Select(dr => new HexCoordinates(shoreline.X + dq, shoreline.Z + dr)))
            .Where(hex => hex.DistanceTo(shoreline) is >= 4 and <= 8 &&
                terrain.Get(hex).Biome == WildernessTerrain.DeepWater)
            .OrderBy(hex => hex.DistanceTo(shoreline))
            .First(hex => journey.Command("vessel-go", hex.X, hex.Z) == "");
        Until(() => !journey.State().Voyage.Moving, 20);
        check(journey.State().Q == openWater.X && journey.State().R == openWater.Z,
            "the crew sails a navigable water route while the cabin remains available");
        journey = WildernessJourney.Load(journey.Save());
        check(journey.State().Voyage.Form == "ship" && journey.IsAboard && journey.State().Cargo.SequenceEqual([4, 1, 2]),
            "a deep-water vessel resumes inside its ship with the same cargo");
        var leda = journey.Crew().People.Single(person => person.Id == "leda");
        check(journey.Command("talk-crew", leda.Q, leda.R) == "", "the pilot can be spoken to after completing a water leg");
        Until(() => journey.Crew().Dialogue?.Id == leda.Id, 10);
        check(journey.Command("crew-bond", 0, 0) == "" &&
            journey.Crew().People.Single(person => person.Id == "leda").Bond == "The ninth step" &&
            journey.Command("crew-bond", 0, 0) != "",
            "sailing together earns a single meaningful helm conversation and skill bonus");
        journey.Command("crew-end", 0, 0);
        check(journey.Command("vessel-plot", shoreline.X, shoreline.Z) == "", "a named chart course queues an actual walk to the chart");
        Until(() => journey.State().Voyage.Moving, 10);
        check(journey.State().Voyage.Moving, "the pilot departs once the traveler brings the course to the chart table");
        Until(() => !journey.State().Voyage.Moving, 25);
        check(journey.Command("refit", 0, 0) == "", "the crew can refit the ship back to the road");
        Until(() => journey.State().Voyage.Form == "caravan", 21);
        check(journey.Command("interior-door", 0, 0) == "", "the exit is physically reachable after refitting");
        Until(() => !journey.IsAboard, 10);
        check(!journey.IsAboard && journey.State().Cargo.SequenceEqual([4, 1, 2]),
            "disembarking preserves the cargo and puts the player on dry ground");

        void PlaceAt(string fixture)
        {
            check(journey.Command("interior-" + fixture, 0, 0) == "", $"can approach the {fixture} aboard");
            Until(() => journey.State().Interior?.Contact == fixture, 12);
            check(journey.State().Interior?.Contact == fixture, $"reaches the {fixture} through the aisle");
        }
        void Until(Func<bool> reached, int seconds)
        {
            for (int i = 0; i < seconds * 20 && !reached(); i++) journey.Tick(.05f, 0, 0);
        }
    }

    static void Advance(WildernessJourney journey, int duration)
    {
        for (int i = 0; i < duration * 20; i++) journey.Tick(.05f, 0, 0);
    }
}
