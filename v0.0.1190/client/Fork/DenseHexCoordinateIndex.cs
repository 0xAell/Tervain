// Adapted from Clockwork Labs' HexCoordinateIndex.cs, Apache-2.0.
// This browser port checks row and column bounds independently and supports value types.
namespace Tervain;

internal sealed class DenseHexCoordinateIndex<T>(int column, int row, int width, int height)
    where T : struct
{
    readonly T?[] values = new T?[checked(width * height)];

    int Index(HexCoordinates key)
    {
        // Point-up hexes use odd-row offset coordinates, including negative rows.
        int x = key.X + (key.Z - (key.Z & 1)) / 2 - column;
        int z = key.Z - row;
        return (uint)x < (uint)width && (uint)z < (uint)height ? z * width + x : -1;
    }

    public void Add(HexCoordinates key, T value) => values[Index(key)] = value;

    public bool TryGetValue(HexCoordinates key, out T value)
    {
        var index = Index(key);
        var result = index >= 0 ? values[index] : null;
        value = result.GetValueOrDefault();
        return result.HasValue;
    }
}
