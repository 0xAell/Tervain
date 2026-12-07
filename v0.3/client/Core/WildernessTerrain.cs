using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

internal readonly record struct WildernessCell(float Height, int Biome, int Resource)
{
    public bool Walkable => Biome is not (WildernessTerrain.DeepWater or WildernessTerrain.Void);
    public bool Buildable => Walkable && Biome != WildernessTerrain.Shallows;
}

internal sealed partial class WildernessTerrain(int seed)
{
    public const int Radius = 1024;
    public const int DeepWater = 0, Shallows = 1, Meadow = 2, Pinewood = 3, Highland = 4,
        Reedbank = 5, Autumnwood = 6, Moor = 7, Void = 8;
    public const int Timber = 1, Stone = 2, Reeds = 3;

    const int ChunkSize = 16, CacheLimit = 96;
    const float WadeDepth = .32f;
    static readonly HexCoordinates Origin = new(0, 0);
    static readonly WildernessCell Outside = new(-1.2f, Void, 0);
    static readonly HexCoordinates[] NeighborOffsets = [.. Origin.ImmediateNeighbors()];

    readonly BitCraftOpenSimplex noise = new(seed);
    readonly Dictionary<(int Column, int Row), LinkedListNode<Chunk>> chunks = new();
    readonly LinkedList<Chunk> recent = new();

    sealed record Chunk((int Column, int Row) Key, DenseHexCoordinateIndex<WildernessCell> Cells);

    public static bool Contains(HexCoordinates hex) =>
        hex.X is >= -Radius and <= Radius && hex.Z is >= -Radius and <= Radius &&
        hex.X + hex.Z is >= -Radius and <= Radius;

    public WildernessCell Get(HexCoordinates hex)
    {
        if (!Contains(hex)) return Outside;
        // Use the same odd-row addressing as BitCraft's dense hex index, including west of the origin.
        int column = hex.X + (hex.Z - (hex.Z & 1)) / 2;
        int row = hex.Z;
        var key = (Column: column & -ChunkSize, Row: row & -ChunkSize);
        if (!chunks.TryGetValue(key, out var node))
        {
            var cells = new DenseHexCoordinateIndex<WildernessCell>(key.Column, key.Row, ChunkSize, ChunkSize);
            for (int r = key.Row; r < key.Row + ChunkSize; r++)
            {
                for (int c = key.Column; c < key.Column + ChunkSize; c++)
                {
                    var at = new HexCoordinates(c - (r - (r & 1)) / 2, r);
                    cells.Add(at, Contains(at) ? Generate(at) : Outside);
                }
            }
            node = recent.AddFirst(new Chunk(key, cells));
            chunks.Add(key, node);
            if (recent.Count > CacheLimit)
            {
                chunks.Remove(recent.Last.Value.Key);
                recent.RemoveLast();
            }
        }
        else if (recent.First != node)
        {
            recent.Remove(node);
            recent.AddFirst(node);
        }

        return node.Value.Cells.TryGetValue(hex, out var cell) ? cell : Outside;
    }

    WildernessCell Generate(HexCoordinates hex) =>
        islandCells != null && Math.Abs(hex.Z) >= OffshoreMinRow && islandCells.TryGetValue(hex, out var island)
            ? island : GenerateBase(hex);

    WildernessCell GenerateBase(HexCoordinates hex)
    {
        Vector2 point = hex.Center();
        float broadLand = noise.Fractal(point, .0065f, 4, new(51, -97));
        float surface = noise.Fractal(point, .036f, 3, new(-74, 28));
        float moisture = noise.Fractal(point, .009f, 3, new(170, -213));
        float temperature = noise.Fractal(point, .004f, 3, new(-151, 113));
        float edge = Smooth(810, 1008, Origin.DistanceTo(hex));

        // The starter basin supplies a sheltered meadow, two forest edges and the first ford.
        // The surrounding hills and shore merge into the procedural fields over several hexes.
        float green = 1 - Smooth(9, 22, point.Length());
        float upland = Math.Max(
            Hill(point, new(-42, -37), new(37, 46)),
            Hill(point, new(105, 57), new(65, 37)));
        float ridges = Math.Max(0, broadLand + .14f);
        float height = .63f + ridges * 3.1f + surface * .56f + upland * 1.9f - edge * 3.5f;
        height = Mix(height, .26f + surface * .1f, green);

        // Use the inland noise field to cut a continuous winding river. Fords are shallow
        // stretches in the same bed, so the river remains continuous through them.
        float riverBend = noise.Fractal(new(0, point.Y), .018f, 3, new(387, 219));
        float riverX = 15 + 11 * riverBend + MathF.Sin(point.Y * .015f) * 23;
        float ford = Math.Max(1 - Smooth(1.8f, 5.5f, MathF.Abs(point.Y - 4)),
            1 - Smooth(1, 4.5f, MathF.Abs(point.Y + 22)));
        float feederFords = 1 - Smooth(.05f, .24f, MathF.Abs(MathF.Sin((point.Y + 32) * .025f)));
        ford = Math.Max(ford, feederFords * Smooth(40, 70, MathF.Abs(point.Y)));
        float riverDistance = MathF.Abs(point.X - riverX) + green * 10;
        float riverSlope = Smooth(0, 5.6f, riverDistance);
        float channel = Mix(-.92f, -.19f, ford) + riverSlope * 1.24f;
        height = Mix(Math.Min(height, channel), height, Smooth(4.2f, 7.7f, riverDistance));

        // Regional lakes and bog pools use a smoothed threshold like BitCraft's noise lakes.
        float lake = noise.Fractal(point, .014f, 3, new(-303, -71));
        float blueMere = Hill(point, new(65, -43), new(32, 19));
        float peatLake = Hill(point, new(-84, 72), new(25, 41));
        float basin = Math.Max(blueMere, peatLake) + surface * .28f;
        float basinDepth = Smooth(.15f, .91f, basin) * Smooth(14, 27, point.Length());
        float lakeCut = Smooth(.44f, .64f, lake) * Smooth(25, 66, point.Length());
        float waterCut = Math.Max(basinDepth, lakeCut);
        height = Mix(height, -.88f, waterCut);

        if (height < 0)
            return new(height, height > -WadeDepth ? Shallows : DeepWater, 0);

        float northwood = Hill(point, new(-13, -23), new(30, 27));
        float amberwood = Hill(point, new(27, 15), new(23, 24));
        int biome = green > .8f ? Meadow
            : (riverDistance < 7.2f || waterCut > .3f) && height < .62f ? Reedbank
            : height > 2.15f ? Highland
            : northwood + moisture * .37f > .28f ? Pinewood
            : amberwood + temperature * .37f > .30f ? Autumnwood
            : moisture > .18f ? temperature > .10f ? Autumnwood : Pinewood
            : moisture < -.25f ? Moor
            : Meadow;
        int resource = ResourceAt(hex, biome);
        return new(height, biome, resource);
    }

    int ResourceAt(HexCoordinates hex, int biome)
    {
        int distance = Origin.DistanceTo(hex);
        if (distance <= 5) return StarterResource(hex);

        uint weight = ResourceWeight(hex);
        // Use a local maximum of the seeded tile weights for spacing. It stays consistent
        // across chunk edges and prevents resource footprints overlapping adjacent hexes.
        foreach (var offset in NeighborOffsets)
        {
            var next = new HexCoordinates(hex.X + offset.X, hex.Z + offset.Z);
            if (ResourceWeight(next) >= weight || distance == 6 && StarterResource(next) > 0) return 0;
        }

        float roll = (weight & 65535u) / 65536f;
        return biome switch
        {
            Pinewood => roll < .83f ? Timber : Stone,
            Autumnwood => roll < .75f ? Timber : roll < .84f ? Reeds : 0,
            Highland => roll < .87f ? Stone : 0,
            Reedbank => roll < .84f ? Reeds : 0,
            Moor => roll < .33f ? Stone : roll < .65f ? Reeds : 0,
            _ => roll < .37f ? Timber : roll < .52f ? Reeds : roll < .72f ? Stone : 0,
        };
    }

    static int StarterResource(HexCoordinates hex) => (hex.X, hex.Z) switch
    {
        (-3, 1) or (2, -3) => Timber,
        (-1, -3) or (4, 0) => Stone,
        (0, 3) or (2, 3) => Reeds,
        _ => 0,
    };

    uint ResourceWeight(HexCoordinates hex)
    {
        uint hash = unchecked((uint)seed + (uint)hex.X * 0x9e3779b9u + (uint)hex.Z * 0x85ebca77u);
        hash = unchecked((hash ^ (hash >> 16)) * 0x21f0aaadu);
        hash = unchecked((hash ^ (hash >> 15)) * 0x735a2d97u);
        return hash ^ (hash >> 15);
    }

    static float Hill(Vector2 point, Vector2 center, Vector2 radius) =>
        1 - Smooth(0, 1, ((point - center) / radius).Length());

    static float Mix(float from, float to, float amount) => from + (to - from) * amount;

    static float Smooth(float from, float to, float value)
    {
        float t = Math.Clamp((value - from) / (to - from), 0, 1);
        return t * t * (3 - 2 * t);
    }
}
