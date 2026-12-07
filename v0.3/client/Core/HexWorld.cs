using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

public enum HexGroundKind { Meadow, Track, Shore, Water, Bridge }

public readonly record struct HexTile
{
    readonly Vector3 firstCorners;
    readonly Vector3 lastCorners;

    internal HexTile(HexCoordinates cell, Vector2 center, float elevation, HexGroundKind kind)
    {
        Cell = cell;
        Center = center;
        Elevation = elevation;
        Kind = kind;
        firstCorners = new(HexWorld.CornerAt(cell, 0), HexWorld.CornerAt(cell, 1), HexWorld.CornerAt(cell, 2));
        lastCorners = new(HexWorld.CornerAt(cell, 3), HexWorld.CornerAt(cell, 4), HexWorld.CornerAt(cell, 5));
    }

    public HexCoordinates Cell { get; }
    public Vector2 Center { get; }
    public float Elevation { get; }
    public HexGroundKind Kind { get; }
    public float CornerElevation(int corner) => corner < 3 ? firstCorners[corner] : lastCorners[corner - 3];
}

public static class HexWorld
{
    // A hex shares its six outer vertices with its neighbours. Heights from this same
    // triangle fan drive both the rendered surface and characters' contact with it.
    const float Radius = HexCoordinates.OuterRadius;
    const float HalfWidth = Radius * .8660254f;
    const float TerraceHeight = .08f;
    const int SceneHalfSpan = 46;
    public const float PlayWidth = 20.2f;
    public const float PlayDepth = 13.2f;
    static readonly (int X, int Z)[] CornerSteps = [(0, 2), (-1, 1), (-1, -1), (0, -2), (1, -1), (1, 1)];
    static readonly DenseHexCoordinateIndex<HexTile> Tiles = CreateSceneIndex();

    public static IEnumerable<HexTile> Cells => Patch(PlayWidth, PlayDepth);
    public static IEnumerable<HexTile> Patch(int span) => Patch(span / 2f, span / 2f);

    static IEnumerable<HexTile> Patch(float halfWidth, float halfDepth)
    {
        foreach (var cell in Coordinates(halfWidth, halfDepth)) yield return Tile(cell);
    }

    static IEnumerable<HexCoordinates> Coordinates(float halfWidth, float halfDepth)
    {
        var row = LastRow(halfDepth);
        for (var z = -row; z <= row; z++)
        {
            var shift = z * .5f;
            var lo = (int)MathF.Floor(-halfWidth / (HalfWidth * 2) - shift);
            var hi = (int)MathF.Ceiling(halfWidth / (HalfWidth * 2) - shift);
            for (var q = lo; q <= hi; q++) yield return new(q, z);
        }
    }

    static int LastRow(float halfDepth) => (int)MathF.Ceiling((halfDepth + Radius) / (Radius * 1.5f));

    static DenseHexCoordinateIndex<HexTile> CreateSceneIndex()
    {
        var rows = LastRow(SceneHalfSpan);
        var columns = (int)MathF.Ceiling(SceneHalfSpan / (HalfWidth * 2)) + 1;
        var index = new DenseHexCoordinateIndex<HexTile>(-columns, -rows, 2 * columns + 1, 2 * rows + 1);
        foreach (var cell in Coordinates(SceneHalfSpan, SceneHalfSpan)) index.Add(cell, CreateTile(cell));
        return index;
    }

    public static bool InPlayArea(Vector2 position) => float.IsFinite(position.X) && float.IsFinite(position.Y)
        && MathF.Abs(position.X) <= PlayWidth && MathF.Abs(position.Y) <= PlayDepth;

    public static HexTile TileAt(Vector2 position) => Tile(HexCoordinates.FromPosition(position));

    public static bool TryTile(HexCoordinates coordinate, out HexTile tile)
    {
        if (InPlayArea(coordinate.Center()))
        {
            tile = Tile(coordinate);
            return true;
        }
        tile = default;
        return false;
    }

    static HexTile Tile(HexCoordinates coordinate) =>
        Tiles.TryGetValue(coordinate, out var tile) ? tile : CreateTile(coordinate);

    static HexTile CreateTile(HexCoordinates coordinate)
    {
        var center = coordinate.Center();
        var bank = Vale.Bank(center.X, center.Y);
        var kind = Vale.Deck(center) ? HexGroundKind.Bridge
            : bank < -.08f ? HexGroundKind.Water
            : bank < 1.42f ? HexGroundKind.Shore
            : Vale.Track(center.X, center.Y) < .74f ? HexGroundKind.Track : HexGroundKind.Meadow;
        return new(coordinate, center, Terrace(center), kind);
    }

    static float Terrace(Vector2 point) =>
        MathF.Round(Vale.Geography(point.X, point.Y) / TerraceHeight) * TerraceHeight;

    static Vector2 CornerOffset(int corner) =>
        new(CornerSteps[corner].X * HalfWidth, CornerSteps[corner].Z * (Radius / 2));

    internal static float CornerAt(HexCoordinates cell, int corner) =>
        Terrace(new((2 * cell.X + cell.Z + CornerSteps[corner].X) * HalfWidth,
                    (3 * cell.Z + CornerSteps[corner].Z) * (Radius / 2)));

    public static float ElevationAt(Vector2 position)
    {
        // Find the two corners enclosing the point, then interpolate on that triangle.
        var tile = TileAt(position);
        var offset = position - tile.Center;
        var angle = MathF.Atan2(offset.Y, offset.X) - MathF.PI / 2;
        if (angle < 0) angle += 2 * MathF.PI;
        var sector = Math.Clamp((int)(angle / (MathF.PI / 3)), 0, 5);
        var next = (sector + 1) % 6;
        var first = CornerOffset(sector);
        var second = CornerOffset(next);
        var cross = first.X * second.Y - first.Y * second.X;
        var a = (offset.X * second.Y - offset.Y * second.X) / cross;
        var b = (first.X * offset.Y - first.Y * offset.X) / cross;
        return tile.Elevation + a * (tile.CornerElevation(sector) - tile.Elevation)
                              + b * (tile.CornerElevation(next) - tile.Elevation);
    }

    public static bool CanPlace(HexCoordinates coordinate, bool built) => PlacementTerrainBlock(coordinate, built) == "";

    internal static string PlacementTerrainBlock(HexCoordinates coordinate, bool built)
    {
        if (!TryTile(coordinate, out var tile)) return "Choose a hex inside the settlement area.";
        if (tile.Kind == HexGroundKind.Bridge || Vale.Deck(tile.Center, Radius)) return "Keep the crossing clear.";
        if (tile.Kind == HexGroundKind.Water) return "Build on dry land.";
        if (Vale.NearLandmark(tile.Center, Radius)) return "Leave room around the landmark.";
        if (!Vale.HasFixtureClearance(tile.Center, Radius)) return "Leave room around existing buildings and fixtures.";
        if (!Vale.CanBuildOn(tile.Center, built)) return "Choose open ground away from the water’s edge.";
        for (var i = 0; i < 6; i++)
        {
            var corner = tile.Center + CornerOffset(i);
            if (!Vale.CanBuildOn(corner, built)) return "Choose a hex with clear, dry ground all the way around.";
            if (MathF.Abs(tile.CornerElevation(i) - tile.Elevation) > .18f) return "Choose a flatter hex.";
        }
        return "";
    }
}
