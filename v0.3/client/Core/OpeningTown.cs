using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedOpeningTown(bool Briefed = false, bool DispatchRecovered = false,
    bool DispatchReturned = false, bool LandingLit = false, bool WagonFreed = false, bool WaystationReached = false);

internal sealed record TownObjectiveView(int Site, string Title, string Detail);
internal sealed record TownJobView(string Id, string Title, string Detail, int Site, string Status);
internal sealed record TownSiteView(int Site, string Id, string Name, float X, float Z, string Action,
    string Detail, bool Enabled, string Slot);
internal sealed record TownView(int Revision, TownObjectiveView Objective, TownJobView[] Jobs, TownSiteView[] Sites);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(TownView))]
internal partial class TownDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int NoticeSite = 7, DispatchSite = 8, LampSite = 9, WaystationSite = 10, WagonSite = 11;
    SavedOpeningTown town = new();

    void LoadOpeningTown(SavedOpeningTown saved)
    {
        // Earlier saves already opened with the flood repair. Keep their place in that route.
        town = saved == null ? new(Briefed: true) : saved with
        {
            DispatchRecovered = saved.DispatchRecovered || saved.DispatchReturned,
            WaystationReached = Bell && saved.WaystationReached,
        };
    }

    void MarkTownBriefed()
    {
        if (town.Briefed) return;
        town = town with { Briefed = true };
        Changed();
    }

    bool DispatchDue => town.DispatchRecovered && !town.DispatchReturned;

    internal bool CanUseTownSite(int site) => site switch
    {
        NoticeSite => !town.Briefed || DispatchDue,
        DispatchSite => !town.DispatchRecovered,
        LampSite => !town.LandingLit,
        WaystationSite => Bell && !town.WaystationReached,
        WagonSite => !town.WagonFreed,
        _ => false,
    };

    string TownWorkBlock(int site) => site switch
    {
        NoticeSite when DispatchDue && inventory.RoomFor((int)Item.Stone) < 1 => "Make space for the stone chock before collecting the dispatch reward.",
        LampSite when !town.LandingLit && Timber == 0 => "The marker is dark. Bring one timber to brace the post. Dry rushes are stowed under it.",
        LampSite when !town.LandingLit && inventory.RoomFor((int)Item.Reeds) < 2 => "Make room in your pack for two bundles of dry rushes.",
        WagonSite when !town.WagonFreed && Count(Item.Stone) < 2 => "The wheel is wedged in the rut. Gather two stone for chocks. The carters will trade a spare rope for help.",
        WagonSite when !town.WagonFreed && inventory.RoomFor((int)Item.Rope) < 1 => "Make room in your pack for the carters’ spare rope.",
        _ => null,
    };

    string TownSiteDetail(int site) => TownWorkBlock(site) ?? (site switch
    {
        NoticeSite when DispatchDue => "Hang the recovered dispatch where the waystation runners can find it.",
        NoticeSite when town.Briefed => "The flood broke the span. The grain teams are waiting for the far-bank bell.",
        NoticeSite => "Mara has posted the flood damage and work the grain teams need before the road can open.",
        DispatchSite when town.DispatchRecovered => "The dispatch is off the wet bank.",
        DispatchSite => "A waxed satchel caught on the south track. The address is still legible.",
        LampSite when town.LandingLit => "The mooring light marks the safe landing for incoming boats.",
        LampSite => "Brace the post with one timber. Two bundles of dry rushes are stowed under it.",
        WagonSite when town.WagonFreed => "The wheel is chocked and the grain team can pull it when the road opens.",
        WagonSite => "Spend two stone to chock the wheel. The carters will give you a spare rope for the span.",
        WaystationSite when town.WaystationReached => "The crossing report is entered in the road ledger.",
        WaystationSite when !Bell => "Report here once the grain teams hear the far-bank bell.",
        WaystationSite => "Tell the waystation the span is safe and learn where the next supply run is headed.",
        _ => "",
    });

    TownSiteView TownSite(int site)
    {
        var point = Vale.Sites[site];
        var (action, slot) = site switch
        {
            NoticeSite => (DispatchDue ? "Hang the dispatch" : "Read the notice", "sign"),
            DispatchSite => ("Recover the satchel", "crate"),
            LampSite => ("Relight the marker", "lantern"),
            WagonSite => ("Free the wagon", "wagon"),
            _ => ("Report the crossing open", "sign"),
        };
        return new(site, point.Id, point.Name, point.X, point.Z, action, TownSiteDetail(site), CanUseTownSite(site), slot);
    }

    public string ReadTown()
    {
        int site = ObjectiveSite;
        var objective = new TownObjectiveView(site, Objective, site switch
        {
            NoticeSite => "The notice by the Westbank track explains why the grain cannot reach Rillford.",
            0 => "Recover the sound wood behind the cottage. Work the wagon if you want to earn a rope from the carters.",
            1 => "Follow the south bank to the rushes, or free the stalled wagon for a spare rope.",
            2 => "Take the cut rushes to the ferryman’s bench and braid them into rope.",
            3 => "Bring the timber and rope to the broken crossing on the west bank.",
            4 when GuardHp > 0 => "Cross the repaired deck and clear the road past the sentinel.",
            4 => "Ring the far-bank bell so the waiting teams know the road is safe.",
            WaystationSite => TownSiteDetail(WaystationSite),
            _ => "The next supply run will follow the Hill Road. Rillford can move its grain again.",
        });
        TownJobView[] jobs =
        [
            new("lost-dispatch", "Watermarked dispatch", town.DispatchReturned ? "The recovered dispatch is on dry ground for the runner." :
                DispatchDue ? "Take the sealed dispatch back to the notice board." : "Look down the south track for the waystation runner’s lost satchel.",
                DispatchDue || town.DispatchReturned ? NoticeSite : DispatchSite, town.DispatchReturned ? "complete" : DispatchDue ? "active" : "available"),
            new("landing-marker", "A light for the ferries", TownSiteDetail(LampSite), LampSite, town.LandingLit ? "complete" : "available"),
            new("stalled-wagon", "A wheel in the mud", TownSiteDetail(WagonSite), WagonSite, town.WagonFreed ? "complete" : "available"),
            new("grain-road", "The grain road", town.WaystationReached ? "Your report is entered. The supply crews gather on the Hill Road next." :
                Bell ? "Follow the road to Rillford waystation and report the bell." : "Repair the span, clear the road and ring the bell for the grain teams.",
                Bell ? WaystationSite : site, town.WaystationReached ? "complete" : Bell ? "active" : "waiting"),
        ];
        var map = Enumerable.Range(NoticeSite, Vale.Sites.Length - NoticeSite).Select(TownSite).ToArray();
        return JsonSerializer.Serialize(new TownView(WorldRevision + CombatRevision, objective, jobs, map), TownDisplayContext.Default.TownView);
    }

    void BeginTownSite(int site)
    {
        if (site == NoticeSite && !DispatchDue && !town.Briefed)
        {
            MarkTownBriefed();
            Say("hint", "Flood notice: three grain wagons are waiting. Mend the span and ring the far-bank bell when it is safe.");
            return;
        }
        if (!CanUseTownSite(site) || TownWorkBlock(site) != null)
        {
            Say("hint", TownSiteDetail(site));
            return;
        }
        StartWork(new(ActionKind.Site, site), Vale.Sites[site].At);
    }

    void CompleteTownSite(int site)
    {
        if (!CanUseTownSite(site)) return;
        if (TownWorkBlock(site) is { } blocked)
        {
            Say("hint", blocked);
            return;
        }
        switch (site)
        {
            case NoticeSite when DispatchDue:
                town = town with { DispatchReturned = true };
                Add(Item.Stone, 1);
                Say("hint", "You hang the sealed dispatch and take a spare stone chock from the reward bin. The address reads Rillford waystation.");
                break;
            case DispatchSite:
                town = town with { DispatchRecovered = true };
                Say("hint", "The wax seal held. Take the dispatch back to the Westbank notice board.");
                break;
            case LampSite:
                town = town with { LandingLit = true };
                Add(Item.Wood, -1);
                Add(Item.Reeds, 2);
                Say("build", "The mooring light takes hold. You find two dry rush bundles beneath its cover.");
                break;
            case WagonSite:
                town = town with { WagonFreed = true };
                Add(Item.Stone, -2);
                Add(Item.Rope, 1);
                Say("build", "The wheel clears the rut. The carters give you a spare rope for the crossing.");
                break;
            case WaystationSite:
                town = town with { WaystationReached = true };
                Say("hint", town.DispatchReturned
                    ? "The runner has your dispatch. The grain road opens today. The next supply crew gathers on the Hill Road."
                    : "You enter the crossing report in the road ledger. The next supply crew gathers on the Hill Road.");
                break;
        }
        town = town with { Briefed = true };
        Changed();
    }
}
