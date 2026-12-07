using System;
using System.Linq;
using System.Text.Json;

namespace Tervain;

internal static class WildernessOffshoreChecks
{
    internal static void Run(Action<bool, string> check)
    {
        Play(7243, false);
        Play(17392026, true);

        void Play(int seed, bool succeeds)
        {
            var source = new WildernessJourney(seed);
            source.BeginTown();
            var beacon = source.RoadStopFor("beaconfall");
            var dock = new HexCoordinates(beacon.WaterQ.Value, beacon.WaterR.Value).Center();
            var start = JsonSerializer.Deserialize(source.Save(), WildernessJson.Default.WildernessSave);
            start = start with
            {
                X = dock.X, Z = dock.Y, CartX = dock.X, CartZ = dock.Y, Mode = "parked", Pack = [0, 0, 1],
                Town = start.Town with { Charter = true, Plans = true, Animals = 3, Labor = 12, Delivered = [1, 1, 1, 1] },
                Trade = start.Trade with { Contract = new(5, 0, 0, 6, []) },
                Crew = start.Crew with
                {
                    People = start.Crew.People.Select(person => person.Id == "leda"
                        ? person with { Hired = true, Heard = true } : person).ToArray(),
                },
                Vessel = new(true, "ship", 0, 0, 0, 0, 0, 0, null, null, null, null, 0, null, 0),
            };
            var game = WildernessJourney.Load(JsonSerializer.Serialize(start, WildernessJson.Default.WildernessSave));
            var unknown = game.State().Offshore;
            check(unknown is { Stage: "available", Islands.Length: 2, Sites.Length: 5 } &&
                unknown.Islands.All(island => !island.Known) && !game.HasOffshoreSoundings,
                $"seed {seed} has two landings and five fixtures before the keeper names them");

            OpenKeeper();
            Run("offshore-lead");
            var marked = game.State().Offshore;
            var gullrest = marked.Islands.Single(island => island.Id == "gullrest");
            var tidevault = marked.Islands.Single(island => island.Id == "tidevault");
            check(marked is { Stage: "gullrest", Target: "gullrest-signal", Clues.Length: 1 } &&
                marked.Islands.All(island => island.Known) && marked.Sites.All(site => site.Known),
                "the keeper marks the two islands and records the first original lead");

            Sail(gullrest.WaterQ, gullrest.WaterR);
            check(game.Command("offshore-use", gullrest.Q, gullrest.R).Contains("on foot"),
                "the deck cannot remotely inspect the island evidence");
            Land(gullrest);
            Visit("gullrest-signal");
            var investigation = Roll("offshore-investigate", "Investigation", 2, 13);
            if (!succeeds)
            {
                check(game.State().Offshore.Target == "gullrest-tide-stave", "a failed Investigation points to a physical tide-stave");
                game = WildernessJourney.Load(game.Save());
                Visit("gullrest-signal");
                check(game.State().Offshore.Dialogue.Roll == investigation &&
                    game.Command("offshore-investigate", 0, 0).Length > 0, "reload preserves the failed roll and rejects a second throw");
                Visit("gullrest-tide-stave");
                Run("offshore-study");
                Visit("gullrest-refuge");
                Run("offshore-light");
                Run("offshore-rest");
                check(game.State().Offshore.HearthLit && game.State().Pack[2] == 0 && game.State().Voyage.Rested,
                    "the physical refuge takes real tinder and lets the traveler rest on shore");
            }

            check(game.State().Offshore is { Stage: "tidevault", Target: "tidevault-archive" },
                "physical or rolled proof of the lower lamp opens comparison with Tidevault");
            Board(gullrest);
            Sail(tidevault.WaterQ, tidevault.WaterR);
            Land(tidevault);
            Visit("tidevault-archive");
            Roll("offshore-history", "History", 1, 14);
            if (!succeeds)
            {
                Visit("tidevault-counterplate");
                Run("offshore-study");
                Visit("tidevault-archive");
            }
            Roll("offshore-insight", "Insight", 2, 13);
            if (!succeeds)
            {
                Visit("tidevault-counterplate");
                Run("offshore-proof");
            }
            check(game.State().Offshore is { Stage: "return", Target: "beaconfall", Clues.Length: 4 } &&
                game.State().Offshore.Islands.All(island => island.Discovered),
                "two real island landings yield the route marks, rescue bond and signed witness account");
            Board(tidevault);
            Sail(beacon.WaterQ.Value, beacon.WaterR.Value);
            OpenKeeper();
            Run(succeeds ? "offshore-report" : "offshore-report-private");
            var complete = game.State().Offshore;
            check(complete is { Stage: "complete", SoundingLead: true, Clues.Length: 5 } &&
                complete.PublicRecord == succeeds && game.HasOffshoreSoundings,
                "the keeper issues a persistent sounding lead and respects the chosen record policy");
            game = WildernessJourney.Load(game.Save());
            check(game.State().Offshore.Stage == complete.Stage &&
                game.State().Offshore.PublicRecord == complete.PublicRecord &&
                game.State().Offshore.Clues.SequenceEqual(complete.Clues) && game.HasOffshoreSoundings,
                "the ship upgrade, published chart and evidence persist after reload");
            OpenKeeper();
            check(game.State().Trade.Dialogue.Line.Contains(succeeds ? "signed account" : "under seal"),
                "revisiting Beaconfall recalls the specific report policy after reload");
            check(game.Command("offshore-report", 0, 0).Length > 0 &&
                game.Command("offshore-report-private", 0, 0).Length > 0,
                "a completed sea investigation cannot repeatedly claim its reward or rewrite the final choice");

            SavedResidentRoll Roll(string action, string skill, int mod, int dc)
            {
                Run(action);
                var roll = game.State().Offshore.Dialogue.Roll;
                check(roll is { Roll: >= 1 and <= 20, OtherRoll: null } && roll.Skill == skill &&
                    roll.Modifier == mod && roll.Dc == dc && roll.Total == roll.Roll + mod &&
                    roll.Success == (roll.Total >= dc) && roll.Success == succeeds,
                    $"seed {seed} resolves the natural {skill} roll against the stated DC with no hidden retry");
                return roll;
            }

            void OpenKeeper()
            {
                Run("trade-open", beacon.Q, beacon.R);
                check(game.State().Trade.Dialogue?.Id == "beaconfall", "the player takes evidence directly to Beaconfall’s keeper");
            }

            void Visit(string id)
            {
                var site = game.State().Offshore.Sites.Single(site => site.Id == id);
                Run("offshore-use", site.Q, site.R);
                Wait(() => game.State().Offshore.Dialogue?.Id == id, 360);
                var position = game.State();
                check(new HexCoordinates(position.Q, position.R).DistanceTo(new(site.Q, site.R)) <= 1,
                    $"the traveler walks to the real {site.Name} fixture");
            }

            void Land(WildernessOffshoreIsland island)
            {
                Run("interior-door");
                Wait(() => !game.IsAboard, 90);
                var land = game.State();
                check(land.Q == island.BerthQ && land.R == island.BerthR, $"the doorway steps onto {island.Name}’s real dry berth");
            }

            void Board(WildernessOffshoreIsland island)
            {
                Run("move", island.BerthQ, island.BerthR);
                Wait(() => game.State() is { Route.Length: 0 } at && at.Q == island.BerthQ && at.R == island.BerthR, 360);
                Run("board");
            }

            void Sail(int q, int r)
            {
                Run("vessel-plot", q, r);
                Wait(() => game.State() is { Voyage.Moving: false } at && at.Q == q && at.R == r, 8000);
            }

            void Run(string command, int q = 0, int r = 0)
            {
                var failure = game.Command(command, q, r);
                check(failure.Length == 0, $"{command} at {q},{r} is accepted: {failure}");
            }

            void Wait(Func<bool> ready, int ticks)
            {
                for (int tick = 0; tick < ticks && !ready(); tick++) game.Tick(.15f, 0, 0);
                check(ready(), "the offshore route or interaction reaches its destination: " + game.State().Notice);
            }
        }
    }
}
