using System;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedOpeningTown(bool Briefed = false, bool DispatchRecovered = false,
    bool DispatchReturned = false, bool LandingLit = false, bool WagonFreed = false, bool WaystationReached = false, int WagonGrainDay = -1, int WagonGrainUnloadedDay = -1);

internal sealed record TownObjectiveView(int Site, string Title, string Detail, TownSupplyView[] CrossingSupplies = null, string CraftRecipe = null, int? DoorId = null, int? NodeId = null);
internal sealed record TownSupplyView(string Name, int InPack, int Required);
internal sealed record TownJobView(string Id, string Title, string Detail, int Site, string Status,
    bool Expedition = false, TownSupplyView Supply = null);
internal sealed record TownSiteView(int Site, string Id, string Name, float X, float Z, string Action,
    string Detail, bool Enabled, string Slot, int? RestitutionQuote = null);
internal sealed record TownView(int Revision, TownObjectiveView Objective, TownJobView[] Jobs, TownSiteView[] Sites, CampaignStatus Campaign, SavedValeLife Life, ValeFateView Fate);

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

    bool WagonCanSupplyRope => !town.WagonFreed && TownWorkBlock(WagonSite) == null;

    bool DispatchDue => town.DispatchRecovered && !town.DispatchReturned;

    internal bool CanUseTownSite(int site) => site is (FateShrineSite or LivingMarketSite) || CanUseCombatTrainingSite(site) || CanUseLifeSite(site) || site switch
    {
        NoticeSite => !town.Briefed || DispatchDue || HasWestbankRecord,
        DispatchSite => !town.DispatchRecovered,
        LampSite => !town.LandingLit,
        WaystationSite => Bell && !town.WaystationReached,
        WagonSite => !town.WagonFreed,
        FloodPostSite or WatchwordSite => CanUseSentinelSite(site),
        _ => CanUseCampaignSite(site),
    };

    string TownWorkBlock(int site) => site switch
    {
        NoticeSite when DispatchDue && inventory.RoomFor((int)Item.Stone) < 1 => "Make space for the stone chock before collecting the dispatch reward.",
        LampSite when !town.LandingLit && Timber == 0 => "The marker is dark. Bring one timber to brace the post. Dry rushes are stowed under it.",
        LampSite when !town.LandingLit && inventory.RoomFor((int)Item.Reeds) < 2 => "Make room in your pack for two bundles of dry rushes.",
        WagonSite when !town.WagonFreed && Count(Item.Stone) < 2 => $"The wheel is wedged in the rut. Bring two stones for chocks ({Count(Item.Stone)}/2 in your pack). The carters will give you a spare rope.",
        WagonSite when !town.WagonFreed && inventory.RoomFor((int)Item.Rope) < 1 => "Make room in your pack for the carters’ spare rope.",
        _ => null,
    };

    string TownSiteDetail(int site) => TownWorkBlock(site) ?? (site switch
    {
        NoticeSite when DispatchDue => "Hang the recovered dispatch where the waystation runners can find it.",
        NoticeSite when town.Briefed && HasWestbankRecord => WestbankJusticeDetail,
        NoticeSite when town.Briefed => "The flood broke the span. The grain teams are waiting for the far-bank bell.",
        NoticeSite => "Mara has posted the flood damage and work the grain teams need before the road can open.",
        DispatchSite when town.DispatchRecovered => "The dispatch is off the wet bank.",
        DispatchSite => "A waxed satchel caught on the south track. The address is still legible.",
        LampSite when town.LandingLit => "The mooring light marks the safe landing for incoming boats.",
        LampSite => "Brace the post with one timber. Two bundles of dry rushes are stowed under it.",
        WagonSite when town.WagonFreed && town.WagonGrainDay >= 0 =>
            "The wheel is free. The carters will set aside two measures of salvaged grain for Merrit’s next morning bake.",
        WagonSite when town.WagonGrainUnloadedDay >= 0 => "The wheel is chocked. Merrit took the salvaged sack to the oven.",
        WagonSite when town.WagonFreed => "The wheel is chocked and the load can move again.",
        WagonSite => "Spend two stone to chock the wheel. The carters will give you a spare rope for the span.",
        WaystationSite when town.WaystationReached => "The crossing report is entered in the road ledger.",
        WaystationSite when !Bell => "Report here once the grain teams hear the far-bank bell.",
        WaystationSite => "Report the crossing and find out why the village bell has gone dry.",
        FloodPostSite when WatchwordLearned => "The waters fall, Sir Aldric. The bell is rung, the carts are sworn.",
        FloodPostSite => "Read the old ferrymen’s flood oath. The name Sir Aldric Fen is still legible.",
        WatchwordSite when SentinelReleased => "Sir Aldric laid down his watch.",
        WatchwordSite when WatchwordRoll > 0 => HasFordProof ? "Present the river dispatch and evidence that the crossing is safe." : FordProofDetail,
        WatchwordSite => "Speak the old formula from the shelter of the rail.",
        _ => "",
    });

    TownSiteView TownSite(int site)
    {
        if (site == FateShrineSite) return FateShrineView();
        if (site == LivingMarketSite)
        {
            var stall = Vale.Sites[site];
            return new(site, stall.Id, stall.Name, stall.X, stall.Z, "Browse the stall",
                "See today’s goods and trade timber for bread or herbs.", true, "market");
        }
        if (site >= IntakeSite) return LifeSiteView(CampaignSiteView(site));
        var point = Vale.Sites[site];
        var (action, slot) = site switch
        {
            NoticeSite when DispatchDue => ("Hang the dispatch", "sign"),
            NoticeSite when town.Briefed && HasWestbankRecord => (WestbankJusticeAction, "journal"),
            NoticeSite => ("Read the notice", "sign"),
            DispatchSite => ("Recover the satchel", "crate"),
            LampSite => ("Relight the marker", "lantern"),
            WagonSite => ("Free the wagon", "wagon"),
            FloodPostSite => ("Read the flood post", "inspect"),
            WatchwordSite => (WatchwordRoll == 0 ? "Call the watchword · History DC 14" : "Show proof of safe passage", "talk"),
            _ => ("Report the crossing open", "sign"),
        };

        return LifeSiteView(CombatTrainingSiteView(new(site, point.Id, point.Name, point.X, point.Z, action,
            TownSiteDetail(site), CanUseTownSite(site), slot,
            site == NoticeSite && !DispatchDue && town.Briefed ? WestbankRestitutionQuote : null)));
    }

    public string ReadTown()
    {
        int site = ObjectiveSite;
        var source = site is 0 or 1 ? OpeningGatherSource(site) : null;
        var objective = new TownObjectiveView(site, Objective, site switch
        {
            NoticeSite when Built && !Bell => "Take the sealed dispatch to the Westbank notice board. Aldric needs it entered on the crossing record.",
            DispatchSite when Built && !Bell => "Recover the sealed dispatch from the south track and return it to the Westbank notice board.",
            LampSite when Built && !Bell => $"{TownSiteDetail(LampSite)} The lit beacon and registered dispatch will satisfy Aldric.",
            WagonSite when Built && !Bell => "The dispatch is registered. Use both stones to free the wagon, then bring its record back to Aldric.",
            NoticeSite => "The notice by the Westbank track explains why the grain cannot reach Rillford.",
            0 when source != null => $"Harvest one timber from the {source.Name.ToLowerInvariant()}. " +
                (Rope ? "You already have the rope for the crossing." : "You’ll also need rope to lash the span."),
            0 => "West-bank timber sources are depleted. Wait for driftwood to wash ashore or for a fir to grow back.",
            1 when source == null => "Wait for the rushes to regrow, or bring two stones to free the wagon and earn a spare rope.",
            1 when town.WagonFreed => "Cut rushes along the south bank and braid them into another rope.",
            1 => "Cut rushes along the south bank for a rope. If you find two stones, you can free the wagon and earn a spare instead.",
            2 when FerryRopeJobExists => "Finish the rope work you already paid for. You can braid it wherever you stand.",
            2 => "Braid one bundle of rushes into rope for the crossing. You can work wherever you stand.",
            WagonSite => "You have both stones. Chock the wagon wheel and use the carters’ spare rope to lash the crossing.",
            3 => "You have the timber and rope. Take them to the posts on the west bank to lash the crossing.",
            4 when AwaitingCoda => BellNightView().Detail,
            FloodPostSite => "Aldric is a trained guard in mail. Read the flood post on this bank to learn how to release him from his oath.",
            WatchwordSite => TownSiteDetail(WatchwordSite),
            4 => "Ring the far-bank bell so the waiting teams know the road is safe.",
            WaystationSite when CurrentRoom == WaystationRoom => "Enter the bell and the repaired span in the road ledger on the central table.",
            WaystationSite when IsIndoors => "Follow the objective to leave this shelter and continue to the waystation ledger.",
            WaystationSite => "Enter the waystation and record the reopened crossing in its road ledger.",
            _ => site >= IntakeSite ? CampaignSiteDetail(site) : "The Assembly’s decision is recorded in the Waykeepers’ ledger.",
        }, !Built && site != NoticeSite ?
            [new("Timber", Math.Min(Timber, 1), 1), new("Braided rope", Rope ? 1 : 0, 1)] : null, site == 2 ? "rope" : null, site == WaystationSite && CurrentRoom != WaystationRoom ? WaystationRoom : null, source?.Id);
        TownJobView[] jobs =
        [
            new("lost-dispatch", "Watermarked dispatch", town.DispatchReturned ? "The recovered dispatch is on dry ground for the runner." :
                DispatchDue ? "Take the sealed dispatch back to the notice board." : "Look down the south track for the waystation runner’s lost satchel.",
                DispatchDue || town.DispatchReturned ? NoticeSite : DispatchSite, town.DispatchReturned ? "complete" : DispatchDue ? "active" : "available"),
            new("landing-marker", "A light for the ferries", TownSiteDetail(LampSite), LampSite, town.LandingLit ? "complete" : "available"),
            new("stalled-wagon", "A wheel in the mud", TownSiteDetail(WagonSite), WagonSite, town.WagonFreed ? "complete" : "available"),
            new("grain-road", "The grain road", town.WaystationReached ? "Your crossing report is entered. Rillford’s dry millrace needs attention." :
                Bell ? "Follow the road to Rillford waystation and report the bell." : "Repair the span, clear the road and ring the bell for the grain teams.",
                Bell ? WaystationSite : site, town.WaystationReached ? "complete" : Bell ? "active" : "waiting"),
        ];
        if (!Bell)
            jobs = [.. jobs, new("flood-watch", "The flood watch", Built && WatchwordRoll > 0 && SentinelBlocksPassage && !HasFordProof
                ? FordProofDetail : WatchwordLearned ? TownSiteDetail(WatchwordSite) : TownSiteDetail(FloodPostSite),
                Built ? FordObjectiveSite : FloodPostSite,
                SentinelReleased || Built && !SentinelBlocksPassage ? "complete" : WatchwordLearned ? "active" : "available")];
        jobs = [.. jobs, .. CampaignJobs(), .. CodaJobs(), .. WestbankJusticeJobs(), .. CombatTrainingJobs(), FateJob(),
            new("westbank-market", "Westbank market", "Buy a loaf or watch the town’s daily trade.", LivingMarketSite, "available")];
        var sites = Enumerable.Range(NoticeSite, Vale.Sites.Length - NoticeSite).Select(TownSite);
        if (AwaitingCoda) sites = sites.Prepend(BellNightView());
        return JsonSerializer.Serialize(new TownView(WorldRevision + CombatRevision, objective, jobs, sites.ToArray(),
            CampaignProgress(), CaptureValeLife(), FateStatus()),
            TownDisplayContext.Default.TownView);
    }

    void BeginTownSite(int site)
    {
        if (site >= IntakeSite) { BeginCampaignSite(site); return; }
        if (site == NoticeSite && !DispatchDue && !town.Briefed)
        {
            MarkTownBriefed();
            Say("story", "westbank-notice");
            return;
        }
        if (site == NoticeSite && !DispatchDue && ReadWestbankJusticeNotice()) return;
        if (!CanUseTownSite(site) || TownWorkBlock(site) != null)
        {
            Say("hint", TownSiteDetail(site));
            return;
        }
        StartWork(new(ActionKind.Site, site), Vale.Sites[site].At);
    }

    void CompleteTownSite(int site)
    {
        if (site >= IntakeSite) { CompleteCampaignSite(site); return; }
        if (!CanUseTownSite(site)) return;
        if (TownWorkBlock(site) is { } blocked)
        {
            Say("hint", blocked);
            return;
        }
        switch (site)
        {
            case NoticeSite when DispatchDue:
                MarkTownBriefed();
                town = town with { DispatchReturned = true };
                RecordFateDeed("dispatch-returned");
                Add(Item.Stone, 1);
                Say("story", "westbank-dispatch-return");
                break;
            case DispatchSite:
                town = town with { DispatchRecovered = true };
                Say("story", "westbank-dispatch-find");
                break;
            case LampSite:
                town = town with { LandingLit = true };
                RecordFateDeed("landing-lit");
                Add(Item.Wood, -1);
                Add(Item.Reeds, 2);
                Say("build", "");
                Say("story", "westbank-light");
                break;
            case WagonSite:
                town = town with { WagonFreed = true, WagonGrainDay = (int)(ResidentTimeHours / 24) + 1 };
                RecordFateDeed("wagon-freed");
                Add(Item.Stone, -2);
                Add(Item.Rope, 1);
                Say("build", "");
                Say("story", "westbank-wagon");
                break;
            case WaystationSite:
                town = town with { WaystationReached = true };
                Say("story", town.DispatchReturned ? "waystation-dispatch" : "waystation-report");
                break;
        }
        town = town with { Briefed = true };
        Changed();
    }
}
