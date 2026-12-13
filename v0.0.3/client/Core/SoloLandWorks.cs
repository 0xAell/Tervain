// SPDX-License-Identifier: Apache-2.0
// Adapted from Clockwork Labs' BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c,
// BitCraftServer/packages/game/src/game/handlers/player/{terraform,terraform_set_final_target}.rs.
// Tervain owns the step sizes, soil conservation, grading, setbacks and local save data.
using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal readonly record struct SoloLandEdit(int Q, int R, int Steps);

internal sealed class SoloLandWorks
{
    internal const int SoilItem = 21;
    internal const float StepHeight = .16f;
    internal const float MaxGrade = .44f;
    const int MaxSteps = 3;
    const float MinDryHeight = .10f;
    const float Epsilon = .0001f;

    readonly Dictionary<HexCoordinates, int> edits = [];
    readonly record struct Surroundings(float Mean, float Low, float High);

    internal float HeightDelta(HexCoordinates at) => edits.GetValueOrDefault(at) * StepHeight;

    // Read the unmodified terrain. The module adds its own adjustments exactly once.
    // Direction is -1 for digging, +1 for filling, and 0 for one leveling step.
    internal string Check(HexCoordinates at, int direction, Func<HexCoordinates, SoloTile> baseTerrain,
        ItemPockets pack, Func<HexCoordinates, bool> unavailable = null) =>
        Prepare(at, direction, baseTerrain, pack, unavailable, out _);

    internal string MoveSoil(HexCoordinates at, int direction, Func<HexCoordinates, SoloTile> baseTerrain,
        ItemPockets pack, Func<HexCoordinates, bool> unavailable = null)
    {
        string reason = Prepare(at, direction, baseTerrain, pack, unavailable, out int change);
        if (reason.Length != 0) return reason;

        // Both operations move a single soil unit. Neither can partially transfer.
        if (change > 0)
        {
            if (!pack.Remove(SoilItem, 1)) return "Dig a pocket of soil before raising the ground.";
        }
        else if (pack.AddPartial(SoilItem, 1) != 1) return "Make room in your pack for the dug soil.";

        int steps = edits.GetValueOrDefault(at) + change;
        if (steps == 0) edits.Remove(at);
        else edits[at] = steps;
        return "";
    }

    string Prepare(HexCoordinates at, int direction, Func<HexCoordinates, SoloTile> baseTerrain, ItemPockets pack,
        Func<HexCoordinates, bool> unavailable, out int change)
    {
        change = 0;
        if (direction is < -1 or > 1 || baseTerrain == null || pack == null)
            return "Choose a way to work the ground.";
        if (!SoloTerrain.Valid(at)) return "That hex is outside the survey.";
        if (unavailable?.Invoke(at) == true) return "Leave the ground around this site undisturbed.";

        var tile = baseTerrain(at);
        if (tile.Resource != 0) return "Leave the ground under this deposit undisturbed.";
        if (!Dry(tile)) return "Choose dry ground to move soil.";
        if (!TrySurroundings(at, baseTerrain, out var neighbors))
            return "Leave a hex clear along the water and survey edge.";

        int oldSteps = edits.GetValueOrDefault(at);
        float height = tile.Height + oldSteps * StepHeight;
        float difference = neighbors.Mean - height;
        if (direction == 0 && MathF.Abs(difference) <= StepHeight / 2 + Epsilon)
            return "This ground is already level with the neighboring hexes.";
        change = direction == 0 ? Math.Sign(difference) : direction;

        int steps = oldSteps + change;
        if (steps is < -MaxSteps or > MaxSteps) return "This hex has reached its cut or fill limit.";
        float next = tile.Height + steps * StepHeight;
        if (next < MinDryHeight - Epsilon) return "The cut would take the ground too close to water level.";
        if (!Gentle(next, neighbors)) return "That work would leave an impassable step.";
        if (change > 0 && pack.Count(SoilItem) < 1) return "Dig a pocket of soil before raising the ground.";
        if (change < 0 && pack.RoomFor(SoilItem) < 1) return "Make room in your pack for the dug soil.";
        return "";
    }

    bool TrySurroundings(HexCoordinates at, Func<HexCoordinates, SoloTile> baseTerrain, out Surroundings neighbors)
    {
        neighbors = default;
        float total = 0, low = float.PositiveInfinity, high = float.NegativeInfinity;
        foreach (var cell in at.ImmediateNeighbors())
        {
            if (!SoloTerrain.Valid(cell)) return false;
            var tile = baseTerrain(cell);
            if (!Dry(tile)) return false;
            float height = tile.Height + HeightDelta(cell);
            total += height;
            low = Math.Min(low, height);
            high = Math.Max(high, height);
        }
        neighbors = new(total / 6, low, high);
        return true;
    }

    static bool Dry(SoloTile tile) =>
        tile.Biome is >= SoloTerrain.Meadow and <= SoloTerrain.Moor && float.IsFinite(tile.Height) && tile.Height >= 0;

    static bool Gentle(float height, Surroundings neighbors) =>
        height - neighbors.Low <= MaxGrade + Epsilon && neighbors.High - height <= MaxGrade + Epsilon;

    internal SoloLandEdit[] Save() => edits.OrderBy(entry => entry.Key.X).ThenBy(entry => entry.Key.Z)
        .Select(entry => new SoloLandEdit(entry.Key.X, entry.Key.Z, entry.Value)).ToArray();

    internal static SoloLandWorks Load(SoloLandEdit[] saved, Func<HexCoordinates, SoloTile> baseTerrain)
    {
        if (baseTerrain == null) return null;
        var land = new SoloLandWorks();
        if (saved == null) return land;
        foreach (var edit in saved)
        {
            var at = new HexCoordinates(edit.Q, edit.R);
            if (edit.Steps == 0 || edit.Steps is < -MaxSteps or > MaxSteps
                || !SoloTerrain.Valid(at) || !land.edits.TryAdd(at, edit.Steps)) return null;
        }

        // Apply every saved adjustment before checking neighboring grades. Ground beneath
        // a structure built after the earthwork must keep its adjusted height.
        foreach (var (at, steps) in land.edits)
        {
            var tile = baseTerrain(at);
            float height = tile.Height + steps * StepHeight;
            if (tile.Resource != 0 || !Dry(tile) || height < MinDryHeight - Epsilon
                || !land.TrySurroundings(at, baseTerrain, out var neighbors)
                || !Gentle(height, neighbors)) return null;
        }
        return land;
    }
}
