using System;
using System.Linq;
using Tervain;

internal static class ExpeditionLandmarkChecks
{
    internal static void Run(Action<bool, string> check)
    {
        var stops = NeonExpeditions.Regions.SelectMany(region => region.Stops)
            .Append(NeonExpeditions.Finale).ToArray();
        var reversed = Vale.ExpeditionLandmarks(stops.Reverse());
        check(reversed.SequenceEqual(Vale.Sites.Skip(20).Take(stops.Length)),
            "changing expedition declaration order leaves the landmark array in stable site order");
        check(stops.All(stop => Vale.Sites[stop.Site].Name == stop.Name) &&
            Vale.Sites[20] is { Id: "alder-seep", X: -16.8f, Z: -5.8f } &&
            Vale.Sites[32] is { Id: "vespergate", X: 18.1f, Z: -2.6f },
            "expedition stop IDs resolve to the authored landmark names and shipped coordinates");
        check(Rejects(() => Vale.ExpeditionLandmarks(stops.Append(stops[0])), "Duplicate expedition stop at site 20."),
            "a duplicate expedition stop fails with its site ID");
        check(Rejects(() => Vale.ExpeditionLandmarks(stops.Where(stop => stop.Site != 22)),
            "Expedition landmark site 22 has no authored stop."),
            "a landmark with no authored expedition stop fails with its site ID");
        check(Rejects(() => Vale.ExpeditionLandmarks(stops.Append(stops[0] with { Site = 33 })),
            "Expedition stop at site 33 has no landmark coordinates."),
            "a newly authored expedition stop with no coordinates fails instead of being truncated");
    }

    static bool Rejects(Action action, string message)
    {
        try
        {
            action();
            return false;
        }
        catch (InvalidOperationException error)
        {
            return error.Message == message;
        }
    }
}
