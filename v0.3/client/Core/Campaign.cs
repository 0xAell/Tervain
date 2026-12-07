using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedExpedition(int CompletedStops = 0, string Decision = "");
public sealed record SavedCampaign(int Evidence = 0, int SluiceRoll = 0, string Allocation = "",
    int OarRing = 0, bool RoadOpen = false, SavedExpedition[] Expeditions = null, string Ending = "", int FreightFromDay = 0);

internal sealed record CampaignChoice(string Id, string Label, string Voice, string Requirement = "", string Consequence = "");
internal sealed record CampaignScene(int Site, string Title, string Voice, CampaignChoice[] Choices, string Evidence = "");
internal sealed record CampaignStatus(string Chapter, int Seals, string Allocation, string Ending, string EndingTitle,
    bool SentinelReleased, string[] Witnesses, string[] EvidenceNotes, bool ReadyForCouncil, string WaterDecision, string WaterShipments);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(CampaignScene))]
internal partial class CampaignSceneContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int IntakeSite = 14, SluiceSite = 15, PermitSite = 16, CouncilSite = 17, OarRingSite = 18, HillRoadSite = 19;
    const int IntakeEvidence = 1, SluiceEvidence = 2, PermitEvidence = 4, AllEvidence = 7;
    const int InvestigationModifier = 2, SluiceDc = 11;
    static readonly ExpeditionDecision[] WaterDecisions =
    [
        new("rillford", "Give the mill first draw", "council-rillford", 0,
            "Rillford can grind its grain. Darin’s crews wait for another draw and another payday."),
        new("quarry", "Give the quarry first draw", "council-quarry", 0,
            "Darin can finish the stone order. The mill stays still and the village stretches its rations."),
        new("rotation", "Sign a witnessed day-and-night rotation", "council-rotation", 0,
            "The mill draws by day and the quarry by night. Both must keep witnesses and share the shortage."),
    ];
    SavedCampaign campaign = new(Expeditions: NewExpeditions());

    static SavedExpedition[] NewExpeditions() => NeonExpeditions.Regions.Select(_ => new SavedExpedition()).ToArray();

    void LoadCampaign(SavedCampaign saved)
    {
        if (!town.WaystationReached || saved == null) return;
        int evidence = saved.Evidence & AllEvidence;
        string allocation = evidence == AllEvidence && WaterDecisions.Any(c => c.Id == saved.Allocation)
            ? saved.Allocation : "";
        bool road = allocation.Length > 0 && saved.RoadOpen;
        var trips = NewExpeditions();
        if (road && saved.Expeditions != null)
        {
            for (int i = 0; i < Math.Min(trips.Length, saved.Expeditions.Length); i++)
            {
                if (saved.Expeditions[i] is not { } entry) continue;
                var region = NeonExpeditions.Regions[i];
                bool decided = entry.CompletedStops == region.Stops.Length && region.Choices.Any(c => c.Id == entry.Decision);
                trips[i] = decided ? entry : new(Math.Clamp(entry.CompletedStops, 0, region.Stops.Length - 1));
            }
        }
        campaign = new(evidence, (evidence & SluiceEvidence) != 0 ? Math.Clamp(saved.SluiceRoll, 0, 20) : 0,
            allocation, Math.Clamp(saved.OarRing, 0, 2), road, trips);
        if (AssemblyReady && NeonExpeditions.Endings.Any(c => c.Id == saved.Ending) && EndingRequirement(saved.Ending) == "")
            campaign = campaign with { Ending = saved.Ending, FreightFromDay = Math.Clamp(saved.FreightFromDay, 0, 834) };
    }

    bool HasEvidence(int clue) => (campaign.Evidence & clue) == clue;
    bool CanReturnOarRing => campaign.OarRing == 1 &&
        SocialResident(5) is { Dead: false, Hostile: false, Assaulted: false };
    int OarRingDestination => CanReturnOarRing ? 5 : IntakeSite;
    int ExpeditionSeals => NeonExpeditions.Regions.Select((region, index) =>
        region.Stops.Take(campaign.Expeditions[index].CompletedStops).Sum(stop => stop.Seals)).Sum();
    bool AssemblyReady => campaign.RoadOpen &&
        campaign.Expeditions.All(trip => trip.Decision.Length > 0) && ExpeditionSeals == 5;

    int ExpeditionIndex(int site) => Array.FindIndex(NeonExpeditions.Regions,
        region => region.Stops.Any(stop => stop.Site == site));

    bool IsCurrentStop(int site, int region)
    {
        var stops = NeonExpeditions.Regions[region].Stops;
        int index = campaign.Expeditions[region].CompletedStops;
        return campaign.RoadOpen && index < stops.Length && stops[index].Site == site;
    }

    int CampaignObjectiveSite
    {
        get
        {
            if (!HasEvidence(IntakeEvidence)) return IntakeSite;
            if (!HasEvidence(SluiceEvidence)) return SluiceSite;
            if (!HasEvidence(PermitEvidence)) return PermitSite;
            if (campaign.Allocation == "") return CouncilSite;
            if (!campaign.RoadOpen) return HillRoadSite;
            int nextSite = -1, mostProgress = -1;
            for (int i = 0; i < NeonExpeditions.Regions.Length; i++)
            {
                int completed = campaign.Expeditions[i].CompletedStops;
                var stops = NeonExpeditions.Regions[i].Stops;
                if (completed >= stops.Length || completed <= mostProgress) continue;
                nextSite = stops[completed].Site;
                mostProgress = completed;
            }
            if (nextSite >= 0) return nextSite;
            return campaign.Ending == "" ? NeonExpeditions.Finale.Site : CodaObjectiveSite;
        }
    }

    static string DescribeWaterShipments(string allocation)
    {
        var (grain, stone) = WaterShipments(allocation);
        return $"Daily shipments · {grain} grain to the oven · {stone} quarry stone to market, space permitting.";
    }

    CampaignStatus CampaignProgress()
    {
        string chapter = !town.WaystationReached ? "The Reed Crossing" : campaign.Allocation == "" ? "The Dry Bell"
            : AssemblyReady ? "The Gathering of Witnesses" : "Three Waters, One Debt";
        string[] witnesses = NeonExpeditions.Regions.Select((region, index) =>
        {
            var decision = region.Choices.FirstOrDefault(choice => choice.Id == campaign.Expeditions[index].Decision);
            return decision == null ? $"{region.Name} · pending" : $"{region.Name} · {60 + decision.Standing}% standing";
        }).ToArray();
        var notes = new List<string>();
        if (HasEvidence(IntakeEvidence)) notes.Add("Spring intake · Edda found flood silt and admitted she missed the inspection.");
        if (HasEvidence(SluiceEvidence))
            notes.Add(campaign.SluiceRoll + InvestigationModifier >= SluiceDc
                ? "Cracked sluice · You found a fresh split in the support. The village side-channel draws from what remains."
                : "Cracked sluice · Ila’s chalk marks show where the flood cracked the support. The village cut takes more of the flow.");
        if (HasEvidence(PermitEvidence)) notes.Add("Quarry permit · Darin admits the crew worked past the permit date. Their pay depended on it.");
        var waterDecision = WaterDecisions.FirstOrDefault(choice => choice.Id == campaign.Allocation);
        return new(chapter, ExpeditionSeals, campaign.Allocation, campaign.Ending,
            NeonExpeditions.Endings.FirstOrDefault(choice => choice.Id == campaign.Ending)?.Label ?? "",
            SentinelReleased, witnesses, notes.ToArray(), HasEvidence(AllEvidence) && campaign.Allocation == "",
            waterDecision?.Label ?? "", waterDecision == null ? "" : DescribeWaterShipments(waterDecision.Id));
    }

    string CampaignObjectiveTitle(int site) => site switch
    {
        IntakeSite => "Ask Sister Edda about the dry intake",
        SluiceSite => "Examine the cracked sluice",
        PermitSite => "Read Darin’s quarry permit",
        CouncilSite => "Settle the Rillford water dispute",
        HillRoadSite => "Open the three roads",
        < 0 => CampaignProgress().EndingTitle,
        _ => ExpeditionStopAt(site)?.Action ?? "",
    };

    ExpeditionStop ExpeditionStopAt(int site) => site == NeonExpeditions.Finale.Site ? NeonExpeditions.Finale
        : NeonExpeditions.Regions.SelectMany(region => region.Stops).FirstOrDefault(stop => stop.Site == site);

    bool CanUseCampaignSite(int site)
    {
        if (!town.WaystationReached) return false;
        return site switch
        {
            IntakeSite => !HasEvidence(IntakeEvidence) || campaign.OarRing == 1 && !CanReturnOarRing,
            SluiceSite => !HasEvidence(SluiceEvidence),
            PermitSite => !HasEvidence(PermitEvidence),
            CouncilSite => HasEvidence(AllEvidence) && campaign.Allocation == "",
            OarRingSite => campaign.OarRing == 0,
            HillRoadSite => campaign.Allocation != "" && !campaign.RoadOpen,
            _ when site == NeonExpeditions.Finale.Site => AssemblyReady && campaign.Ending == "",
            _ => ExpeditionIndex(site) is var region && region >= 0 && IsCurrentStop(site, region),
        };
    }

    string CampaignSiteDetail(int site) => site switch
    {
        IntakeSite when campaign.OarRing == 1 && !CanReturnOarRing =>
            "Sister Edda can lay Halvar’s oar-ring beside the ferry register.",
        IntakeSite => "Rillford’s millrace is dry. Sister Edda is checking the spring intake.",
        SluiceSite => "Look for traces of the last flood, then compare the fracture with Mara’s side-channel.",
        PermitSite => "Darin’s dated permit can tell you how far the quarry was allowed to cut.",
        CouncilSite when !HasEvidence(AllEvidence) => "The council needs the intake, sluice, and quarry evidence.",
        CouncilSite => "Mara and the crews need a decision about who gets water. Hear the witnesses before setting the gate.",
        OarRingSite => "Something bronze caught in the willow roots when the sluice dropped. It has three ferry notches.",
        HillRoadSite => "The restored road carries people toward Alder Basin, Rimeward Heights and Saltward Expanse.",
        _ => ExpeditionStopAt(site)?.Objective ?? "",
    };

    TownSiteView CampaignSiteView(int site)
    {
        var point = Vale.Sites[site];
        var stop = ExpeditionStopAt(site);
        var (action, icon) = site switch
        {
            IntakeSite => ("Speak with Sister Edda", "talk"),
            SluiceSite => ("Inspect the sluice", "inspect"),
            PermitSite => ("Read the quarry permit", "journal"),
            CouncilSite => ("Call the water council", "talk"),
            OarRingSite => ("Recover Halvar’s ring", "inventory"),
            HillRoadSite => ("Read the road markers", "sign"),
            _ => (stop?.Action ?? "Inspect", stop?.Icon ?? "inspect"),
        };
        return new(site, point.Id, point.Name, point.X, point.Z, action, CampaignSiteDetail(site), CanUseCampaignSite(site), icon);
    }

    IEnumerable<TownJobView> CampaignJobs()
    {
        if (!town.WaystationReached) yield break;
        yield return new("dry-bell", "The Dry Bell", campaign.Allocation == "" ? CampaignSiteDetail(CampaignObjectiveSite)
            : "The mill and quarry have a recorded allocation.", campaign.Allocation == "" ? CampaignObjectiveSite : CouncilSite,
            campaign.Allocation == "" ? "active" : "complete");
        yield return new("halvar-ring", "Three knocks on the hull", campaign.OarRing switch
        {
            0 => "Search the willow roots below the ferry for Halvar’s oar-ring.",
            1 when CanReturnOarRing => "Bring the ring to Torren. The three notches are his brother’s.",
            1 => "Bring the ring to Sister Edda to keep with the ferry register.",
            _ => "Halvar’s three marks have a place at the ferry again.",
        }, campaign.OarRing == 0 ? OarRingSite : OarRingDestination,
            campaign.OarRing == 0 ? "available" : campaign.OarRing == 1 ? "active" : "complete");
        if (!campaign.RoadOpen) yield break;

        for (int i = 0; i < NeonExpeditions.Regions.Length; i++)
        {
            var region = NeonExpeditions.Regions[i];
            var progress = campaign.Expeditions[i];
            var stop = region.Stops[Math.Min(progress.CompletedStops, region.Stops.Length - 1)];
            TownSupplyView supply = null;
            if (progress.Decision == "" && stop.Cost > 0)
            {
                var packItem = (Item)Array.IndexOf(ItemIds, stop.Supply);
                supply = new(ItemNames[(int)packItem], Count(packItem), stop.Cost);
            }
            yield return new(region.Id, region.Name, progress.Decision == "" ? stop.Objective :
                $"The agreement is recorded at {stop.Name}.", stop.Site,
                progress.Decision != "" ? "complete" : progress.CompletedStops > 0 ? "active" : "available",
                Expedition: true, Supply: supply);
        }
        if (AssemblyReady)
            yield return new("assembly", "The Gathering of Witnesses",
                campaign.Ending == "" ? NeonExpeditions.Finale.Objective : CampaignProgress().EndingTitle,
                NeonExpeditions.Finale.Site, campaign.Ending == "" ? "active" : "complete", Expedition: true);
    }

    bool ReturnOarRing(int site)
    {
        if (campaign.OarRing != 1 || OarRingDestination != site) return false;
        campaign = campaign with { OarRing = 2 };
        if (site == 5)
        {
            SocialResident(5).Trust = Math.Clamp(SocialResident(5).Trust + 2, -5, 5);
            Say("story", "halvar-torren");
        }
        else Say("story", "halvar-register");
        Changed();
        return true;
    }

    void BeginCampaignSite(int site)
    {
        if (site == IntakeSite && ReturnOarRing(site)) return;
        if (!CanUseCampaignSite(site)) { Say("hint", CampaignSiteDetail(site)); return; }
        if (TalkAt(site) is { } scene)
        {
            Say("council", site.ToString());
            return;
        }

        var stop = ExpeditionStopAt(site);
        if (stop is { Cost: > 0 } && Count((Item)Array.IndexOf(ItemIds, stop.Supply)) < stop.Cost)
        {
            Say("hint", stop.Objective);
            return;
        }
        StartWork(new(ActionKind.Site, site), Vale.Sites[site].At);
    }

    void CompleteCampaignSite(int site)
    {
        if (!CanUseCampaignSite(site) || !CanReachSite(site)) return;
        string voice;
        switch (site)
        {
            case IntakeSite:
                campaign = campaign with { Evidence = campaign.Evidence | IntakeEvidence };
                voice = "dry-intake";
                break;
            case SluiceSite:
                int die = NextResidentDie(20);
                int total = die + InvestigationModifier;
                campaign = campaign with { Evidence = campaign.Evidence | SluiceEvidence, SluiceRoll = die };
                string result = total >= SluiceDc ? "You read the fresh fracture." : "Ila’s chalk marks identify the cracked support.";
                Say("hint", $"Investigation · d20 {die} + {InvestigationModifier} = {total} · DC {SluiceDc}. {result}");
                voice = total >= SluiceDc ? "dry-sluice-clear" : "dry-sluice-marked";
                break;
            case PermitSite:
                campaign = campaign with { Evidence = campaign.Evidence | PermitEvidence };
                voice = "dry-permit";
                break;
            case OarRingSite:
                campaign = campaign with { OarRing = 1 };
                voice = "halvar-ring";
                break;
            case HillRoadSite:
                campaign = campaign with { RoadOpen = true };
                voice = "hill-road-open";
                break;
            default:
                int region = ExpeditionIndex(site);
                if (region < 0 || !IsCurrentStop(site, region) || ExpeditionStopAt(site) is not { } stop) return;
                if (stop.Cost > 0)
                {
                    var item = (Item)Array.IndexOf(ItemIds, stop.Supply);
                    if (Count(item) < stop.Cost) return;
                    Add(item, -stop.Cost);
                }
                var progress = campaign.Expeditions[region];
                campaign.Expeditions[region] = progress with { CompletedStops = progress.CompletedStops + 1 };
                voice = stop.Voice;
                break;
        }
        Changed();
        Say("story", voice);
    }

    string EndingRequirement(string ending) => ending == "still-water" &&
        (campaign.Allocation != "rotation" || campaign.Expeditions.Any(trip => trip.Decision != "witness"))
        ? "Requires Rillford’s witnessed rotation and a witnessed charter in each region." : "";

    CampaignScene TalkAt(int site)
    {
        if (site == CouncilSite)
            return new(site, "The Dry Bell", "council-open", WaterDecisions.Select(choice =>
                new CampaignChoice(choice.Id, choice.Label, choice.Voice + "-choice",
                    Consequence: $"{choice.Consequence} {DescribeWaterShipments(choice.Id)}")).ToArray(),
                writings.Contains("mara-ledger-margin")
                    ? "Mara’s ledger puts a name beside each household waiting for flour."
                    : "");
        if (site == NeonExpeditions.Finale.Site)
            return new(site, "The Gathering of Witnesses", NeonExpeditions.Finale.Voice,
                NeonExpeditions.Endings.Select(choice => new CampaignChoice(choice.Id, choice.Label,
                    choice.Voice + "-choice", EndingRequirement(choice.Id), choice.Consequence)).ToArray());
        int region = ExpeditionIndex(site);
        if (region < 0 || NeonExpeditions.Regions[region].Stops[^1].Site != site) return null;
        var group = NeonExpeditions.Regions[region];
        return new(site, group.Name, group.Stops[^1].Voice,
            group.Choices.Select(choice => new CampaignChoice(choice.Id, choice.Label, choice.Voice + "-choice")).ToArray());
    }

    public string ReadCampaignScene(int site) =>
        JsonSerializer.Serialize(CanUseCampaignSite(site) && CanReachSite(site) && !CombatLocked ? TalkAt(site) : null,
            CampaignSceneContext.Default.CampaignScene);

    public bool ChooseCampaign(int site, string id)
    {
        if (CombatLocked || !CanUseCampaignSite(site) || !CanReachSite(site) ||
            TalkAt(site)?.Choices.FirstOrDefault(choice => choice.Id == id && choice.Requirement == "") == null) return false;
        string voice;
        if (site == CouncilSite)
        {
            AdvanceLivingVale();
            campaign = campaign with { Allocation = id };
            voice = WaterDecisions.First(choice => choice.Id == id).Voice;
        }
        else if (site == NeonExpeditions.Finale.Site)
        {
            AdvanceLivingVale();
            campaign = campaign with { Ending = id, FreightFromDay = LivingMinute / MinutesPerDay + 1 };
            RememberWriting("assembly-ledger");
            voice = NeonExpeditions.Endings.First(choice => choice.Id == id).Voice;
        }
        else
        {
            int region = ExpeditionIndex(site);
            var group = NeonExpeditions.Regions[region];
            campaign.Expeditions[region] = new(group.Stops.Length, id);
            voice = group.Choices.First(choice => choice.Id == id).Voice;
        }
        Changed();
        Say("story", voice);
        return true;
    }
}
