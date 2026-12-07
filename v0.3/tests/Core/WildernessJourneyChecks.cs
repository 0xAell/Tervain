using System;
using System.Linq;
using System.Numerics;

namespace Tervain;

internal static class WildernessJourneyChecks
{
    internal static void Run(Action<bool, string> check)
    {
        const int Seed = 17392026;
        var game = new WildernessJourney(Seed);
        var starting = game.State();
        check(starting.Q == 0 && starting.R == 0 && starting.Caravan.Mode == "parked" && starting.AccessCargo,
            "the wilderness starts in reach of a parked caravan");
        check(game.Command("unpack", 0, 0) == "" && game.State().Caravan is { Mode: "camp", CampSide: 1 } &&
            game.Command("move", 2, 0).Length > 0 && WildernessJourney.Load(game.Save()).State().Caravan.CampSide == 1,
            "an unfolded awning reserves space away from the traveler and keeps its side after loading");
        check(game.Command("hitch", 0, 0).Length > 0 && game.Command("pack", 0, 0) == "" && game.Command("hitch", 0, 0) == "",
            "the camp must be packed before hitching");

        check(game.Command("gather", -3, 1) == "", "a distant timber node queues an approach");
        check(game.State().Route.Length >= 2, "wilderness work approaches run through BitCraft's hex search");
        Time(game, 7);
        var arrived = game.State();
        check(arrived.Pack[0] > 0 && arrived.Route.Length == 0 &&
            new HexCoordinates(arrived.Q, arrived.R).DistanceTo(new(-3, 1)) == 1,
            "timed harvesting completes at a free hex next to the node");
        check(MathF.Abs(arrived.Caravan.X - starting.Caravan.X) > 1 && arrived.AccessCargo,
            "the hitched caravan follows the traveled route and stays nearby");
        int packed = arrived.Pack[0];
        check(game.Command("deposit", 1, 0) == "" && game.State().Pack[0] == 0 && game.State().Cargo[0] == packed &&
            game.Command("withdraw", 1, 1) == "" && game.State().Pack[0] == 1 && game.State().Cargo[0] == packed - 1,
            "a partial cargo transfer debits only the material actually moved");

        game = WildernessJourney.Load(game.Save());
        check(game is not null && game.State().Caravan.Mode == "hitched" &&
            game.State().Caravan.X == arrived.Caravan.X && game.State().Cargo[0] == packed - 1,
            "position, hitch state and supplies survive a reload");
        check(game.Command("gather", -1, -3) == "", "a second starter material is reachable after reload");
        Time(game, 8);
        while (game.State().Pack[1] < 2)
        {
            check(game.Command("gather", -1, -3) == "", "stone can be gathered until it depletes");
            Time(game, 2);
        }
        while (game.State().Pack[0] < 2)
        {
            check(game.Command("gather", 2, -3) == "", "the second timber stand is reachable");
            Time(game, 6);
        }

        var current = game.State();
        var playerHex = new HexCoordinates(current.Q, current.R);
        var site = playerHex.ImmediateNeighbors().First(hex => game.Inspect(hex.X, hex.Z).BuildBlock == "");
        int wood = current.Pack[0], stone = current.Pack[1];
        check(game.Command("build-campfire", site.X, site.Z) == "" && game.State().Work?.Kind == "build-campfire",
            "campfire construction starts a funded timed job on a nearby dry hex");
        Time(game, .4f);
        game.Tick(.1f, -.5f, 0);
        check(game.State().Work == null && game.State().Placements.Length == 0 &&
            game.State().Pack[0] == wood && game.State().Pack[1] == stone,
            "walking cancels unfinished work without losing unspent materials");
        check(game.Command("build-campfire", site.X, site.Z) == "", "canceled construction can resume with the same supplies");
        Time(game, 6);
        var built = game.State();
        check(built.Placements.Any(place => place.Q == site.X && place.R == site.Z && place.Kind == "campfire") &&
            built.Pack[0] == wood - 2 && built.Pack[1] == stone - 2,
            "completed construction charges its recipe once and places a physical structure");
        check(game.Command("move", site.X, site.Z).Length > 0 &&
            site.ImmediateNeighbors().All(hex => game.Inspect(hex.X, hex.Z).BuildBlock.Length > 0),
            "a construction blocks its hex and reserves spacing from other structures");
        game = WildernessJourney.Load(game.Save());
        check(game.State().Placements.Single().Kind == "campfire" &&
            game.Command("rest", site.X, site.Z) == "", "a saved structure remains in the world and provides rest");
        Time(game, 4);

        var depleted = new WildernessJourney(Seed);
        for (int i = 0; i < 5 && depleted.Inspect(-3, 1).Resource > 0; i++)
        {
            check(depleted.Command("gather", -3, 1) == "", "the opening timber stand accepts work while it has stock");
            Time(depleted, 7);
        }
        var empty = depleted.Inspect(-3, 1);
        check(empty.Resource == -1 && depleted.State().Pack[0] == 5, "a timber stand depletes at its finite yield");
        depleted = WildernessJourney.Load(depleted.Save());
        check(depleted.Inspect(-3, 1).Resource == -1, "depletion survives a reload");
        Time(depleted, 61);
        check(depleted.Inspect(-3, 1).Resource == 1 && depleted.State().TerrainRevision > 0,
            "depleted resources regrow and invalidate their rendered chunks");
        var interrupted = new WildernessJourney(Seed);
        check(interrupted.Command("gather", -3, 1) == "", "one command starts repeat harvesting");
        for (int i = 0; i < 160 && interrupted.State().Pack[0] == 0; i++) Time(interrupted, .05f);
        check(interrupted.State().Pack[0] == 1 && interrupted.State().Work?.Kind == "gather",
            "repeat harvesting deposits each stroke before timing the next one");
        interrupted.Command("cancel", 0, 0);
        Time(interrupted, 7);
        check(interrupted.State().Pack[0] == 1 && interrupted.Inspect(-3, 1).Resource == 1,
            "canceling a repeat harvest retains completed work and leaves remaining stock");
        var crossing = new WildernessJourney(Seed);
        var ford = new HexCoordinates(16, 8);
        var east = HexCoordinates.FromPosition(new Vector2(34, 4));
        check(crossing.Inspect(ford.X, ford.Z).Biome == WildernessTerrain.Shallows &&
            crossing.Command("hitch", 0, 0) == "" && crossing.Command("move", ford.X, ford.Z) == "",
            "the hitched caravan can route to the shallow crossing");
        Time(crossing, 21);
        check(crossing.State().Q == ford.X && crossing.State().R == ford.Z &&
            crossing.Command("move", east.X, east.Z) == "",
            "the traveler can stop in the shallows and continue to the far bank");
        Time(crossing, 21);
        var eastBank = crossing.State();
        check(eastBank.Q == east.X && eastBank.R == east.Z && eastBank.AccessCargo,
            "the caravan follows through the ford and stays within cargo reach");

        var irregular = new WildernessJourney(7243);
        check(irregular.Command("hitch", 0, 0) == "" && irregular.Command("move", 7, 0) == "",
            "the hitched caravan can route around its starting position");
        for (int frame = 0; frame < 470; frame++)
            irregular.Tick(frame % 2 == 0 ? 1f / 60 + .00002f : .0231f, 0, 0);
        check(irregular.State() is { Q: 7, R: 0, AccessCargo: true } && irregular.State().Route.Length == 0,
            "irregular rendering frame intervals do not falsely block a caravan route");
        var solid = new WildernessJourney(7243);
        for (int frame = 0; frame < 100; frame++) solid.Tick(1f / 60, 1, 0);
        check(solid.State().Q == 0, "manual walking cannot pass through the parked wagon");

        check(depleted.Command("move", int.MinValue, 0).Length > 0 && WildernessJourney.Load("{broken") == null,
            "invalid commands and damaged wilderness saves fail safely");
    }

    static void Time(WildernessJourney game, float seconds)
    {
        for (int tick = 0; tick < MathF.Round(seconds * 20); tick++) game.Tick(.05f, 0, 0);
    }
}
