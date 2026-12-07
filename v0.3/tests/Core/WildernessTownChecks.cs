using System;
using System.Linq;

namespace Tervain;

internal static class WildernessTownChecks
{
    internal static void Run(Action<bool, string> check)
    {
        var game = new WildernessJourney(7243);
        game.BeginTown();
        var initial = game.TownState();
        check(initial is { Name: "Greybank", Charter: false, CaravanReady: false, Target: "joren" } &&
            initial.Sites.Length == 7 && game.TownAnimals == 0, "Greybank opens around a populated working town and an unbuilt caravan");
        check(game.Command("hitch", 0, 0).Length > 0 &&
            game.Command("craft-boards", -3, -2).Contains("charter"), "the starter charter gates the workshops and caravan");

        Open("joren");
        Run("town-charter");
        check(game.TownState() is { Charter: true, Coins: 2, Target: "hesta" } &&
            game.TownState().Items.Single().Id == "scrap" && game.Command("town-charter", 0, 0).Length > 0,
            "Joren grants the charter, stipend and iron once");
        Open("hesta");
        Run("town-plan");

        Run("gather", -3, 1);
        Time(8);
        Run("gather", 2, -3);
        Time(9);
        check(game.State().Pack[0] == 10, "both starter timber stands supply the full raw batch");
        Run("craft-boards", -3, -2);
        Until(() => game.TownState().Recipes.First(row => row.Id == "craft-boards").Progress == 1);
        Run("cancel");
        var paused = game.TownState().Recipes.First(row => row.Id == "craft-boards");
        check(paused is { Progress: 1, Block.Length: 0 } && game.State().Pack[0] == 7,
            "a canceled bench batch reserves inputs once and keeps its credited stroke");
        game = WildernessJourney.Load(game.Save());
        check(game.TownState().Recipes.First(row => row.Id == "craft-boards").Progress == 1,
            "the reserved batch resumes after a save and reload");
        Craft("craft-boards", -3, -2);
        check(game.State().Pack[0] == 7 && Count("boards") == 3, "resuming consumes no additional timber and yields three boards");
        Craft("craft-boards", -3, -2);
        Craft("craft-boards", -3, -2);
        Craft("craft-rivets", -4, -4);
        Craft("craft-frame", -3, -2);
        check(Count("frame") == 1 && Count("rivets") == 1, "the timber and iron chains produce a fitted cabin frame and leave one rivet");

        Open("yard");
        Run("town-supply-build");
        Time(5);
        check(game.TownState().Project is { Labor: 3, Funded: 3, Required: 12 } && Count("frame") == 0,
            "the yard banks real parts and stops at funded labor");
        game = WildernessJourney.Load(game.Save());
        check(game.TownState().Project is { Labor: 3, Funded: 3 }, "delivered parts and project labor survive reload");

        Run("gather", 0, 3);
        Time(9);
        Run("gather", -1, -3);
        Time(9);
        Craft("craft-canvas", 5, -3);
        Craft("craft-wheels", -4, -4);
        Craft("craft-fittings", 4, 2);
        check(game.TownState().Coins == 8 && Count("canvas") == 1 && Count("wheels") == 1 && Count("fittings") == 1,
            "six first batches earn the wages for two draft animals and finish the manifest");

        Open("yard");
        Run("town-supply-build");
        Time(10);
        check(game.TownState().Project is { Labor: 11, Funded: 12 } && !game.HasTownCaravan,
            "the yard needs a real team before its final commissioning stroke");
        Open("asha");
        Run("town-buy-juniper");
        Run("town-buy-flint");
        check(game.TownAnimals == 2 && game.TownState().Coins == 2 &&
            game.Command("town-buy-juniper", 0, 0).Length > 0, "buying the pair debits the agreed price without duplicating an animal");
        Open("yard");
        Run("town-build", 7, 1);
        Time(2);
        check(game.HasTownCaravan && game.TownState() is { Target: "leda", Project.Labor: 12 } &&
            game.TownState().Animals.SequenceEqual(new[] { "Juniper", "Flint" }), "finishing the yard project commissions the carriage and introduces the pilot lead");
        game = WildernessJourney.Load(game.Save());
        check(game.HasTownCaravan && game.TownAnimals == 2 &&
            game.TownState().Project.Materials.All(part => part.Count == part.Needed),
            "the caravan, draft team and project manifest remain complete after reload");

        void Open(string id)
        {
            var site = game.TownState().Sites.Single(entry => entry.Id == id);
            Run("town-use", site.Q, site.R);
            Until(() => game.TownState().Dialogue?.Site == id);
        }

        void Craft(string recipe, int q, int r)
        {
            Run(recipe, q, r);
            Time(12);
            check(game.State().Route.Length == 0 && game.State().Work == null &&
                game.TownState().Recipes.Single(row => row.Id == recipe).Progress == 0, $"{recipe} finishes the station's timed batch");
        }

        void Run(string command, int q = 0, int r = 0)
        {
            string reason = game.Command(command, q, r);
            check(reason.Length == 0, $"{command} is accepted at {q},{r}: {reason}");
        }

        int Count(string id) => game.TownState().Items.FirstOrDefault(row => row.Id == id)?.Count ?? 0;

        void Until(Func<bool> ready)
        {
            for (int i = 0; i < 360 && !ready(); i++) game.Tick(.05f, 0, 0);
            check(ready(), $"town action reaches expected state at {game.State().Q},{game.State().R}: {game.State().Notice}");
        }

        void Time(float seconds)
        {
            for (int i = 0; i < MathF.Round(seconds * 20); i++) game.Tick(.05f, 0, 0);
        }
    }
}
