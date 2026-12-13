using System;
using System.Linq;
using System.Numerics;

namespace Tervain;

internal sealed record SoloBoatView(int Q, int R, float X, float Z, float Facing, bool Aboard, bool CanLand);

internal sealed partial class SoloJourney
{
    bool OwnPunt() => boat.Cell.HasValue || pack.Count(SoloCatalog.ReedPunt) > 0 ||
        stores.Values.Any(store => store.Count(SoloCatalog.ReedPunt) > 0);

    bool SafeWater(HexCoordinates hex) => Tile(hex) is { Biome: SoloTerrain.DeepWater or SoloTerrain.Shallows, Height: < -.06f };
    bool Landing(HexCoordinates hex) => Tile(hex).Biome is >= 2 and <= 6 && WalkableGround(hex);
    bool LandingEdge(HexCoordinates dry, HexCoordinates wet) => Landing(dry) && SafeWater(wet) && Tile(dry).Height <= .61f;

    SoloBoatView BoatView()
    {
        if (boat.Cell is not { } cell) return null;
        var center = boat.Aboard ? position : cell.Center();
        return new(cell.X, cell.Z, center.X, center.Y, boatFacing, boat.Aboard,
            boat.Aboard && cell.ImmediateNeighbors().Any(dry => LandingEdge(dry, cell)));
    }

    string LaunchBlock(HexCoordinates destination)
    {
        if (boat.Cell.HasValue) return "Your reed punt is already on the water.";
        if (pack.Count(SoloCatalog.ReedPunt) != 1) return "Carry a reed punt from the workbench.";
        if (PlayerHex.DistanceTo(destination) != 1 || !LandingEdge(PlayerHex, destination))
            return "Stand on a low, dry bank beside clear water.";
        return "";
    }

    string VesselAction(string kind, int q, int r, string id)
    {
        if (kind == "fish") return StartFishing();
        if (!ValidCoordinates(q, r)) return "That hex is outside the survey.";
        var target = new HexCoordinates(q, r);
        var origin = PlayerHex;
        if (kind is "board" or "recover-boat" && boat.Cell == target && !boat.Aboard &&
            (origin.DistanceTo(target) != 1 || !LandingEdge(origin, target)))
            return Approach(new(kind, target, id));
        if (kind == "disembark" && id == "nearest" && boat.Cell is { } mooring)
            target = mooring.ImmediateNeighbors().Where(hex => LandingEdge(hex, mooring))
                .OrderBy(hex => Vector2.DistanceSquared(hex.Center(), position)).FirstOrDefault(mooring);

        var failure = kind switch
        {
            "launch" => boat.Launch(pack, origin, target, Landing, SafeWater, LandingEdge),
            "board" => boat.Board(origin, target, Landing, SafeWater, LandingEdge),
            "disembark" => boat.Disembark(target, Landing, LandingEdge),
            _ => boat.Recover(pack, origin, target, Landing, LandingEdge),
        };
        if (failure.Length > 0) return failure;
        Interrupt();
        speed = 0;
        if (kind == "launch")
        {
            var shoreToWater = target.Center() - origin.Center();
            var parallel = new Vector2(-shoreToWater.Y, shoreToWater.X);
            boatFacing = MathF.Atan2(parallel.X, parallel.Y);
        }
        if (kind is "board" or "disembark")
        {
            position = target.Center();
            var change = position - origin.Center();
            facing = kind == "board" ? boatFacing : MathF.Atan2(change.X, change.Y);
        }
        Announce(kind switch
        {
            "launch" => "The reed punt is afloat.", "board" => "You step aboard.",
            "disembark" => "You step onto the bank.", _ => "Packed the empty reed punt.",
        });
        return "";
    }

    string StartFishing()
    {
        if (!boat.Aboard || boat.Cell is not { } at) return "Board the punt to set a fish line.";
        if (Tile(at).Height > -.18f) return "Set the line in slightly deeper water.";
        if (pack.Count(Reeds) == 0) return "Bring a reed bundle for the fish line.";
        if (pack.RoomFor(SoloCatalog.RiverFish) == 0) return "Free a pocket for the catch.";
        if (stamina < 4) return "Rest or eat before fishing.";
        Interrupt();
        work.Start(new("fish", at, null), clock, 2.45);
        return "";
    }

    void FinishFishing()
    {
        if (!boat.Aboard || pack.RoomFor(SoloCatalog.RiverFish) == 0 || !pack.Remove(Reeds, 1)) return;
        pack.AddPartial(SoloCatalog.RiverFish, 1);
        stamina = Math.Max(0, stamina - 3);
        Award("foraging", 26);
        Announce("Caught a river fish. Cook it at a field shelter.");
    }
}
