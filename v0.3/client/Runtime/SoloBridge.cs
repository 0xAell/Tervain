using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;

namespace Tervain;

[SupportedOSPlatform("browser")]
public static partial class SoloBridge
{
    static SoloJourney journey = new(17392026);

    [JSExport]
    public static void New(int seed) => journey = new(seed);

    [JSExport]
    public static bool Load(string save)
    {
        if (SoloJourney.Load(save) is not { } restored) return false;
        journey = restored;
        return true;
    }

    [JSExport]
    public static string Save() => journey.Save();

    [JSExport]
    public static string Rules() => SoloJourney.Rules();

    [JSExport]
    public static string View() => JsonSerializer.Serialize(journey.View(), SoloJson.Default.SoloState);

    [JSExport]
    public static double[] Chunk(int q, int r) => journey.Chunk(q, r);

    [JSExport]
    public static string Preview(string kind, int q, int r, string id) => journey.Preview(kind, q, r, id);

    [JSExport]
    public static string Action(string kind, int q, int r, string id, int amount) =>
        journey.Command(kind, q, r, id, amount);

    [JSExport]
    public static void AdvanceOffline(double seconds) => journey.AdvanceOffline(seconds);

    [JSExport]
    public static void Tick(double dt, double x, double z) => journey.Tick((float)dt, (float)x, (float)z);
}
