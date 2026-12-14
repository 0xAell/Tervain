// SPDX-License-Identifier: Apache-2.0
// Adapted from Clockwork Labs' BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c:
// BitCraftServer/packages/game/src/game/handlers/player/deployable_{mount,dismount,move}.rs,
// handlers/player_vault/deployable_{deploy,store}.rs and reducer_helpers/deployable_helpers.rs.
// The reed punt, item, terrain predicates and local save rules are Tervain's.
using System;
using BitCraft;

namespace Tervain;

internal sealed record SoloBoatSave(int Q, int R, bool Aboard);

internal sealed class SoloBoat
{
    internal const int PuntItem = 23;

    internal HexCoordinates? Cell { get; private set; }
    internal bool Aboard { get; private set; }

    internal string Launch(ItemPockets pack, HexCoordinates shore, HexCoordinates destination,
        Func<HexCoordinates, bool> clearDry, Func<HexCoordinates, bool> safeWet,
        Func<HexCoordinates, HexCoordinates, bool> landingEdge = null)
    {
        if (Cell.HasValue) return "Your reed punt is already on the water.";
        if (pack == null || pack.Count(PuntItem) != 1) return "Carry one reed punt to launch it.";
        if (!Accessible(shore, destination, clearDry, landingEdge))
            return "Stand on dry shore beside the launch hex.";
        if (safeWet?.Invoke(destination) != true) return "Choose water deep and clear enough for the punt.";

        if (!pack.Remove(PuntItem, 1)) return "Carry a reed punt to launch it.";
        Cell = destination;
        return "";
    }

    internal string Board(HexCoordinates shore, HexCoordinates target,
        Func<HexCoordinates, bool> clearDry, Func<HexCoordinates, bool> safeWet,
        Func<HexCoordinates, HexCoordinates, bool> landingEdge = null)
    {
        if (Aboard) return "You are already aboard the reed punt.";
        if (Cell is not HexCoordinates at || at != target) return "There is no reed punt there.";
        if (!Accessible(shore, at, clearDry, landingEdge)) return "Get beside the punt on dry shore.";
        if (safeWet?.Invoke(at) != true) return "The punt needs clear water before you can board it.";

        Aboard = true;
        return "";
    }

    // The journey owns route search, interpolation and collision probes before committing each hex.
    internal bool TrySail(HexCoordinates next, Func<HexCoordinates, bool> safeWet,
        Func<HexCoordinates, HexCoordinates, bool> waterEdge = null)
    {
        if (!Aboard || Cell is not HexCoordinates at || !SoloTerrain.Valid(next) ||
            at.DistanceTo(next) > 1 || safeWet?.Invoke(next) != true) return false;
        if (next != at && waterEdge?.Invoke(at, next) == false) return false;

        Cell = next;
        return true;
    }

    internal string Disembark(HexCoordinates landing, Func<HexCoordinates, bool> clearDry,
        Func<HexCoordinates, HexCoordinates, bool> landingEdge = null)
    {
        if (!Aboard || Cell is not HexCoordinates at) return "You are ashore.";
        if (!Accessible(landing, at, clearDry, landingEdge))
            return "Choose clear, dry shore beside the punt.";

        Aboard = false;
        return "";
    }

    internal string Recover(ItemPockets pack, HexCoordinates shore, HexCoordinates target,
        Func<HexCoordinates, bool> clearDry, Func<HexCoordinates, HexCoordinates, bool> landingEdge = null)
    {
        if (Aboard) return "Step ashore before packing the punt.";
        if (Cell is not HexCoordinates at || at != target) return "There is no reed punt there.";
        if (!Accessible(shore, at, clearDry, landingEdge)) return "Reach the empty punt from dry shore.";
        if (pack == null || pack.Count(PuntItem) != 0 || pack.AddPartial(PuntItem, 1) != 1)
            return "Make room for the reed punt in your pack.";

        Cell = null;
        return "";
    }

    // The edge callback is always ordered dry shore, then water.
    static bool Accessible(HexCoordinates shore, HexCoordinates water, Func<HexCoordinates, bool> clearDry,
        Func<HexCoordinates, HexCoordinates, bool> landingEdge) =>
        SoloTerrain.Valid(shore) && SoloTerrain.Valid(water) && shore.DistanceTo(water) == 1 &&
        clearDry?.Invoke(shore) == true && landingEdge?.Invoke(shore, water) != false;

    internal SoloBoatSave Save() => Cell is { } at ? new(at.X, at.Z, Aboard) : null;

    internal static SoloBoat Load(SoloBoatSave save, ItemPockets pack, HexCoordinates player,
        Func<HexCoordinates, bool> safeWet)
    {
        if (pack == null || !SoloTerrain.Valid(player)) return null;
        int held = pack.Count(PuntItem);
        if (save == null) return held <= 1 ? new() : null;
        var at = new HexCoordinates(save.Q, save.R);
        if (held != 0 || !SoloTerrain.Valid(at) || safeWet?.Invoke(at) != true ||
            save.Aboard && player != at) return null;
        return new() { Cell = at, Aboard = save.Aboard };
    }
}
