using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal sealed partial class SoloJourney
{
    string WorkName(ActionOrder order) => order.Kind switch
    {
        "gather" => "Gathering " + SoloCatalog.DescribeItem(terrain.Get(order.Hex).Resource).Name.ToLowerInvariant(),
        "craft" => Recipe(order.Id).Name,
        "build" => "Building " + Plan(projects[order.Hex].Kind).Name.ToLowerInvariant(),
        "rest" or "caravan-rest" => "Resting",
        "caravan-fish" => "Fishing from the stern",
        "fish" => "Waiting for the line",
        "grade" => order.Id switch { "raise" => "Raising the ground", "lower" => "Removing soil", _ => "Leveling the ground" },
        _ => order.Kind,
    };

    int Capacity(int item) => item switch
    {
        Timber or Stone or Clay => 12, Copper => 10, Reeds => 10, Berries => 8, _ => 0,
    };

    string Profession(int resource) => resource switch
    {
        Timber => "woodcutting",
        Stone or Clay or Copper => "quarrying",
        _ => "foraging",
    };

    int ToolPower(int resource) => resource switch
    {
        Timber when pack.Count(CopperAxe) > 0 => 3,
        Timber when pack.Count(FlintAxe) > 0 => 2,
        Stone or Clay or Copper when pack.Count(CopperPick) > 0 => 3,
        Stone or Clay or Copper when pack.Count(FlintPick) > 0 => 2,
        Reeds or Berries when pack.Count(CopperSickle) > 0 => 3,
        _ => 1,
    };

    bool Nearby(HexCoordinates hex) => PlayerHex.DistanceTo(hex) <= 1;
    SoloProject OwnClaim() => projects.Values.FirstOrDefault(project => project.Kind == "claim");

    int Funded(SoloProject project)
    {
        var plan = Plan(project.Kind);
        return ProjectWork.FundedCap(project.Delivered.Sum(), plan.Inputs.Sum(x => x.Count), plan.Labor);
    }

    string Place(HexCoordinates hex, string id)
    {
        var plan = Plan(id);
        string failure = PlaceBlock(hex, plan);
        if (failure.Length > 0) return failure;
        projects.Add(hex, new(plan.Id, plan.Id, hex.X, hex.Z, new int[plan.Inputs.Length], 0));
        revision++;
        Announce(plan.Name + " staked. Bring materials to start work.");
        return "";
    }

    string PlaceBlock(HexCoordinates hex, SoloPlan plan)
    {
        if (plan == null) return "Choose a structure from the build menu.";
        if (PlayerHex.DistanceTo(hex) > 10) return "Walk nearer before staking the project.";
        if (LandOccupied(hex) || Tile(hex) is not { Biome: >= 2 and <= 6, Resource: 0 })
            return "The project needs a clear, dry hex.";
        if (plan.Id == "claim" && OwnClaim() != null) return "Your homestead already has a claim stake.";
        if (plan.ClaimRequired && !InsideClaim(hex)) return "Build within your completed claim.";
        if (plan.Id == "trail" && hex.ImmediateNeighbors().Any(neighbor =>
            Math.Abs(Tile(hex).Height - Tile(neighbor).Height) > SoloLandWorks.MaxGrade))
            return "Level the ground before setting gravel here.";
        return "";
    }

    string Start(ActionOrder order)
    {
        if (!Nearby(order.Hex)) return "Walk close enough to work.";
        return order.Kind switch
        {
            "use" => Use(order.Hex),
            "caravan-enter" or "caravan-inspect" or "discover" => StartVoyageOrder(order),
            "board" or "recover-boat" => VesselAction(order.Kind, order.Hex.X, order.Hex.Z, order.Id),
            "gather" => Gather(order),
            "craft" => Craft(order),
            "supply" => Supply(order.Hex),
            "build" => Build(order),
            "rest" => Rest(order),
            "grade" => StartGrade(order),
            "sow" => Sow(order.Hex),
            "harvest" => Harvest(order.Hex),
            _ => "That action is unavailable here.",
        };
    }

    string Use(HexCoordinates hex)
    {
        if (Starter(hex) is { } site)
        {
            station = new(site.Kind, site.Name, hex.X, hex.Z);
            if (site.Kind == "stash") EnsureStore(hex);
            if (site.Kind is "landing" or "waymark") return StartVoyageOrder(new("discover", hex, null));
            if (ResidentFor(site) is { } resident)
            {
                if (resident == "wren") crew.Discover("stranded-surveyor");
                return crew.Talk(resident, CrewAccess());
            }
            return "";
        }
        if (projects.TryGetValue(hex, out var project))
        {
            var plan = Plan(project.Kind);
            station = new(Complete(project) ? plan.Id : "project", plan.Name, hex.X, hex.Z);
            if (station.Kind == "storehouse") EnsureStore(hex);
            return "";
        }
        if (Resource(hex, terrain.Get(hex).Resource) > 0) return Gather(new("gather", hex, null));
        return "There is nothing to use at that hex.";
    }

    ItemPockets EnsureStore(HexCoordinates hex)
    {
        if (!stores.TryGetValue(hex, out var storage)) stores[hex] = storage = new(StoreSize, StackLimits);
        return storage;
    }

    string Transfer(string kind, string id, int requested)
    {
        if (station?.Kind is not ("stash" or "storehouse") || !Nearby(new(station.Q, station.R))) return "Open a nearby storage chest.";
        if (!int.TryParse(id, out int item) || item <= 0 || item >= StackLimits.Length || requested <= 0)
            return "Choose a stack and quantity.";
        var store = EnsureStore(new(station.Q, station.R));
        var source = kind == "deposit" ? pack : store;
        var destination = kind == "deposit" ? store : pack;
        int amount = Math.Min(requested, source.Count(item));
        if (amount == 0) return "That stack is empty.";
        int moved = source.TransferTo(destination, item, amount);
        if (moved == 0) return "There is no room for that stack.";
        Announce($"{(kind == "deposit" ? "Stowed" : "Took")} {moved} {SoloCatalog.DescribeItem(item).Name.ToLowerInvariant()}.");
        return "";
    }

    string Gather(ActionOrder order)
    {
        int resource = Resource(order.Hex, terrain.Get(order.Hex).Resource);
        if (resource <= 0) return resource < 0 ? "This deposit is recovering." : "There is nothing to gather here.";
        if (resource == Copper && ToolPower(resource) < 2) return "Bring a flint pick or better to work the copper.";
        if (pack.RoomFor(resource) == 0) return "Your pack is full. Free a pocket or use a chest.";
        if (stamina < 4) return "Rest or eat before doing more work.";
        int power = ToolPower(resource);
        float duration = ProfessionWork.ExtractionDuration(resource == Copper ? 1.7f : 1.1f,
            1 + Math.Min(Level(Profession(resource)) - 1, 20) * .018f, 1 + (power - 1) * .18f);
        work.Start(order, clock, duration);
        return "";
    }

    string Craft(ActionOrder order)
    {
        var recipe = Recipe(order.Id);
        if (recipe == null) return "Choose a recipe.";
        bool galley = recipe.Station == "galley";
        if (galley ? !AtFixture("galley") : recipe.Station != "hand" && StationKind(order.Hex) != recipe.Station)
            return "Use the station named in the recipe.";
        if (Level(recipe.Skill) < recipe.Level) return $"Requires {SoloCatalog.SkillName(recipe.Skill)} level {recipe.Level}.";
        if (stamina < 3) return "Rest or eat before doing more work.";
        if (batch == null)
        {
            if (recipe.Output.Item == SoloCatalog.ReedPunt && OwnPunt()) return "Recover or use the reed punt you already have.";
            int count = Math.Clamp(order.Amount, 1, recipe.MaxBatch);
            if (recipe.Inputs.Any(input => pack.Count(input.Item) < input.Count * count)) return "You do not have the materials for that batch.";
            foreach (var input in recipe.Inputs) pack.Remove(input.Item, input.Count * count);
            batch = galley ? new(recipe.Id, 0, 0, count, 0) : new(recipe.Id, order.Hex.X, order.Hex.Z, count, 0);
        }
        else if (batch.Id != recipe.Id || recipe.Station != "hand" && !galley && (batch.Q != order.Hex.X || batch.R != order.Hex.Z))
            return "Finish or cancel your reserved batch first.";

        var craft = new ProgressiveCraft(batch.Count, batch.Progress);
        if (craft.Refundable(recipe.Strokes) == 0 && craft.Required(recipe.Strokes) <= craft.Progress + 1 &&
            pack.RoomFor(recipe.Output.Item) < recipe.Output.Count) return "Free enough pack space for the finished item.";
        string name = Starter(order.Hex)?.Name ?? (recipe.Station == "hand" ? null : Plan(recipe.Station)?.Name);
        if (!galley) station = recipe.Station == "hand" ? null : new(recipe.Station, name, order.Hex.X, order.Hex.Z);
        work.Start(order, clock, recipe.Seconds);
        return "";
    }

    string StationKind(HexCoordinates hex) => Starter(hex)?.Kind ??
        (projects.TryGetValue(hex, out var project) && Complete(project) ? project.Kind : null);

    string CancelCraft()
    {
        if (batch == null) return "";
        var recipe = Recipe(batch.Id);
        var craft = new ProgressiveCraft(batch.Count, batch.Progress);
        int refundable = craft.Refundable(recipe.Strokes);
        var probe = new ItemPockets(PackSize, StackLimits);
        Fill(probe, Contents(pack));
        foreach (var input in recipe.Inputs)
            if (input.Count * refundable != probe.AddPartial(input.Item, input.Count * refundable))
                return "Free pack space for the reserved materials before cancelling.";
        foreach (var input in recipe.Inputs) pack.AddPartial(input.Item, input.Count * refundable);
        if (work.Current is { Kind: "craft" }) work.Cancel();
        batch = null;
        Announce(refundable > 0 ? "Unworked materials returned." : "Batch ended. Completed items are kept.");
        return "";
    }

    string Supply(HexCoordinates hex)
    {
        if (!projects.TryGetValue(hex, out var project) || Complete(project)) return "Choose an unfinished project.";
        var plan = Plan(project.Kind);
        var delivered = (int[])project.Delivered.Clone();
        int accepted = 0;
        for (int i = 0; i < plan.Inputs.Length; i++)
        {
            var input = plan.Inputs[i];
            int count = Math.Min(pack.Count(input.Item), input.Count - delivered[i]);
            if (count <= 0) continue;
            pack.Remove(input.Item, count);
            delivered[i] += count;
            accepted += count;
        }
        if (accepted == 0) return "The project needs materials you are not carrying.";
        projects[hex] = project with { Delivered = delivered };
        station = new("project", plan.Name, hex.X, hex.Z);
        Announce($"Delivered {accepted} to {plan.Name.ToLowerInvariant()}.");
        return "";
    }

    string Build(ActionOrder order)
    {
        if (!projects.TryGetValue(order.Hex, out var project) || Complete(project)) return "Choose an unfinished project.";
        if (pack.Count(Mallet) == 0) return "Carve a wooden mallet before starting construction.";
        if (Funded(project) <= project.Labor) return "Deliver more supplies to fund the next stroke.";
        if (stamina < 3) return "Rest or eat before doing more work.";
        station = new("project", Plan(project.Kind).Name, order.Hex.X, order.Hex.Z);
        work.Start(order, clock, .78);
        return "";
    }

    string Rest(ActionOrder order)
    {
        if (StationKind(order.Hex) is not ("shelter" or "stakekeeper")) return "Rest at your shelter or the commons.";
        work.Start(order, clock, StationKind(order.Hex) == "shelter" ? 2.5 : 4);
        return "";
    }

    string Eat(int item)
    {
        if (item is not (Berries or TrailRations or SoloCatalog.CookedFish)) return "Choose food from your pack.";
        if (stamina >= MaxStamina - 1) return "You are already rested.";
        if (!pack.Remove(item, 1)) return "There is none in your pack.";
        stamina = Math.Min(MaxStamina, stamina + (item == Berries ? 12 : item == SoloCatalog.CookedFish ? 44 : 36));
        Announce(item == Berries ? "A handful of berries restores some stamina." :
            item == SoloCatalog.CookedFish ? "The hot fish restores your stamina." : "The rations restore your stamina.");
        return "";
    }

    string Sow(HexCoordinates hex)
    {
        if (!projects.TryGetValue(hex, out var plot) || plot.Kind != "plot" || !Complete(plot)) return "Finish a garden plot first.";
        if (plot.CropReady != 0) return plot.CropReady > clock ? "The berries are still ripening." : "Harvest this row before planting it again.";
        if (!pack.Remove(SeedPouch, 1)) return "Make a berry seed pouch to plant this row.";
        projects[hex] = plot with { CropReady = clock + 25 };
        station = new("plot", Plan("plot").Name, hex.X, hex.Z);
        Award("farming", 30);
        Announce("Planted a berry row. The berries ripen in 25 seconds.");
        return "";
    }

    string Harvest(HexCoordinates hex)
    {
        if (!projects.TryGetValue(hex, out var plot) || plot.Kind != "plot" || plot.CropReady <= 0 || plot.CropReady > clock)
            return "The garden row has no ripe berries.";
        if (pack.RoomFor(Berries) < 6) return "Make room for the ripe berries.";
        pack.AddPartial(Berries, 6);
        projects[hex] = plot with { CropReady = 0 };
        station = new("plot", Plan("plot").Name, hex.X, hex.Z);
        Award("farming", 70);
        Announce("Harvested six berries.");
        return "";
    }

    void Finish(ActionOrder order)
    {
        if (FinishVoyageWork(order)) return;
        bool galley = order.Kind == "craft" && Recipe(order.Id)?.Station == "galley";
        if (galley ? !AtFixture("galley") : !Nearby(order.Hex)) return;
        if (order.Kind == "gather")
        {
            int item = terrain.Get(order.Hex).Resource;
            int remaining = deposits.TryGetValue(order.Hex, out var state) ? state.Remaining : Capacity(item);
            int strike = ProfessionWork.Hits(remaining, ToolPower(item), 0, 1).Progress;
            int gathered = pack.AddPartial(item, strike);
            if (gathered == 0) return;
            remaining -= gathered;
            deposits[order.Hex] = new(order.Hex.X, order.Hex.Z, remaining, clock + (item == Timber ? 105 : 70));
            if (remaining == 0) revision++;
            stamina = Math.Max(0, stamina - 3.2f);
            Award(Profession(item), gathered * 16);
            Continue(order, Gather, $"{gathered} {SoloCatalog.DescribeItem(item).Name.ToLowerInvariant()} collected. Deposit empty.");
        }
        else if (order.Kind == "craft" && batch != null)
        {
            var recipe = Recipe(batch.Id);
            var before = new ProgressiveCraft(batch.Count, batch.Progress);
            var after = before.Advance(recipe.Strokes, 1);
            if (after.Completed(recipe.Strokes) > before.Completed(recipe.Strokes))
            {
                if (pack.RoomFor(recipe.Output.Item) < recipe.Output.Count) { Announce("Make room for the finished work, then resume."); return; }
                pack.AddPartial(recipe.Output.Item, recipe.Output.Count);
                Award(recipe.Skill, 48);
            }
            stamina = Math.Max(0, stamina - 1.65f);
            if (after.Finished(recipe.Strokes))
            {
                batch = null;
                Announce(recipe.Name + " finished.");
            }
            else
            {
                batch = batch with { Progress = after.Progress };
                Continue(order, Craft);
            }
        }
        else if (order.Kind == "build")
        {
            var project = projects[order.Hex];
            var after = project with { Labor = ProjectWork.Advance(project.Labor, Funded(project), 1) };
            projects[order.Hex] = after;
            stamina = Math.Max(0, stamina - 2.1f);
            Award(project.Kind is "kiln" or "trail" ? "masonry" : "woodworking", 35);
            if (Complete(after))
            {
                revision++;
                Use(order.Hex);
                Announce(Plan(after.Kind).Name + " completed.");
            }
            else Continue(order, Build);
        }
        else if (order.Kind == "fish") FinishFishing();
        else if (order.Kind == "grade") FinishGrade(order);
        else if (order.Kind == "rest")
        {
            stamina = MaxStamina;
            clock += 12;
            Announce("Rested. Your stamina is restored.");
        }
    }

    void Continue(ActionOrder order, Func<ActionOrder, string> again, string exhausted = null)
    {
        var error = again(order);
        if (error.Length > 0) Announce(exhausted != null && error.Contains("recovering", StringComparison.Ordinal) ? exhausted : error);
    }

    void RestoreSettlement(SoloSave data)
    {
        foreach (var stored in data.Projects ?? [])
        {
            if (stored == null || !ValidCoordinates(stored.Q, stored.R) || Plan(stored.Kind) is not { } plan) continue;
            var hex = new HexCoordinates(stored.Q, stored.R);
            if (Starter(hex) != null || terrain.Get(hex) is not { Biome: >= 2 and <= 6, Resource: 0 }) continue;
            if (plan.Id == "claim" && OwnClaim() != null) continue;
            var delivered = plan.Inputs.Select((item, index) => Math.Clamp(stored.Delivered?.ElementAtOrDefault(index) ?? 0, 0, item.Count)).ToArray();
            int funded = ProjectWork.FundedCap(delivered.Sum(), plan.Inputs.Sum(item => item.Count), plan.Labor);
            projects.TryAdd(hex, new(plan.Id, plan.Id, hex.X, hex.Z, delivered, Math.Clamp(stored.Labor, 0, funded),
                double.IsFinite(stored.CropReady) ? Math.Clamp(stored.CropReady, 0, clock + 25) : 0));
        }
        foreach (var stored in data.Stores ?? [])
        {
            if (stored == null || !ValidCoordinates(stored.Q, stored.R)) continue;
            var hex = new HexCoordinates(stored.Q, stored.R);
            if (StationKind(hex) is "stash" or "storehouse" && !stores.ContainsKey(hex)) Fill(EnsureStore(hex), stored.Items);
        }
        foreach (var deposit in data.Deposits ?? [])
        {
            if (deposit == null || !ValidCoordinates(deposit.Q, deposit.R) || !double.IsFinite(deposit.RecoverAt) ||
                deposit.RecoverAt <= clock && PlayerHex != new HexCoordinates(deposit.Q, deposit.R)) continue;
            var hex = new HexCoordinates(deposit.Q, deposit.R);
            int capacity = Capacity(terrain.Get(hex).Resource);
            if (deposit.Remaining >= 0 && deposit.Remaining < capacity)
                deposits.TryAdd(hex, deposit with { RecoverAt = Math.Min(clock + 105, deposit.RecoverAt) });
        }
        if (data.Batch is { Count: >= 1 and <= 10 } saved && Recipe(saved.Id) is { } recipe &&
            ValidCoordinates(saved.Q, saved.R) && (recipe.Station is "hand" or "galley" || StationKind(new(saved.Q, saved.R)) == recipe.Station) &&
            saved.Count <= recipe.MaxBatch && saved.Progress >= 0 && saved.Progress < recipe.Strokes * saved.Count) batch = saved;
    }
}
