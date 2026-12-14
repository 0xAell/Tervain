using System;
using System.Linq;

namespace Tervain;

internal sealed partial class SoloJourney
{
    static readonly HexCoordinates[] MarketLots =
    [
        new(-1, 4), new(-3, 3), new(0, 4), new(-3, 2), new(2, 1), new(-1, -4),
    ];

    void LocateMarket(HexCoordinates? saved = null)
    {
        // Older worlds get a free commons lot. Once picked, the location is saved with the merchant.
        bool Free(HexCoordinates lot) => !projects.ContainsKey(lot) && lot != PlayerHex &&
            terrain.Get(lot) is { Biome: >= 2 and <= 6, Resource: 0 } &&
            terrain.Sites.All(site => site.Q != lot.X || site.R != lot.Z);
        var lots = MarketLots.Concat(from r in Enumerable.Range(-7, 15)
            from q in Enumerable.Range(-7, 15) select new HexCoordinates(q, r));
        var marketLot = saved is { } location && Free(location) ? location : lots.Where(Free).Select(lot => (HexCoordinates?)lot).FirstOrDefault();
        sites = marketLot is { } available
            ? [.. terrain.Sites, new(SoloMarket.Id, SoloMarket.Kind, SoloMarket.Name, available.X, available.Z)]
            : terrain.Sites;
    }

    SoloWorkshopView Workshop()
    {
        if (station == null || SoloPassiveQueue.Capacity(station.Kind) == 0) return null;
        var at = new HexCoordinates(station.Q, station.R);
        var recipes = SoloCatalog.Recipes.Where(recipe => SoloPassiveQueue.Supports(station.Kind, recipe.Id))
            .Select(recipe => recipe.Id).ToArray();
        return new(passive.NextId, SoloPassiveQueue.Capacity(station.Kind), recipes, passive.View(at, clock));
    }

    string WorkshopAction(string kind, string id, int amount)
    {
        if (station == null || SoloPassiveQueue.Capacity(station.Kind) == 0 || !Nearby(new(station.Q, station.R)))
            return "Open the nearby workshop to manage its batches.";
        var at = new HexCoordinates(station.Q, station.R);
        if (kind == "queue-craft")
        {
            var separator = id?.LastIndexOf(':') ?? -1;
            if (separator <= 0 || !int.TryParse(id.AsSpan(separator + 1), out int expectedId) || expectedId < 1)
                return "Choose a recipe from the workshop.";
            var recipe = Recipe(id[..separator]);
            if (recipe == null || Level(recipe.Skill) < recipe.Level) return "You need more experience with that recipe.";
            var added = passive.Queue(pack, at, station.Kind, recipe, amount, clock, out _, expectedId);
            if (added == SoloPassiveResult.Accepted) Announce(recipe.Name + " is queued at the workshop.");
            return WorkshopFailure(added);
        }
        if (!int.TryParse(id, out int jobId) || jobId < 1) return "Choose a workshop batch.";
        if (kind == "cancel-passive") return WorkshopFailure(passive.Cancel(pack, at, jobId, clock));
        var job = passive.View(at, clock).FirstOrDefault(entry => entry.Id == jobId);
        var collected = passive.Collect(pack, at, jobId, clock, out var output);
        if (collected == SoloPassiveResult.Accepted)
        {
            Award(Recipe(job.Recipe).Skill, job.Count * 48);
            Announce($"Collected {output.Count} {SoloCatalog.DescribeItem(output.Item).Name.ToLowerInvariant()} from the workshop.");
        }
        return WorkshopFailure(collected);
    }

    static string WorkshopFailure(SoloPassiveResult result) => result switch
    {
        SoloPassiveResult.Accepted => "",
        SoloPassiveResult.Full => "The workshop has its full share of batches. Claim finished goods or cancel a job to make room.",
        SoloPassiveResult.MissingInputs => "Bring the workshop the full recipe materials.",
        SoloPassiveResult.PackFull => "Make room in your pack and try again.",
        SoloPassiveResult.NotReady => "The batch is still running.",
        SoloPassiveResult.AlreadyReady => "The batch is ready. Collect its finished goods.",
        SoloPassiveResult.MissingJob or SoloPassiveResult.StaleRequest => "The workshop changed. Check the current batches.",
        _ => "That recipe cannot run at this workshop.",
    };

    SoloContractAccess ContractAccess()
    {
        bool claimed = OwnClaim() is { } claim && Complete(claim);
        return new(claimed, claimed ? 1 : 0, caravan.HasRiverRig || boat.Cell.HasValue, market.CrownRoom);
    }

    string FillCommission(string id)
    {
        if (station?.Kind != "stakekeeper" || !Nearby(new(station.Q, station.R)))
            return "Speak with Elin at the commons to turn in a commission.";
        var result = contracts.Fill(pack, id, ContractAccess(), clock, market.CreditCrowns, out var receipt);
        if (result.Length > 0) return result;
        Award(receipt.Skill, receipt.Experience);
        Announce($"Fulfilled {receipt.Title}. Earned {receipt.Crowns} crowns.");
        return "";
    }

    string Trade(string method, string id, int amount)
    {
        if (station?.Kind != SoloMarket.Kind || !Nearby(new(station.Q, station.R)))
            return "Speak to Mara at the market to trade.";
        if (!int.TryParse(id, out int item) || amount <= 0) return "Choose a trade quantity.";
        string failure = method == "buy" ? market.Buy(pack, item, amount, clock) : market.Sell(pack, item, amount, clock);
        if (failure.Length == 0)
            Announce($"{(method == "buy" ? "Bought" : "Sold")} {amount} {SoloCatalog.DescribeItem(item).Name.ToLowerInvariant()}.");
        return failure;
    }
}
