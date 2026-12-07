using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;
using BitCraft;

namespace Tervain;

internal sealed record ItemAmount(string Id, string Name, int Count, bool Bound = false, int Recovery = 0, bool CanUse = false, int Healing = 0, string UseBlock = "");
internal sealed record RecipeView(string Id, string Name, string Kind, string Station, string Slot, ItemAmount[] Cost,
    bool CanMake, string Description, int MaxBatch, int Batch = 0, int Progress = 0, int WorkRequired = 0, string Block = "", bool Working = false, bool Approaching = false,
    string CancelBlock = "", bool CancelSpendsMaterials = false);
internal sealed record GatherView(int Id, string Slot, string Name, float X, float Z, int Remaining, int Capacity, float Reach, string Stage, int Yield, string Output, string Block);
internal sealed record PlacedView(int Id, string Slot, string Name, int Q, int R, float X, float Z, int Rotation, float Reach,
    ItemAmount[] Stored, bool Project, ItemAmount[] Cost, ItemAmount[] Delivered, int WorkDone, int WorkRequired, int WorkFunded, int WorkWithPack);
internal sealed record SkillView(string Id, string Name, int Level, int Xp, int Next);
internal sealed record WorldView(int Revision, GatherView[] Nodes, PlacedView[] Placements, ItemAmount[] Inventory, RecipeView[] Recipes, SkillView[] Skills);
public sealed record PlacementCheck(bool Ok, string Reason, int Q, int R, float X, float Z, int Rotation, string Slot);
public sealed record SavedStack(string Id, int Count);
public sealed record SavedNode(int Id, int Remaining, float RecoverIn,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool StumpCleared = false);
public sealed record SavedPlacement(int Id, string Recipe, int Q, int R, int Rotation, SavedStack[] Contents,
    bool Project = false, SavedStack[] Delivered = null, int WorkDone = 0);
public sealed record SavedSkill(string Id, int TotalXp);
public sealed record SavedWorld(SavedStack[] Inventory, SavedNode[] Harvest, SavedPlacement[] Placements,
    SavedSkill[] Skills = null, long SavedAt = 0, SavedLoot[] Loot = null);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(WorldView))]
[JsonSerializable(typeof(PlacementCheck))]
[JsonSerializable(typeof(LootView[]))]
internal partial class WorldDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int StackLimit = 999;
    const int PlacementLimit = 128;
    const float PlacementRange = 4.05f;
    const float PlacementReach = 1.65f;
    const float RecoveryTime = 95f;
    int walkGeometryRevision;

    enum Item { Wood, Reeds, Rope, Stone, Copper, Herb, Hatchet, Pickaxe, Sickle, Bread, Rabbit, Cloth, RoastRabbit, Dressing }
    enum CraftStation { Hand, Bench, Fire }
    enum Skill { Woodcutting, Harvesting, Mining }
    enum ActionKind { Site, Gather, Craft, Placed, Build, Uproot, Loot, Door, Room, ResidentGrapple, ManagePlacement, WestbankRestitution }
    readonly record struct WorkTarget(ActionKind Kind, int Id);
    readonly record struct Cost(Item Item, int Quantity);
    sealed record Recipe(string Id, string Name, string Slot, CraftStation Station, float Radius, Cost[] Cost, string Description, Item? Output = null, int ConstructionActions = 0)
    {
        public bool Places => Output is null;
        public int MaterialCount { get; } = Cost.Sum(material => material.Quantity);
    }
    sealed record Gathering(int Id, string Slot, string Name, Item Output, HexCoordinates Cell, int Capacity, float Radius, Item? Tool, bool NeedsTool)
    {
        public Vector2 At { get; } = Cell.Center();
        public float Reach => 1.65f + Radius * .22f;
        public int Remaining { get; set; } = Capacity;
        public float RecoverIn { get; set; }
        public bool IsFir => Slot == "pine";
        public bool HasStump => IsFir && Remaining == 0 && !StumpCleared;
        public bool StumpCleared { get; set; }
        public string Stage => !IsFir ? null : StumpCleared ? "cleared" : HasStump ? "stump" : "standing";
        public WorkTarget Work => new(HasStump ? ActionKind.Uproot : ActionKind.Gather, Id);
    }
    sealed record Structure(int Id, HexCoordinates Cell, int Rotation, Recipe Recipe)
    {
        public Vector2 At { get; } = Cell.Center();
        public ItemPockets Contents { get; } = NewPockets();
        public bool Project { get; set; }
        public ItemPockets Delivered { get; } = NewPockets();
        public int WorkDone { get; set; }
        // The render model fits inside a .89 m diagonal. The thin rail follows local X.
        readonly Vector2 rail = new(MathF.Cos(Rotation * MathF.PI / 3), -MathF.Sin(Rotation * MathF.PI / 3));
        public bool Blocks(Vector2 point)
        {
            if (Recipe.Id != "fence") return Touches(point, At, Recipe.Radius);
            var offset = point - At;
            var nearest = rail * Math.Clamp(Vector2.Dot(offset, rail), -.36f, .36f);
            return Vector2.DistanceSquared(offset, nearest) < .12f * .12f;
        }

        public int WorkFunded => FundedWork(0);
        public int FundedWork(int contribution) => ProjectWork.FundedCap(
            Recipe.Cost.Sum(cost => Delivered.Count((int)cost.Item)) + contribution,
            Recipe.MaterialCount, Recipe.ConstructionActions);
    }

    static readonly string[] ItemIds = ["wood", "reeds", "rope", "stone", "copper", "herb", "hatchet", "pickaxe", "sickle",
        "bread", "rabbit", "cloth", "roast-rabbit", "dressing"];
    static readonly string[] ItemNames = ["Timber", "Rushes", "Rope", "Stone", "Copper ore", "River herbs", "Stone hatchet", "Stone pickaxe", "Copper sickle",
        "Oat loaf", "Raw rabbit", "Woven cloth", "Roast rabbit", "Herbal dressing"];
    static readonly string[] SkillIds = ["woodcutting", "harvesting", "mining"];
    static readonly string[] SkillNames = ["Woodcutting", "Harvesting", "Mining"];
    static readonly Recipe[] Recipes =
    [
        new("rope", "Braid rope", "", CraftStation.Hand, 0, [new(Item.Reeds, 1)], "Bind a bundle of river rushes into rope.", Item.Rope),
        new("hatchet", "Stone hatchet", "", CraftStation.Bench, 0, [new(Item.Wood, 2), new(Item.Stone, 2), new(Item.Rope, 1)], "Gather two timber per cut.", Item.Hatchet),
        new("pickaxe", "Stone pickaxe", "", CraftStation.Bench, 0, [new(Item.Wood, 2), new(Item.Stone, 3), new(Item.Rope, 1)], "Gather more stone and work copper seams.", Item.Pickaxe),
        new("sickle", "Copper sickle", "", CraftStation.Bench, 0, [new(Item.Wood, 1), new(Item.Copper, 2), new(Item.Rope, 1)], "Gather two bundles of rushes or herbs per cut.", Item.Sickle),
        new("campfire", "Campfire", "campfire", CraftStation.Hand, .44f, [new(Item.Wood, 2), new(Item.Stone, 3)], "Rest or cook provisions over the fire.", ConstructionActions: 4),
        new("crate", "Supply crate", "crate", CraftStation.Hand, .44f, [new(Item.Wood, 3), new(Item.Rope, 1)], "Store supplies at your camp.", ConstructionActions: 4),
        new("fence", "Split-rail fence", "fence", CraftStation.Hand, .42f, [new(Item.Wood, 2)], "Mark a boundary with a solid fence.", ConstructionActions: 3),
        new("workbench", "Workbench", "bench", CraftStation.Hand, .48f, [new(Item.Wood, 4), new(Item.Stone, 2), new(Item.Rope, 1)], "Make tools from your own camp.", ConstructionActions: 5),
        new("roast-rabbit", "Roast rabbit", "", CraftStation.Fire, 0, [new(Item.Rabbit, 1)], "Cook a rabbit over a finished campfire.", Item.RoastRabbit),
        new("dressing", "Herbal dressing", "", CraftStation.Hand, 0, [new(Item.Cloth, 1), new(Item.Herb, 1)], "Bind crushed river herbs in a strip of cloth.", Item.Dressing),
    ];

    static readonly (string Slot, string Name, Item Output, int Capacity, float Radius, Item? Tool, bool NeedsTool)[] NodeSeeds =
    [
        ("pine", "Windfall fir", Item.Wood, 3, .38f, Item.Hatchet, false),
        ("timber", "Driftwood pile", Item.Wood, 3, .48f, Item.Hatchet, false),
        ("stone", "Loose schist", Item.Stone, 3, .52f, Item.Pickaxe, false),
        ("stone", "Loose schist", Item.Stone, 3, .52f, Item.Pickaxe, false),
        ("rush", "River rushes", Item.Reeds, 3, 0, Item.Sickle, false),
        ("rush", "River rushes", Item.Reeds, 3, 0, Item.Sickle, false),
        ("nettle", "River herbs", Item.Herb, 2, 0, Item.Sickle, false),
        ("pine", "Windfall fir", Item.Wood, 3, .38f, Item.Hatchet, false),
        ("copper", "Copper seam", Item.Copper, 3, .53f, Item.Pickaxe, true),
        ("pine", "Windfall fir", Item.Wood, 3, .38f, Item.Hatchet, false),
        ("timber", "Driftwood pile", Item.Wood, 3, .48f, Item.Hatchet, false),
        ("stone", "Loose schist", Item.Stone, 3, .52f, Item.Pickaxe, false),
        ("rush", "River rushes", Item.Reeds, 3, 0, Item.Sickle, false),
        ("nettle", "River herbs", Item.Herb, 2, 0, Item.Sickle, false),
        ("copper", "Copper seam", Item.Copper, 3, .53f, Item.Pickaxe, true),
        ("stone", "Loose schist", Item.Stone, 3, .52f, Item.Pickaxe, false),
    ];

    static Gathering[] NewNodes() => NodeSeeds.Select((seed, index) =>
        new Gathering(index + 1, seed.Slot, seed.Name, seed.Output, ValeScenery.NodeCells[index],
            seed.Capacity, seed.Radius, seed.Tool, seed.NeedsTool)).ToArray();

    static readonly int[] PocketItems = Enumerable.Range(0, ItemIds.Length).ToArray();
    static readonly int[] PocketLimits = PocketItems.Select(i => (Item)i switch
    {
        Item.Hatchet or Item.Pickaxe or Item.Sickle => 1,
        Item.Bread or Item.Rabbit or Item.Cloth or Item.RoastRabbit or Item.Dressing => 12,
        _ => StackLimit,
    }).ToArray();
    static ItemPockets NewPockets() => new(ItemIds.Length, PocketLimits, PocketItems);
    readonly ItemPockets inventory = NewPockets();
    readonly int[] experience = new int[SkillNames.Length];
    readonly Gathering[] gathering = NewNodes();
    readonly List<Structure> structures = [];
    readonly Dictionary<HexCoordinates, Structure> occupiedCells = [];
    int nextStructureId = 1;
    public int WorldRevision { get; private set; } = 1;

    int Count(Item item) => inventory.Count((int)item);
    bool Has(Cost[] materials) => materials.All(c => Count(c.Item) >= c.Quantity);
    void Add(Item item, int quantity)
    {
        if (quantity > 0) inventory.AddPartial((int)item, quantity);
        else if (quantity < 0) inventory.Remove((int)item, -quantity);
    }
    void Spend(Cost[] materials) { foreach (var c in materials) Add(c.Item, -c.Quantity); }
    void Changed()
    {
        Dirty = true;
        WorldRevision++;
    }

    static ItemAmount Amount(Item item, int count) => new(ItemIds[(int)item], ItemNames[(int)item], count);
    static ItemAmount[] Amounts(ItemPockets pockets) => PocketItems
        .Select(index => Amount((Item)index, pockets.Count(index))).Where(a => a.Count > 0).ToArray();
    static SavedStack[] Stacks(ItemPockets counts) => Amounts(counts).Select(a => new SavedStack(a.Id, a.Count)).ToArray();
    static bool CanStore(Cost[] materials, ItemPockets pockets) =>
        materials.All(c => pockets.RoomFor((int)c.Item) >= c.Quantity);
    static int RecipeId(string id) => Array.FindIndex(Recipes, recipe => recipe.Id == id);

    static Skill SkillFor(Item item) => item switch
    {
        Item.Wood => Skill.Woodcutting,
        Item.Reeds or Item.Herb => Skill.Harvesting,
        _ => Skill.Mining
    };
    static (int Level, int Xp, int Next) Rank(int total)
    {
        int level = 1, next = 12;
        while (total >= next)
        {
            total -= next;
            next = 12 + 7 * level;
            level++;
        }
        return (level, total, next);
    }
    SkillView SkillDisplay(Skill skill)
    {
        var (level, xp, next) = Rank(experience[(int)skill]);
        return new(SkillIds[(int)skill], SkillNames[(int)skill], level, xp, next);
    }
    string Award(Item item, int amount)
    {
        var skill = (int)SkillFor(item);
        var before = Rank(experience[skill]).Level;
        experience[skill] = Math.Min(50_000, experience[skill] + (item == Item.Copper ? 6 : 4) * amount);
        var after = Rank(experience[skill]).Level;
        return after > before ? " " + SkillNames[skill] + " level " + after + "." : "";
    }

    public string ReadWorld() => JsonSerializer.Serialize(new WorldView(
        WorldRevision,
        gathering.Select(n =>
        {
            string block = GatherBlock(n, n.Work);
            return new GatherView(n.Id, n.Slot, n.HasStump ? "Fir stump" : n.Name, n.At.X, n.At.Y,
                n.Remaining, n.Capacity, n.Reach, n.Stage, block == null ? GatherHits(n, n.Work).Progress : 0,
                ItemNames[(int)n.Output], block);
        }).ToArray(),
        structures.Select(s => new PlacedView(s.Id, s.Recipe.Slot, s.Recipe.Name, s.Cell.X, s.Cell.Z,
            s.At.X, s.At.Y, s.Rotation, PlacementReach, Amounts(s.Contents), s.Project,
            s.Project ? s.Recipe.Cost.Select(cost => Amount(cost.Item, cost.Quantity)).ToArray() : [],
            s.Project ? Amounts(s.Delivered) : [], s.WorkDone, s.Recipe.ConstructionActions,
            s.Project ? s.WorkFunded : s.Recipe.ConstructionActions,
            s.Project ? s.FundedWork(s.Recipe.Cost.Sum(cost => AvailableContribution(s, cost))) : s.Recipe.ConstructionActions)).ToArray(),
        Amounts(inventory).Select(amount =>
        {
            int recovery = RecoveryFrom((Item)Array.IndexOf(ItemIds, amount.Id));
            if (recovery == 0) return amount;
            string block = ProvisionBlock;
            return amount with
            {
                Recovery = recovery,
                CanUse = block.Length == 0,
                Healing = block.Length == 0 ? Math.Min(recovery, DndEncounter.PlayerMaxHp - Hp) : 0,
                UseBlock = block,
            };
        }).Concat(ResidentPropertyInventory()).ToArray(),
        Recipes.Select((r, index) =>
        {
            var job = CraftJobFor(index);
            string station = r.Station switch { CraftStation.Bench => "bench", CraftStation.Fire => "fire", _ => "hand" };
            var target = new WorkTarget(ActionKind.Craft, index);
            bool working = activeWork == target;
            bool approaching = QueuedCraftRecipe(arrivalAction) == index;
            string block = r.Places ? "" : CraftAvailability(r, job);
            return new RecipeView(r.Id, r.Name, r.Places ? "place" : "craft", station,
                r.Slot, r.Cost.Select(c => Amount(c.Item, c.Quantity)).ToArray(),
                r.Places ? structures.Count < PlacementLimit : block.Length == 0 && !working && !approaching,
                r.Description, job == null && block.Length == 0 ? CraftLimit(r) : 0, job?.Count ?? 0, job?.Progress ?? 0,
                job?.Required(CraftSteps(r)) ?? 0, block, working, approaching,
                job is { } paid ? CraftCancellationBlock(r, CraftCancellationReturns(r, paid)) : "",
                job is { } started && started.Progress % CraftSteps(r) != 0);
        }).ToArray(),
        Enum.GetValues<Skill>().Select(SkillDisplay).ToArray()),
        WorldDisplayContext.Default.WorldView);

    Gathering GetNode(int id) => gathering.FirstOrDefault(node => node.Id == id);
    Structure GetPlacement(int id) => structures.Find(structure => structure.Id == id);

    public int NearNode()
    {
        int id = -1;
        float nearest = float.PositiveInfinity;
        foreach (var node in gathering)
        {
            float distance = Vector2.DistanceSquared(Player, node.At);
            if (node.StumpCleared || distance >= nearest || !Vale.InReach(Player, node.At, node.Reach, Built, Blocks)) continue;
            nearest = distance;
            id = node.Id;
        }
        return id;
    }

    public int NearPlacement()
    {
        int id = -1;
        float nearest = float.PositiveInfinity;
        foreach (var placement in structures)
        {
            float distance = Vector2.DistanceSquared(Player, placement.At);
            if (distance >= nearest || !CanUse(placement)) continue;
            nearest = distance;
            id = placement.Id;
        }
        return id;
    }

    static bool Touches(Vector2 point, Vector2 center, float radius) =>
        Vector2.DistanceSquared(point, center) < radius * radius;

    bool Blocks(Vector2 point)
    {
        var cell = HexCoordinates.FromPosition(point);
        if (occupiedCells.TryGetValue(cell, out var objectAtCell) && objectAtCell.Blocks(point))
            return true;
        foreach (var n in gathering)
        {
            if (!n.StumpCleared && n.Radius > 0 && Touches(point, n.At, n.Radius))
                return true;
        }
        return false;
    }

    bool NearBench(bool includeClosedPublic = false) =>
        ((includeClosedPublic || PublicBenchOpen) &&
            Vale.InReach(Player, Vale.Sites[2].At, Vale.Sites[2].Reach + .02f, Built, Blocks)) ||
        structures.Any(s => !s.Project && s.Recipe.Id == "workbench" && CanUse(s));

    int openingGatherNode;

    IEnumerable<Gathering> OpeningGatherSources(int site)
    {
        var output = site == 0 ? Item.Wood : Item.Reeds;
        var landmark = Vale.Sites[site].At;
        return gathering.Where(node => node.Output == output && node.At.X < 0 && node.Remaining > 0)
            .OrderBy(node => node.Id != openingGatherNode)
            .ThenBy(node => Vector2.DistanceSquared(node.At, landmark));
    }

    Gathering OpeningGatherSource(int site) => OpeningGatherSources(site).FirstOrDefault();

    void VisitOpeningResource(int site)
    {
        var sources = OpeningGatherSources(site).ToArray();
        if (sources.Length == 0)
        {
            Say("hint", site == 0 ? "The west-bank timber sources are depleted."
                : "The west-bank rushes need time to regrow.");
            return;
        }
        if (GatherBlock(sources[0], sources[0].Work) is string block)
        {
            Say("hint", block);
            return;
        }
        foreach (var source in sources)
        {
            if (FreightAt(source.At)) continue;
            var target = source.Work;
            if (activeWork == target || arrivalAction == target) return;
            if (Vale.InReach(Player, source.At, source.Reach, Built, TravelBlocks))
            {
                Cancel();
                Begin(target);
            }
            else if (!RouteTo(target, nav.Approach(Player, source.At, source.Reach, Built, TravelBlocks))) continue;
            if (sources[0].Id != source.Id) WorldRevision++;
            openingGatherNode = source.Id;
            return;
        }
        Say("hint", "No route to the west-bank supplies. Move to open ground and try again.");
    }

    public void VisitNode(int id)
    {
        if (CombatLocked || IsIndoors || GetNode(id) is not Gathering { StumpCleared: false } node) return;
        QueueGather(node);
    }

    bool QueueGather(Gathering node)
    {
        var work = node.Work;
        if (GatherBlock(node, work) is string block)
        {
            Say("hint", block);
            return false;
        }
        if (activeWork != work && arrivalAction != work) Approach(work, node.At, node.Reach);
        return activeWork == work || arrivalAction == work;
    }

    public void VisitPlacement(int id, bool manage = false)
    {
        if (CombatLocked || IsIndoors) return;
        if (activeWork == new WorkTarget(ActionKind.Build, id)) return;
        var structure = GetPlacement(id);
        if (!manage && structure is { Project: false, Recipe.Id: "campfire" } &&
            CampfireRestBlock(id) is { Length: > 0 } block)
        {
            Say("hint", block);
            return;
        }
        if (structure != null) Approach(new(manage ? ActionKind.ManagePlacement : ActionKind.Placed, id), structure.At, PlacementReach);
    }

    public PlacementCheck CheckPlacement(string id, float x, float z, int rotation)
    {
        if (CombatLocked) return new(false, "Finish the encounter before building.", 0, 0, 0, 0, 0, "");
        if (IsIndoors) return new(false, "Go outside to stake a plan.", 0, 0, 0, 0, 0, "");
        int index = RecipeId(id);
        if (index < 0 || !Recipes[index].Places || !float.IsFinite(x) || !float.IsFinite(z)
            || MathF.Abs(x) > 23 || MathF.Abs(z) > 16)
            return new(false, "Select a building hex.", 0, 0, 0, 0, 0, "");
        var recipe = Recipes[index];
        var cell = HexCoordinates.FromPosition(new(x, z));
        var at = cell.Center();
        string reason = HexWorld.PlacementTerrainBlock(cell, Built);
        if (reason.Length == 0) reason = occupiedCells.ContainsKey(cell) ? "A structure or plan already occupies this hex."
            : gathering.Any(n => n.Cell == cell) ? "A resource occupies this hex."
            : !ValeScenery.HasVisualClearance(at, ValeScenery.StructureRadius) ? "Leave room around the trees and objects."
            : Vale.Track(at.X, at.Y) < FreightHalfWidth + ValeScenery.StructureRadius ? "Keep the road clear for wagons."
            : Touches(Player, at, .94f) ? "Stand clear of the hex."
            : !Touches(Player, at, PlacementRange + .01f) ? "Move closer to this hex."
            : !Vale.Segment(Player, at, Built, Blocks) ? "Reach this hex from open ground."
            : structures.Count >= PlacementLimit ? "Your settlement has reached its structure limit."
            : PlacementTrafficBlock(at);
        return new(reason.Length == 0, reason, cell.X, cell.Z, at.X, at.Y, ((rotation % 6) + 6) % 6, recipe.Slot);
    }

    public string PreviewPlacement(string id, float x, float z, int rotation) =>
        JsonSerializer.Serialize(CheckPlacement(id, x, z, rotation), WorldDisplayContext.Default.PlacementCheck);

    public bool Place(string id, float x, float z, int rotation)
    {
        var check = CheckPlacement(id, x, z, rotation);
        if (!check.Ok)
        {
            Say("hint", check.Reason);
            return false;
        }
        Cancel();
        var recipe = Recipes[RecipeId(id)];
        AddStructure(new(nextStructureId++, new(check.Q, check.R), check.Rotation, recipe) { Project = true });
        Changed();
        Say("place", recipe.Name + " planned. Bring supplies to the site.");
        return true;
    }

    void AddStructure(Structure structure)
    {
        structures.Add(structure);
        occupiedCells.Add(structure.Cell, structure);
        walkGeometryRevision++;
    }

    bool CanUse(Structure structure, float reach = PlacementReach) =>
        !IsIndoors && structure != null && Vale.InReach(Player, structure.At, reach + .02f, Built, Blocks);

    public bool CanUsePlacement(int id) => CanUse(GetPlacement(id));

    public int TransferSpace(int placementId, string itemId, bool toCrate)
    {
        var crate = GetPlacement(placementId);
        int item = Array.IndexOf(ItemIds, itemId);
        if (item < 0 || crate is not { Project: false, Recipe.Id: "crate" }) return 0;
        return (toCrate ? crate.Contents : inventory).RoomFor(item);
    }

    public bool Transfer(int placementId, string itemId, int count)
    {
        if (CombatLocked) return false;
        var crate = GetPlacement(placementId);
        int item = Array.IndexOf(ItemIds, itemId);
        if (crate?.Recipe.Id != "crate" || crate.Project || !CanUse(crate) || item < 0 || count == 0 || count > StackLimit || count < -StackLimit)
            return false;
        var source = count > 0 ? inventory : crate.Contents;
        var destination = count > 0 ? crate.Contents : inventory;
        int amount = source.TransferTo(destination, item, Math.Abs(count));
        if (amount == 0) return false;
        Changed();
        Say("store", amount + " × " + ItemNames[item] + (count > 0 ? " stored." : " taken."));
        return true;
    }

    static Cost[] RemovalRefund(Structure structure) => structure.Project
        ? structure.Recipe.Cost.Select(cost => new Cost(cost.Item, structure.Delivered.Count((int)cost.Item))).ToArray()
        : structure.Recipe.Cost;

    string RemovalBlock(Structure structure)
    {
        if (CombatLocked) return "Finish the encounter first.";
        if (structure == null) return "This structure is gone.";
        if (!CanUse(structure)) return structure.Project
            ? "Stand beside the plan to cancel it." : "Stand beside the structure to dismantle it.";
        if (PocketItems.Any(item => structure.Contents.Count(item) > 0)) return "Take everything out of the crate first.";
        var shortage = RemovalRefund(structure)
            .Select(cost => (Name: ItemNames[(int)cost.Item], Count: cost.Quantity - inventory.RoomFor((int)cost.Item)))
            .Where(cost => cost.Count > 0)
            .Select(cost => cost.Count + " × " + cost.Name);
        string needed = string.Join(", ", shortage);
        return needed.Length > 0 ? "Make room in your pack for " + needed + "." : "";
    }

    public string PlacementRemovalBlock(int id) => RemovalBlock(GetPlacement(id));

    public bool Remove(int placementId)
    {
        var structure = GetPlacement(placementId);
        string block = RemovalBlock(structure);
        if (block.Length > 0)
        {
            Say("hint", block);
            return false;
        }
        var refund = RemovalRefund(structure);
        Cancel();
        structures.Remove(structure);
        occupiedCells.Remove(structure.Cell);
        walkGeometryRevision++;
        foreach (var cost in refund) Add(cost.Item, cost.Quantity);
        Changed();
        string removal = structure.Project ? " plan cancelled." : " taken apart.";
        Say("build", structure.Recipe.Name + removal + (refund.Any(cost => cost.Quantity > 0) ? " Materials returned to your pack." : ""));
        return true;
    }

    void TickWorld(float dt)
    {
        foreach (var node in gathering)
        {
            if (node.Remaining != 0 || node.HasStump) continue;
            node.RecoverIn = Math.Max(0, node.RecoverIn - dt);
            if (node.RecoverIn > 0 || node.StumpCleared && !CanRegrowFir(node)) continue;
            node.Remaining = node.Capacity;
            if (node.StumpCleared) walkGeometryRevision++;
            node.StumpCleared = false;
            Changed();
        }
    }

    bool CanRegrowFir(Gathering node)
    {
        // Reserve the authored pad for regrowth, and wait out movement that accepted the open ground.
        float clearance = node.Radius + .25f;
        return !CombatLocked && Planned == 0 && (IsIndoors || !Touches(Player, node.At, clearance))
            && !residents.Any(resident => Touches(resident.Position, node.At, clearance));
    }

    string GatherBlock(Gathering node, WorkTarget target)
    {
        if (node.Work != target || node.Remaining == 0 && !node.HasStump)
            return node.Slot is "rush" or "nettle"
                ? "Cut back to the roots. Give the new shoots time to grow."
                : "This source is depleted. Check it again later.";
        if (node.NeedsTool && node.Tool is Item tool && Count(tool) == 0) return "Make a stone pickaxe at a workbench to mine this seam.";
        return inventory.RoomFor((int)node.Output) == 0 ? "Make room in your pack first." : null;
    }

    void StartGather(Gathering node, WorkTarget target)
    {
        string reason = GatherBlock(node, target);
        if (reason != null) { Say("hint", reason); return; }
        StartWork(target, node.At);
    }

    (int Progress, int ExperienceHits) GatherHits(Gathering node, WorkTarget target)
    {
        int toolPower = node.Tool is Item tool && Count(tool) > 0 ? 2 : 1;
        int available = Math.Min(target.Kind == ActionKind.Uproot ? 1 : node.Remaining, inventory.RoomFor((int)node.Output));
        return ProfessionWork.Hits(available, toolPower, 0, 1);
    }

    void Gather(Gathering node, WorkTarget target)
    {
        string reason = GatherBlock(node, target);
        if (reason != null) { Say("hint", reason); return; }
        bool uproot = target.Kind == ActionKind.Uproot;
        var hit = GatherHits(node, target);
        int amount = hit.Progress;
        if (amount <= 0) return;
        Add(node.Output, amount);
        if (uproot)
        {
            node.StumpCleared = true;
            walkGeometryRevision++;
        }
        else node.Remaining -= amount;
        if (node.Remaining == 0 && !node.HasStump) node.RecoverIn = RecoveryTime;
        string learned = Award(node.Output, hit.ExperienceHits);
        // BitCraft's extract handler uses produce_offspawn after depletion. The Vale's fir leaves a second work target.
        string reward = $"+{amount} {ItemNames[(int)node.Output]}";
        if (!uproot) Say("gather-contact", node.Id.ToString(System.Globalization.CultureInfo.InvariantCulture));
        if (uproot) Say("stump-pull", reward + " · Stump cleared" + learned);
        else if (node.HasStump) Say("tree-fall", reward + " · Fir felled" + learned);
        else Say(node.Output switch
        {
            Item.Wood => "wood",
            Item.Reeds => "rush",
            Item.Herb => "herb",
            Item.Stone => "stone",
            Item.Copper => "copper",
            _ => "craft"
        }, reward + learned);
        Changed();
    }

    void UseStructure(Structure structure, bool manage)
    {
        if (!manage)
        {
            if (structure.Project) { UseProject(structure); return; }
            if (structure.Recipe.Id == "campfire")
            {
                string block = ShortRestBlock();
                if (block.Length > 0) Say("hint", block);
                else StartWork(new(ActionKind.Placed, structure.Id), structure.At);
                return;
            }
            if (structure.Recipe.Id == "workbench") { Say("recipes", ""); return; }
        }
        Say("structure", structure.Id.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    int AvailableContribution(Structure structure, Cost cost) =>
        Math.Min(inventory.Count((int)cost.Item), cost.Quantity - structure.Delivered.Count((int)cost.Item));

    void UseProject(Structure structure)
    {
        if (structure.WorkDone < structure.WorkFunded)
        {
            StartWork(new(ActionKind.Build, structure.Id), structure.At);
            return;
        }

        // project_site_add_materials takes only what each outstanding recipe stack can accept.
        int contributed = 0;
        foreach (var cost in structure.Recipe.Cost)
        {
            int item = (int)cost.Item;
            int amount = AvailableContribution(structure, cost);
            if (amount > 0) contributed += inventory.TransferTo(structure.Delivered, item, amount);
        }

        if (contributed == 0) { Say("hint", "Bring the remaining supplies to this site."); return; }
        Changed();
        if (structure.WorkFunded > structure.WorkDone)
        {
            StartWork(new(ActionKind.Build, structure.Id), structure.At);
            Say("store", "Supplies delivered. Construction started.");
        }
        else Say("store", "Supplies delivered. Bring more to start the next stage.");
    }

    void CompleteConstruction(int id, double scheduledEnd)
    {
        var structure = GetPlacement(id);
        if (structure is not { Project: true } || !CanUse(structure)) return;
        int cap = structure.WorkFunded;
        int next = ProjectWork.Advance(structure.WorkDone, cap, 1);
        if (next == structure.WorkDone) return;
        structure.WorkDone = next;
        Say("build-contact", id.ToString(System.Globalization.CultureInfo.InvariantCulture));
        Changed();
        if (next == structure.Recipe.ConstructionActions)
        {
            structure.Project = false;
            structure.Delivered.Clear();
            Say("build", structure.Recipe.Name + " complete.");
        }
        else if (next < cap) StartWork(new(ActionKind.Build, id), structure.At, scheduledEnd);
        else
        {
            var missing = structure.Recipe.Cost
                .Select(cost => Amount(cost.Item, cost.Quantity - structure.Delivered.Count((int)cost.Item)))
                .Where(cost => cost.Count > 0)
                .Select(cost => cost.Count + " × " + cost.Name);
            Say("build", "Work saved. Still needed for the " + structure.Recipe.Name.ToLowerInvariant()
                + ": " + string.Join(", ", missing) + ".");
        }
    }

    SavedWorld SaveWorld() => new(Stacks(inventory),
        gathering.Where(n => n.Remaining != n.Capacity)
            .Select(n => new SavedNode(n.Id, n.Remaining, n.RecoverIn, n.StumpCleared)).ToArray(),
        structures.Select(s => new SavedPlacement(s.Id, s.Recipe.Id, s.Cell.X, s.Cell.Z, s.Rotation,
            Stacks(s.Contents), s.Project, s.Project ? Stacks(s.Delivered) : null, s.Project ? s.WorkDone : 0)).ToArray(),
        experience.Select((xp, i) => new SavedSkill(SkillIds[i], xp)).Where(s => s.TotalXp > 0).ToArray(),
        DateTimeOffset.UtcNow.ToUnixTimeSeconds(), SaveLoot());

    static void LoadStacks(SavedStack[] stacks, ItemPockets into, Cost[] accepted = null)
    {
        // Older saves store a count by item. The last entry wins if an ID appears twice.
        var counts = new int[ItemIds.Length];
        foreach (var stack in stacks ?? [])
        {
            if (stack == null) continue;
            int i = Array.IndexOf(ItemIds, stack.Id);
            if (i >= 0) counts[i] = Math.Clamp(stack.Count, 0, PocketLimits[i]);
        }
        if (accepted == null)
        {
            foreach (int item in PocketItems) into.AddPartial(item, counts[item]);
        }
        else foreach (var cost in accepted)
        {
            int item = (int)cost.Item;
            into.AddPartial(item, Math.Min(counts[item], cost.Quantity));
        }
    }

    void LoadWorld(SavedWorld saved)
    {
        LoadStacks(saved.Inventory, inventory);
        long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        float elapsed = saved.SavedAt > 0 && saved.SavedAt < now ? Math.Min(RecoveryTime, now - saved.SavedAt) : 0;
        foreach (var skill in saved.Skills ?? [])
        {
            if (skill == null) continue;
            int i = Array.IndexOf(SkillIds, skill.Id);
            if (i >= 0) experience[i] = Math.Clamp(skill.TotalXp, 0, 50_000);
        }
        foreach (var harvest in saved.Harvest ?? [])
        {
            if (harvest == null) continue;
            var node = GetNode(harvest.Id);
            if (node == null) continue;
            node.Remaining = Math.Clamp(harvest.Remaining, 0, node.Capacity);
            node.RecoverIn = float.IsFinite(harvest.RecoverIn) ? Math.Clamp(harvest.RecoverIn, 0, RecoveryTime) : 0;
            node.StumpCleared = node.IsFir && node.Remaining == 0 && harvest.StumpCleared;
            if (node.Remaining != 0 || node.HasStump) continue;
            node.RecoverIn = Math.Max(0, node.RecoverIn - elapsed);
            // A fir can only respawn after the player position has been restored.
            if (node.RecoverIn == 0 && !node.StumpCleared) node.Remaining = node.Capacity;
        }
        var ids = new HashSet<int>();
        var displaced = new List<(SavedPlacement Placement, Recipe Recipe, HexCoordinates OldCell)>();
        foreach (var loaded in saved.Placements ?? [])
        {
            if (structures.Count >= PlacementLimit) break;
            if (loaded == null || loaded.Id <= 0 || loaded.Id >= 100_000_000 || loaded.Q < -50 || loaded.Q > 50 || loaded.R < -40 || loaded.R > 40) continue;
            var cell = new HexCoordinates(loaded.Q, loaded.R);
            int i = RecipeId(loaded.Recipe);
            if (i < 0 || !Recipes[i].Places || !HexWorld.TryTile(cell, out var tile)
                || tile.Kind is HexGroundKind.Water or HexGroundKind.Bridge || !ids.Add(loaded.Id)) continue;
            if (CanRestoreAt(cell)) Restore(loaded, Recipes[i], cell);
            else displaced.Add((loaded, Recipes[i], cell));
        }
        // Preserve clear saved cells first so moving one old structure does not displace a second one.
        foreach (var (loaded, recipe, formerCell) in displaced)
        {
            if (structures.Count >= PlacementLimit) break;
            var former = formerCell.Center();
            var west = former.X < Vale.RiverX(former.Y);
            var cell = HexWorld.Cells.Where(tile => (tile.Center.X < Vale.RiverX(tile.Center.Y)) == west)
                .OrderBy(tile => Vector2.DistanceSquared(tile.Center, former))
                .Where(tile => CanRestoreAt(tile.Cell)).Select(tile => (HexCoordinates?)tile.Cell).FirstOrDefault();
            if (cell.HasValue) Restore(loaded, recipe, cell.Value);
        }

        bool CanRestoreAt(HexCoordinates cell) => HexWorld.CanPlace(cell, Built) && !occupiedCells.ContainsKey(cell)
            && ValeScenery.HasVisualClearance(cell.Center(), ValeScenery.StructureRadius);

        void Restore(SavedPlacement loaded, Recipe recipe, HexCoordinates cell)
        {
            var placed = new Structure(loaded.Id, cell, Math.Clamp(loaded.Rotation, 0, 5), recipe) { Project = loaded.Project };
            if (placed.Project)
            {
                LoadStacks(loaded.Delivered, placed.Delivered, recipe.Cost);
                placed.WorkDone = Math.Clamp(loaded.WorkDone, 0, Math.Min(placed.WorkFunded, recipe.ConstructionActions - 1));
            }
            else
            {
                placed.WorkDone = recipe.ConstructionActions;
                if (recipe.Id == "crate") LoadStacks(loaded.Contents, placed.Contents);
            }
            AddStructure(placed);
            nextStructureId = Math.Max(nextStructureId, loaded.Id + 1);
        }
    }
}
