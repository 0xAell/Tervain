using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;
using BitCraft;

namespace Tervain;

internal sealed record SoloPlayer(float X, float Z, float Y, float Facing, float Speed, int Q, int R);
internal sealed record SoloWorkView(string Kind, string Name, int Q, int R, float Progress);
internal sealed record SoloProject(string Id, string Kind, int Q, int R, int[] Delivered, int Labor, double CropReady = 0);
internal sealed record SoloSiteView(string Id, string Kind, string Name, int Q, int R, string Stage,
    float Progress, int[] Delivered, int Labor, int Funded, bool HarvestReady, bool CropGrowing);
internal sealed record SoloSkillView(string Id, string Name, int Level, long Experience, long Next);
internal sealed record SoloStation(string Kind, string Name, int Q, int R);
internal sealed record SoloBatch(string Id, int Q, int R, int Count, int Progress);
internal sealed record SoloBatchView(string Id, int Q, int R, int Count, int Progress, int Required);
internal sealed record SoloDeposit(int Q, int R, int Remaining, double RecoverAt);
internal sealed record SoloStore(int Q, int R, SoloAmount[] Items);
internal sealed record SoloState(int Seed, SoloPlayer Player, SoloStarter[] Sites, SoloSiteView[] Placements,
    int[] Route, SoloWorkView Work, int TerrainRevision, SoloAmount[] Pack, SoloAmount[] Store,
    int PackUsed, int PackCapacity, int StoreUsed, int StoreCapacity, SoloStation Station, SoloBatchView Batch,
    SoloSkillView[] Skills, float Stamina, float Hour, int ClaimRadius, string Notice, int NoticeId, int Crowns, SoloMarketView Market,
    SoloWorkshopView Workshop, SoloPassiveStationView[] PassiveStations, SoloBoatView Boat,
    SoloCaravanView Caravan, SoloVoyageView Voyage, SoloCrewView Crew, SoloContractsView Contracts);
internal sealed record SoloSave(int Version, int Seed, float X, float Z, float Facing, double Clock, float Stamina,
    SoloAmount[] Pack, SoloProject[] Projects, SoloStore[] Stores, SoloDeposit[] Deposits, long[] Experience, SoloBatch Batch, SoloMarketSave Market = null, int? MarketQ = null, int? MarketR = null, SoloPassiveSave Passive = null, SoloLandEdit[] Land = null, SoloBoatSave Boat = null, float BoatFacing = 0, SoloCaravanSave Caravan = null,
    SoloCrewSave Crew = null, SoloRefit Refit = null, SoloContractsSave Contracts = null, SoloDeckSave Deck = null);
internal sealed record SoloRules(SoloItem[] Items, SoloRecipe[] Recipes, SoloPlan[] Plans);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(SoloSave))]
[JsonSerializable(typeof(SoloState))]
[JsonSerializable(typeof(SoloRules))]
internal partial class SoloJson : JsonSerializerContext;

internal sealed partial class SoloJourney
{
    const int PackSize = 16, StoreSize = 24, MaxRoute = 100, ChunkSize = 16;
    const int ClaimRadius = 10;
    const float MaxStamina = 100;
    const double DaySeconds = 360;
    static readonly long MaxExperience = SoloCatalog.ExperienceForLevel(SoloCatalog.MaxLevel);
    const int Timber = 1, Stone = 2, Reeds = 3, Clay = 4, Copper = 5, Berries = 6;
    const int Mallet = 8, FlintAxe = 9, FlintPick = 10, CopperAxe = 14, CopperPick = 15, SeedPouch = 16,
        TrailRations = 17, CopperSickle = 18;
    static readonly int[] StackLimits = Enumerable.Range(0, SoloCatalog.Items.Max(item => item.Id) + 1)
        .Select(id => Math.Max(1, SoloCatalog.DescribeItem(id).Stack)).ToArray();
    static readonly SoloRules Definitions = new(SoloCatalog.Items, SoloCatalog.Recipes, SoloCatalog.Plans);

    readonly record struct ActionOrder(string Kind, HexCoordinates Hex, string Id, int Amount = 1);
    readonly SoloTerrain terrain;
    SoloMarket market = new();
    SoloPassiveQueue passive = new();
    SoloLandWorks land = new();
    SoloBoat boat = new();
    float boatFacing;
    SoloStarter[] sites;
    readonly ItemPockets pack = new(PackSize, StackLimits);
    readonly Dictionary<HexCoordinates, ItemPockets> stores = [];
    readonly Dictionary<HexCoordinates, SoloProject> projects = [];
    readonly Dictionary<HexCoordinates, SoloDeposit> deposits = [];
    readonly long[] experience = new long[SoloCatalog.Skills.Length];
    readonly PathFinder<HexCoordinates>.PathFinderState search = new();
    readonly PlayerActionState<ActionOrder> work = new();
    readonly WasdDirection steering = new();
    List<HexCoordinates> route = [];
    List<Vector2> points = [];
    ActionOrder? pending;
    Vector2 position;
    float facing = MathF.PI, speed;
    float stamina = MaxStamina;
    double clock, nextRecovery;
    int revision, noticeId;
    string notice;
    SoloStation station;
    SoloBatch batch;

    internal int Seed { get; }

    internal SoloJourney(int seed) : this(seed, true) { }

    SoloJourney(int seed, bool populate)
    {
        Seed = seed;
        terrain = new(seed);
        crew = new(seed);
        contracts = new(seed);
        sites = terrain.Sites;
        if (populate)
        {
            LocateMarket();
            LocateVoyageSites();
        }
    }

    static bool ValidCoordinates(int q, int r) => q is >= -SoloTerrain.Radius and <= SoloTerrain.Radius &&
        r is >= -SoloTerrain.Radius and <= SoloTerrain.Radius && SoloTerrain.Valid(new(q, r));

    HexCoordinates PlayerHex => HexCoordinates.FromPosition(position);
    static SoloRecipe Recipe(string id) => SoloCatalog.Recipes.FirstOrDefault(recipe => recipe.Id == id);
    static SoloPlan Plan(string id) => SoloCatalog.Plans.FirstOrDefault(plan => plan.Id == id);
    SoloStarter Starter(HexCoordinates hex) => sites.FirstOrDefault(site => site.Q == hex.X && site.R == hex.Z);
    bool Complete(SoloProject project) => project.Labor >= Plan(project.Kind).Labor;

    int Level(string skill)
    {
        int index = Array.IndexOf(SoloCatalog.Skills, skill);
        return index < 0 ? 1 : SoloCatalog.LevelForExperience(experience[index]);
    }

    void Award(string skill, int points)
    {
        int index = Array.IndexOf(SoloCatalog.Skills, skill);
        if (index < 0) return;
        int before = Level(skill);
        experience[index] = Math.Min(MaxExperience, experience[index] + points);
        if (Level(skill) > before) Announce($"{SoloCatalog.SkillName(skill)} reached level {Level(skill)}.");
    }

    void Announce(string line)
    {
        notice = line;
        noticeId++;
    }

    static SoloAmount[] Contents(ItemPockets pockets) => SoloCatalog.Items.Select(item => new SoloAmount(item.Id, pockets.Count(item.Id)))
        .Where(item => item.Count > 0).ToArray();

    static int Used(ItemPockets pockets, int capacity) =>
        Enumerable.Range(0, capacity).Count(index => pockets.PocketAt(index).Count > 0);

    int Resource(HexCoordinates hex, int original) =>
        original != 0 && deposits.TryGetValue(hex, out var state) && state.Remaining == 0 ? -original : original;

    SoloTile Tile(HexCoordinates hex)
    {
        var tile = terrain.Get(hex);
        return tile with { Height = tile.Height + land.HeightDelta(hex) };
    }

    bool Ground(HexCoordinates hex) => Tile(hex).Biome is >= 1 and <= 6;
    bool Paved(HexCoordinates hex) => projects.TryGetValue(hex, out var project) && project.Kind == "trail" && Complete(project);

    bool Walkable(HexCoordinates hex) => boat.Aboard ? SafeWater(hex) : WalkableGround(hex);

    bool WalkableGround(HexCoordinates hex)
    {
        if (boat.Cell == hex || caravan.Cell == hex) return false;
        var tile = terrain.Get(hex);
        if (tile.Biome is < 1 or > 6) return false;
        if (projects.TryGetValue(hex, out var project)) return project.Kind is "claim" or "plot" or "trail";
        if (Starter(hex) is { Kind: not "landing" }) return false;
        return Resource(hex, tile.Resource) is not (Timber or Stone or Copper);
    }

    internal SoloState View()
    {
        var hex = PlayerHex;
        var ground = Tile(hex);
        var active = work.Current;
        var inventory = station?.Kind is "stash" or "storehouse" ? stores.GetValueOrDefault(new(station.Q, station.R)) : null;
        return new(Seed, new(position.X, position.Y, Math.Max(0, ground.Height), facing, speed, hex.X, hex.Z),
            sites, projects.Values.Select(SiteView).ToArray(),
            route.Skip(Math.Max(0, route.IndexOf(hex))).SelectMany(cell => new[] { cell.X, cell.Z }).ToArray(),
            active is { } order ? new(order.Kind, WorkName(order), order.Hex.X, order.Hex.Z, work.Progress(clock)) : null,
            revision, Contents(pack), inventory == null ? [] : Contents(inventory), Used(pack, PackSize), PackSize,
            inventory == null ? 0 : Used(inventory, StoreSize), inventory == null ? 0 : StoreSize, station,
            batch is not { } craft ? null : new(craft.Id, craft.Q, craft.R, craft.Count, craft.Progress, craft.Count * Recipe(craft.Id).Strokes),
            SoloCatalog.Skills.Select((skill, index) =>
            {
                int level = Level(skill);
                return new SoloSkillView(skill, SoloCatalog.SkillName(skill), level, experience[index], SoloCatalog.ExperienceForLevel(level + 1));
            }).ToArray(), stamina, (float)((8 + clock / DaySeconds * 24) % 24), ClaimRadius, notice, noticeId, market.Crowns,
            station?.Kind == SoloMarket.Kind ? market.View(pack, clock) : null, Workshop(), passive.Stations(clock), BoatView(),
            caravan.View(clock), VoyageView(), crew.View(CrewAccess()),
            station?.Kind == "stakekeeper" ? contracts.View(pack, ContractAccess(), clock) : null);
    }

    SoloSiteView SiteView(SoloProject project)
    {
        var plan = Plan(project.Kind);
        bool done = Complete(project);
        return new(project.Id, project.Kind, plan.Name, project.Q, project.R, done ? "complete" : "project",
            (float)project.Labor / plan.Labor, project.Delivered, project.Labor, Funded(project),
            project.CropReady > 0 && project.CropReady <= clock, project.CropReady > clock);
    }

    internal static string Rules() => JsonSerializer.Serialize(Definitions, SoloJson.Default.SoloRules);

    internal double[] Chunk(int cq, int cr)
    {
        int boundary = SoloTerrain.Radius / ChunkSize + 2;
        if (cq < -boundary || cq > boundary || cr < -boundary || cr > boundary) return [];
        var cells = new double[ChunkSize * ChunkSize * 3];
        int at = 0;
        for (int dr = 0; dr < ChunkSize; dr++)
        for (int dq = 0; dq < ChunkSize; dq++)
        {
            var hex = new HexCoordinates(cq * ChunkSize + dq, cr * ChunkSize + dr);
            var tile = Tile(hex);
            cells[at++] = tile.Height;
            cells[at++] = tile.Biome;
            cells[at++] = Resource(hex, tile.Resource);
        }
        return cells;
    }

    internal string Command(string kind, int q, int r, string id, int amount)
    {
        if (kind == "close") { station = null; crew.Close(); return ""; }
        if (kind == "stop")
        {
            Interrupt();
            if (caravan.Aboard)
            {
                deckRoute.Clear();
                pendingFixture = null;
            }
            return "";
        }
        if (kind == "fill-order") return FillCommission(id);
        if (IsVoyageAction(kind)) return VoyageAction(kind, q, r, id, amount);
        if (caravan.Aboard && kind == "craft" && Recipe(id)?.Station == "galley")
        {
            if (station?.Kind != "galley" || !AtFixture("galley")) return "Use the galley inside the caravan.";
            work.Cancel();
            return Craft(new("craft", PlayerHex, id, amount));
        }
        if (caravan.Aboard && kind is not ("cancel-craft" or "eat")) return "Use the deck, helm, or chart while aboard.";
        if (kind == "cancel-craft") return CancelCraft();
        if (kind == "eat") return Eat(amount);
        if (kind is "launch" or "board" or "disembark" or "recover-boat" or "fish")
            return VesselAction(kind, q, r, id);
        if (boat.Aboard && kind != "move") return "Go ashore to use that.";
        if (kind is "deposit" or "withdraw") return Transfer(kind, id, amount);
        if (kind is "buy" or "sell") return Trade(kind, id, amount);
        if (kind is "queue-craft" or "collect-craft" or "cancel-passive") return WorkshopAction(kind, id, amount);
        if (!ValidCoordinates(q, r)) return "That hex is outside the survey.";
        var hex = new HexCoordinates(q, r);
        if (kind == "place") return Place(hex, id);
        if (kind == "craft" && Recipe(id)?.Station == "hand")
        {
            Interrupt();
            return Start(new("craft", PlayerHex, id, amount));
        }
        if (kind is not ("move" or "use" or "gather" or "craft" or "supply" or "build" or "sow" or "harvest" or "rest" or "grade"))
            return "That action is unavailable.";
        var order = new ActionOrder(kind, hex, id, amount);
        if (kind != "move" && PlayerHex.DistanceTo(hex) <= 1)
        {
            Interrupt();
            return Start(order);
        }
        if (kind == "move" && PlayerHex == hex) { Interrupt(); return ""; }
        return Approach(order);
    }

    string Approach(ActionOrder order)
    {
        var from = PlayerHex;
        if (order.Hex.DistanceTo(from) > MaxRoute) return "Choose a nearer destination.";
        var goals = order.Kind == "move" ? [order.Hex] :
            order.Hex.ImmediateNeighbors().Where(cell => order.Kind is "board" or "recover-boat"
                ? LandingEdge(cell, order.Hex) : Walkable(cell)).OrderBy(cell => cell.DistanceTo(from)).ToArray();
        foreach (var goal in goals)
        {
            if (!Walkable(goal)) continue;
            search.Reset();
            var found = PathFinder<HexCoordinates>.ShortestPathToTarget(from, goal, cell => cell.DistanceTo(goal) * .72f,
                Edges, cell => cell != goal, search, 8000, returnPathToClosestNode: false);
            if (found == null) continue;
            Interrupt();
            route = found;
            var centers = new List<Vector2>(found.Count + 1) { position };
            centers.AddRange(found.Skip(1).Select(cell => cell.Center()));
            points = PathCorners.CutCorners(centers, SegmentClear, SegmentClear);
            if (points.Count > 0) points.RemoveAt(0);
            pending = order.Kind == "move" ? null : order;
            return "";
        }
        return order.Kind == "move" ? "There is no clear path to that hex." : "There is no clear approach.";
    }

    IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates from)
    {
        var before = Tile(from);
        foreach (var hex in from.ImmediateNeighbors())
        {
            if (!Walkable(hex)) continue;
            var tile = Tile(hex);
            float grade = Math.Abs(tile.Height - before.Height);
            yield return new() { Value = hex, Distance = boat.Aboard ? 1 + (tile.Biome == 1 ? .18f : 0) :
                (Paved(hex) ? .72f : tile.Biome == 1 ? 2.2f : 1) + grade * 1.4f };
        }
    }

    bool SegmentClear(Vector2 left, Vector2 right)
    {
        int samples = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(left, right) / .16f));
        var startingHex = HexCoordinates.FromPosition(left);
        for (int i = 1; i <= samples; i++)
        {
            var hex = HexCoordinates.FromPosition(Vector2.Lerp(left, right, (float)i / samples));
            if (hex != startingHex && !Walkable(hex)) return false;
        }
        return true;
    }

    void Interrupt()
    {
        route = [];
        points = [];
        pending = null;
        work.Cancel();
        station = null;
        crew.Close();
    }

    internal void Tick(float dt, float x, float z)
    {
        if (!float.IsFinite(dt) || !float.IsFinite(x) || !float.IsFinite(z) || dt <= 0) return;
        var input = new Vector2(Math.Clamp(x, -1, 1), Math.Clamp(z, -1, 1));
        if (input.LengthSquared() > 1) input = Vector2.Normalize(input);
        dt = Math.Min(dt, .15f);
        int steps = (int)MathF.Ceiling(dt * 60);
        for (int i = 0; i < steps; i++) Step(dt / steps, input);
        market.Advance(clock);
        if (clock < nextRecovery) return;
        nextRecovery = clock + 1;
        foreach (var hex in deposits.Where(entry => entry.Value.RecoverAt <= clock).Select(entry => entry.Key).ToArray())
        {
            if (hex == PlayerHex) continue;
            if (deposits[hex].Remaining == 0) revision++;
            deposits.Remove(hex);
        }
    }

    void Step(float dt, Vector2 input)
    {
        clock += dt;
        AdvanceVoyage(dt, input);
        if (caravan.Aboard)
        {
            speed = 0;
            if (work.Current is { } deckWork && work.Due(clock) && work.TryConsume(deckWork, clock)) Finish(deckWork);
            if (!work.Current.HasValue) stamina = Math.Min(MaxStamina, stamina + dt * 1.25f);
            return;
        }
        var previous = position;
        float pace = boat.Aboard ? (Tile(PlayerHex).Biome == 1 ? 3.55f : 4.65f) :
            Paved(PlayerHex) ? 4.05f : Tile(PlayerHex).Biome == 1 ? 1.86f : 3.45f;
        if (input.LengthSquared() > .002f)
        {
            if (points.Count > 0 || pending.HasValue || work.Current.HasValue || station != null) Interrupt();
            var move = steering.Steer(input, dt) * pace * dt;
            if (!TryStep(move) && !TryStep(new(move.X, 0))) TryStep(new(0, move.Y));
        }
        else
        {
            steering.Reset();
            if (points.Count > 0)
            {
                var target = points[0];
                var delta = target - position;
                float travel = pace * dt;
                if (!TryStep(delta.LengthSquared() <= travel * travel ? delta : Vector2.Normalize(delta) * travel)) Interrupt();
                else if (position == target) points.RemoveAt(0);
            }
            if (points.Count == 0)
            {
                route.Clear();
                if (pending is { } order)
                {
                    pending = null;
                    var block = Start(order);
                    if (block.Length > 0) Announce(block);
                }
            }
        }
        var change = position - previous;
        speed = change.Length() / dt;
        if (speed > .01f)
        {
            facing = MathF.Atan2(change.X, change.Y);
            if (boat.Aboard) boatFacing = facing;
        }
        if (work.Current is { } active && work.Due(clock) && work.TryConsume(active, clock)) Finish(active);
        if (!work.Current.HasValue) stamina = Math.Min(MaxStamina, stamina + dt * (speed < .1f ? 1.9f : .35f));
    }

    internal void AdvanceOffline(double seconds)
    {
        if (!double.IsFinite(seconds) || seconds <= 0) return;
        clock += Math.Min(seconds, 8 * 60 * 60);
        market.Advance(clock);
        passive.Stations(clock);
        AdvanceVoyage(0, Vector2.Zero);
    }

    bool TryStep(Vector2 change)
    {
        var next = position + change;
        if (!SegmentClear(position, next)) return false;
        if (boat.Aboard && !boat.TrySail(HexCoordinates.FromPosition(next), SafeWater)) return false;
        position = next;
        return true;
    }

    internal string Save()
    {
        var vendor = sites.FirstOrDefault(site => site.Id == SoloMarket.Id);
        var data = new SoloSave(1, Seed, position.X, position.Y, facing, clock, stamina, Contents(pack),
            projects.Values.ToArray(), stores.Select(entry => new SoloStore(entry.Key.X, entry.Key.Z, Contents(entry.Value))).ToArray(),
            deposits.Values.ToArray(), experience, batch, market.Save(clock), vendor?.Q, vendor?.R, passive.Save(), land.Save(), boat.Save(), boatFacing,
            caravan.Save(), crew.Save(), refit, contracts.Save(clock), SaveDeck());
        return JsonSerializer.Serialize(data, SoloJson.Default.SoloSave);
    }

    internal static SoloJourney Load(string json)
    {
        if (string.IsNullOrEmpty(json) || json.Length > 2_000_000) return null;
        try
        {
            var data = JsonSerializer.Deserialize(json, SoloJson.Default.SoloSave);
            if (data is not { Version: 1 } || !float.IsFinite(data.X) || !float.IsFinite(data.Z) || !float.IsFinite(data.Facing) ||
                !float.IsFinite(data.Stamina) || !double.IsFinite(data.Clock) || data.Clock < 0 ||
                Math.Abs(data.X) > SoloTerrain.Radius * 2 || Math.Abs(data.Z) > SoloTerrain.Radius * 2) return null;
            var game = new SoloJourney(data.Seed, false)
            {
                position = new(data.X, data.Z), facing = data.Facing, clock = data.Clock,
                stamina = Math.Clamp(data.Stamina, 0, MaxStamina),
            };
            bool onShip = data.Caravan is { Aboard: true, Mode: "ship" };
            if (!float.IsFinite(data.BoatFacing) || data.Boat?.Aboard == true && data.Caravan?.Aboard == true ||
                (onShip ? !game.VoyageWater(game.PlayerHex) : data.Boat?.Aboard == true ?
                    !game.SafeWater(game.PlayerHex) : !game.Ground(game.PlayerHex))) return null;
            Fill(game.pack, data.Pack);
            game.boat = SoloBoat.Load(data.Boat, game.pack, game.PlayerHex, game.SafeWater);
            if (game.boat == null) return null;
            game.boatFacing = data.BoatFacing;
            if (data.Experience != null)
                for (int i = 0; i < Math.Min(data.Experience.Length, game.experience.Length); i++)
                    game.experience[i] = Math.Clamp(data.Experience[i], 0, MaxExperience);
            game.sites = game.terrain.Sites;
            game.land = SoloLandWorks.Load(data.Land, game.terrain.Get);
            if (game.land == null) return null;
            game.RestoreSettlement(data);
            game.LocateMarket(data.MarketQ is int marketQ && data.MarketR is int marketR && ValidCoordinates(marketQ, marketR) ?
                new HexCoordinates(marketQ, marketR) : null);
            game.LocateVoyageSites();
            game.caravan = SoloCaravan.Load(data.Caravan, game.clock, StackLimits, game.VoyageEdge);
            game.crew = SoloCrew.Load(data.Crew, data.Seed);
            game.contracts = SoloContracts.Load(data.Contracts, data.Seed, game.clock);
            if (game.caravan == null || game.crew == null || game.caravan.Cell is { } carrier &&
                (!game.VoyageEdge(game.caravan.Mode, carrier, carrier) ||
                game.caravan.Aboard && carrier != game.PlayerHex)) return null;
            game.RestoreDeck(data.Deck);
            if (data.Refit is { } savedRefit && !game.caravan.Travelling && game.caravan.IsBuilt &&
                game.NearbyLanding()?.Id == savedRefit.Landing && double.IsFinite(savedRefit.EndsAt) &&
                savedRefit.EndsAt >= game.clock && savedRefit.EndsAt <= game.clock + 8 &&
                savedRefit.Mode == (game.caravan.Mode == "land" ? "ship" : "land"))
                game.refit = savedRefit;
            game.market = SoloMarket.Load(data.Market, game.clock);
            game.passive = SoloPassiveQueue.Load(data.Passive, game.clock, game.StationKind);
            return game.passive == null ? null : game;
        }
        catch (JsonException) { return null; }
    }

    static void Fill(ItemPockets pockets, SoloAmount[] saved)
    {
        foreach (var item in saved ?? [])
            if (item.Item > 0 && item.Item < StackLimits.Length)
                pockets.AddPartial(item.Item, item.Count);
    }
}
