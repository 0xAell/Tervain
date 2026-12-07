using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;

namespace Tervain;

[SupportedOSPlatform("browser")]
public static partial class WildernessBridge
{
    static WildernessJourney journey = new(17392026);

    [JSExport]
    public static void New(int seed)
    {
        journey = new(seed);
        journey.BeginTown();
    }

    [JSExport] public static void NewSandbox(int seed) => journey = new(seed);

    [JSExport] public static string InteriorWalk(double x, double z) => journey.InteriorWalk((float)x, (float)z);

    [JSExport]
    public static bool Load(string save)
    {
        if (WildernessJourney.Load(save) is not { } restored) return false;
        journey = restored;
        return true;
    }

    [JSExport] public static string Save() => journey.Save();

    [JSExport] public static string State() => JsonSerializer.Serialize(journey.State(), WildernessJson.Default.WildernessView);

    [JSExport] public static double[] Chunk(int chunkQ, int chunkR) => journey.Chunk(chunkQ, chunkR);

    [JSExport]
    public static int[] SeaChart()
    {
        var course = journey.RoadWaterCourse;
        return course.Where((_, index) => index % 8 == 0 || index == course.Length - 1)
            .SelectMany(hex => new[] { hex.X, hex.Z }).ToArray();
    }

    [JSExport]
    public static string Inspect(int q, int r) =>
        JsonSerializer.Serialize(journey.Inspect(q, r), WildernessJson.Default.WildernessInspection);

    [JSExport] public static string Action(string kind, int q, int r) => journey.Command(kind, q, r);

    [JSExport] public static void Tick(double dt, double x, double z) => journey.Tick((float)dt, (float)x, (float)z);
}
