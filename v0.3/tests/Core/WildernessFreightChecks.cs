using System;
using System.Linq;
using System.Text.Json;

namespace Tervain;

internal static class WildernessFreightChecks
{
    internal static void Run(Action<bool, string> check)
    {
        var fresh = new WildernessJourney(17392026);
        fresh.BeginTown();
        var markets = fresh.State().Trade.Stops;
        var alder = markets.Single(stop => stop.Id == "alderreach");
        var reedgate = markets.Single(stop => stop.Id == "reedgate");
        var saltcross = markets.Single(stop => stop.Id == "saltcross");
        var beaconfall = markets.Single(stop => stop.Id == "beaconfall");
        var point = new HexCoordinates(alder.WaterQ.Value, alder.WaterR.Value).Center();
        var data = JsonSerializer.Deserialize(fresh.Save(), WildernessJson.Default.WildernessSave);
        data = data with
        {
            X = point.X, Z = point.Y, CartX = point.X, CartZ = point.Y, Mode = "parked", Cargo = [100, 0, 0],
            Town = data.Town with { Charter = true, Plans = true, Animals = 3, Labor = 12, Delivered = [1, 1, 1, 1], Coins = 100 },
            Crew = data.Crew with
            {
                People = data.Crew.People.Select(person => person.Id == "leda" ? person with { Hired = true, Heard = true } : person).ToArray(),
            },
            Vessel = new(true, "ship", 0, 0, 0, 0, 0, 0, null, null, null, null, 0, null, 0),
        };
        var game = WildernessJourney.Load(JsonSerializer.Serialize(data, WildernessJson.Default.WildernessSave));
        check(game?.State() is { Voyage.Form: "ship", Voyage.Pilot: "Leda Marr", Trade.Contract.Stage: "available" },
            "the prior solo river-save format gains the contract without losing its ship or pilot");
        Open(alder);
        var before = game.Save();
        check(game.Command("trade-contract-accept", 0, 0).Contains("cargo pocket") && before == game.Save(),
            "taking sealed freight cannot overfill ten occupied cargo pockets or mutate the contract");

        Run("withdraw", 1, 10);
        Run("trade-contract-accept");
        check(game.State().Trade.Contract is { Stage: "reedgate", CargoPocketsUsed: 1, Freight.Length: 1, Invoices.Length: 1 } &&
            game.State().Cargo[0] == 90 && game.State().Trade.Contract.Freight[0].Id == "alder-dispatch" &&
            game.Command("deposit", 1, 1).Length > 0, "the sealed dispatch uses the same physical capacity as raw stacks");
        check(game.Command("withdraw", 4, 1).Length > 0 && game.Command("trade-contract-accept", 0, 0).Length > 0,
            "ordinary pack operations and duplicate acceptance cannot detach or duplicate sealed goods");

        Sail(reedgate);
        TalkPilot();
        Run("crew-bond");
        Run("crew-end");
        Open(reedgate);
        var oldReed = game.Save();
        check(game.Command("trade-contract-checkin", 0, 0).Contains("reeds") && oldReed == game.Save(),
            "the customs keeper waits for the missing tide-gauge reed before stamping the manifest");
        Run("trade-buy-reeds");
        Run("trade-buy-stone");
        Run("trade-contract-checkin");
        check(game.State().Town.Coins == 96 && game.State().Pack[2] == 0 && game.State().Pack[1] == 1 &&
            game.State().Trade.Contract is { Stage: "saltcross", CargoPocketsUsed: 1, Invoices.Length: 2 },
            "buying and handing over a real reed advances customs while stone stays in reserve for the light");
        game = WildernessJourney.Load(game.Save());
        check(game.State().Trade.Contract is { Stage: "saltcross", CargoPocketsUsed: 1 } &&
            game.State().Trade.Contract.Freight[0].Id == "alder-dispatch" &&
            game.Command("deposit", 1, 1).Length > 0, "the sealed package still holds its physical slot after reload");

        Sail(saltcross);
        Open(saltcross);
        Run("trade-contract-exchange");
        var transferred = game.State().Trade.Contract;
        check(transferred is { Stage: "beaconfall", CargoPocketsUsed: 1, Invoices.Length: 3 } &&
            transferred.Freight[0].Id == "beacon-oil", "Saltcross exchanges signed goods for the keeper's crate in exactly one slot");

        Sail(beaconfall);
        Open(beaconfall);
        check(game.State().Trade.Dialogue.Stock.Length == 0 && game.Command("trade-buy-fish", 0, 0).Contains("beacon"),
            "the final market cannot execute ordinary trade with its light out");
        Run("trade-contract-light");
        var work = game.State();
        check(!work.Trade.Contract.BeaconLit && work.Trade.Contract.Stage == "lighting" &&
            work.Trade.Contract.Invoices.Length == 4 && work.Trade.Contract.CargoPocketsUsed == 0 &&
            work.Cargo[0] == 89 && work.Pack[1] == 0, "shore work actually consumes one oil crate, one timber and one stone");
        for (int tick = 0; tick < 30; tick++) game.Tick(.1f, 0, 0);
        float savedProgress = game.State().Trade.Contract.Progress.Value;
        game = WildernessJourney.Load(game.Save());
        check(game.State().Trade.Contract.Progress >= savedProgress && !game.State().Trade.Contract.BeaconLit,
            "an in-progress beacon installation continues from the saved deadline");
        Wait(() => game.State().Trade.Contract.BeaconLit, 120);
        Open(beaconfall);
        var lit = game.State();
        check(lit.Trade.Contract is { Stage: "complete", Invoices.Length: 5, PaymentDue: 2 } && lit.Town.Coins == 100 &&
            lit.Trade.Dialogue.Stock.Any(row => row.Id == "fish" && row.Offered && row.Stock > 0),
            "the finished light opens a stocked sea market and the wallet cap defers the remaining freight pay");
        check(game.Command("trade-contract-light", 0, 0).Length > 0 &&
            game.Command("trade-contract-payment", 0, 0).Contains("Spend"), "the completed light cannot pay twice or exceed wallet capacity");
        Run("trade-buy-fish");
        Run("trade-contract-payment");
        game = WildernessJourney.Load(game.Save());
        check(game.State().Trade.Contract is { BeaconLit: true, PaymentDue: 0, Invoices.Length: 6 } &&
            game.State().Town.Coins == 100 && game.State().Voyage.Fish == 1 &&
            game.State().Trade.Contract.Invoices.Select(invoice => invoice.Stop).Distinct().Count() == 4,
            "after a real purchase the outstanding pay clears once and the four-stop journal remains complete");
        Open(beaconfall);
        int fishInStock = game.State().Trade.Dialogue.Stock.Single(quote => quote.Id == "fish").Stock;
        for (int i = 0; i < fishInStock; i++) Run("trade-buy-fish");
        check(game.Command("trade-buy-fish", 0, 0).Contains("Sold out"), "an open sea market can sell out of real stock");
        Wait(() => game.State().Trade.Dialogue.Stock.Single(quote => quote.Id == "fish").Stock > 0, 480);
        check(game.State().Trade.Merchants.Single(merchant => merchant.Id == "freight-beaconfall").Activity == "Unloading at berth",
            "a later visible dock handoff replenishes the beacon market without replaying the contract");
        Run("trade-close");
        TalkPilot();
        check(game.Crew().Dialogue.Choices.Any(choice => choice.Id == "crew-coast-talk"),
            "the light opens a new conversation with the pilot after an earned river bond");
        Run("crew-coast-talk");
        check(game.Crew().Dialogue.Line.Contains("ninth step") &&
            game.Crew().People.Single(person => person.Id == "leda").BondDetail.Contains("night watch"),
            "the coastal conversation follows Leda's story and updates her journal");
        Run("crew-end");
        game = WildernessJourney.Load(game.Save());
        TalkPilot();
        check(!game.Crew().Dialogue.Choices.Any(choice => choice.Id == "crew-coast-talk") &&
            game.Crew().People.Single(person => person.Id == "leda").BondDetail.Contains("night watch"),
            "a saved coastal memory remains in the journal without repeating the conversation");
        Run("crew-end");

        var openWater = game.RoadWaterCourse[^1];
        Run("vessel-plot", openWater.X, openWater.Z);
        Wait(() => game.State() is { Voyage.Moving: false } arrived && arrived.Q == openWater.X && arrived.R == openWater.Z, 1500);
        check(game.State().Voyage is { Form: "ship", Pilot: "Leda Marr", Animals: 2 } && game.IsAboard,
            "sailing beyond the lit harbor takes the same walkable home, pilot, and draft animals into open sea");
        Sail(beaconfall);
        var provisions = game.State();
        Run("refit");
        Wait(() => game.State() is { Voyage.Form: "caravan", Voyage.RefitProgress: null } road &&
            road.Q == beaconfall.BerthQ && road.R == beaconfall.BerthR, 180);
        Run("refit");
        Wait(() => game.State() is { Voyage.Form: "ship", Voyage.RefitProgress: null } water &&
            water.Q == beaconfall.WaterQ && water.R == beaconfall.WaterR, 180);
        var converted = game.State();
        check(converted.Interior != null && converted.Voyage.Fish == provisions.Voyage.Fish &&
            converted.Voyage.Animals == provisions.Voyage.Animals && converted.Cargo.SequenceEqual(provisions.Cargo),
            "Beaconfall's tidal berth supports both refits without losing the interior, draft team, or provisions");

        void TalkPilot()
        {
            var pilot = game.Crew().People.Single(person => person.Id == "leda");
            Run("talk-crew", pilot.Q, pilot.R);
            Wait(() => game.Crew().Dialogue?.Id == "leda", 160);
        }

        void Sail(WildernessRoadStop stop)
        {
            Run("vessel-plot", stop.WaterQ.Value, stop.WaterR.Value);
            if (stop.Id == "saltcross")
            {
                Wait(() => game.State().Voyage is { Moving: true, RemainingHexes: > 120 }, 150);
                for (int step = 0; step < 45; step++) game.Tick(.15f, 0, 0);
                var underway = game.State();
                game = WildernessJourney.Load(game.Save());
                var resumed = game.State();
                check(resumed.Q == underway.Q && resumed.R == underway.R &&
                    resumed.Voyage is { Moving: true, RemainingHexes: > 120, DestinationName: "Saltcross" } &&
                    resumed.Trade.Contract.Freight[0].Id == "alder-dispatch",
                    "loading midway through a long charted leg keeps the current hex, route, and sealed dispatch");
            }
            Wait(() => game.State() is { Voyage.Moving: false } arrived && arrived.Q == stop.WaterQ && arrived.R == stop.WaterR, 15000);
            check(game.State().Voyage.Form == "ship", $"the commissioned vessel sails the physical connected channel to {stop.Name}");
        }

        void Open(WildernessRoadStop stop)
        {
            Run("trade-open", stop.Q, stop.R);
            check(game.State().Trade.Dialogue?.Id == stop.Id, $"{stop.Name} uses a live moored market");
        }

        void Run(string command, int q = 0, int r = 0)
        {
            var block = game.Command(command, q, r);
            check(block.Length == 0, $"{command} is accepted at {q},{r}: {block}");
        }

        void Wait(Func<bool> ready, int maxTick)
        {
            for (int i = 0; i < maxTick && !ready(); i++) game.Tick(.15f, 0, 0);
            check(ready(), "the timed freight or vessel movement resolves: " + game.State().Notice);
        }
    }
}
