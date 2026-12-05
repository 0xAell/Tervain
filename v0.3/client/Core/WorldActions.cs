using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

internal sealed record ItemAmount(string Id, string Name, int Count, bool Bound = false);
internal sealed record RecipeView(string Id, string Name, string Kind, string Station, string Slot, ItemAmount[] Cost,
    bool CanMake, string Description, int MaxBatch);
internal sealed record GatherView(int Id, string Slot, string Name, float X, float Z, int Remaining, int Capacity, float Reach);
internal sealed record PlacedView(int Id, string Slot, string Name, int Q, int R, float X, float Z, int Rotation, float Reach,
    ItemAmount[] Stored, bool Project, ItemAmount[] Cost, ItemAmount[] Delivered);
internal sealed record SkillView(string Id, string Name, int Level, int Xp, int Next);
internal sealed record WorldView(int Revision, GatherView[] Nodes, PlacedView[] Placements, ItemAmount[] Inventory, RecipeView[] Recipes, SkillView[] Skills);
public sealed record PlacementCheck(bool Ok, string Reason, int Q, int R, float X, float Z, int Rotation, string Slot);
public sealed record SavedStack(string Id, int Count);
public sealed record SavedNode(int Id, int Remaining, float RecoverIn);
public sealed record SavedPlacement(int Id, string Recipe, int Q, int R, int Rotation, SavedStack[] Contents,
    bool Project = false, SavedStack[] Delivered = null);
public sealed record SavedSkill(string Id, int TotalXp);
public sealed record SavedWorld(SavedStack[] Inventory, SavedNode[] Harvest, SavedPlacement[] Placements, SavedSkill[] Skills = null, long SavedAt = 0);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(WorldView))]
[JsonSerializable(typeof(PlacementCheck))]
internal partial class WorldDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int StackLimit = 999;
    const int PlacementLimit = 128;
    const float PlacementRange = 4.05f;
    const float PlacementReach = 1.65f;
    const float RecoveryTime = 95f;

    enum Item { Wood, Reeds, Rope, Stone, Copper, Herb, Hatchet, Pickaxe, Sickle }
    enum Skill { Woodcutting, Harvesting, Mining }
    enum ActionKind { Site, Gather, Craft, Placed, Build }
    readonly record struct WorkTarget(ActionKind Kind, int Id);
    readonly record struct Cost(Item Item, int Quantity);
    sealed record Recipe(string Id, string Name, string Slot, bool Bench, float Radius, Cost[] Cost, string Description, Item? Output = null)
    {
        public bool Places => Output is null;
    }
    sealed record Gathering(int Id, string Slot, string Name, Item Output, HexCoordinates Cell, int Capacity, float Radius, Item? Tool, bool NeedsTool)
    {
        public Vector2 At { get; } = Cell.Center();
        public float Reach => 1.65f + Radius * .22f;
        public int Remaining { get; set; } = Capacity;
        public float RecoverIn { get; set; }
    }
    sealed record Structure(int Id, HexCoordinates Cell, int Rotation, Recipe Recipe)
    {
        public Vector2 At { get; } = Cell.Center();
        public int[] Contents { get; } = new int[ItemNames.Length];
        public bool Project { get; set; }
        public int[] Delivered { get; } = new int[ItemNames.Length];
        public bool Ready => Recipe.Cost.All(cost => Delivered[(int)cost.Item] >= cost.Quantity);
    }

    static readonly string[] ItemIds = ["wood", "reeds", "rope", "stone", "copper", "herb", "hatchet", "pickaxe", "sickle"];
    static readonly string[] ItemNames = ["Timber", "Rushes", "Rope", "Stone", "Copper ore", "River herbs", "Stone hatchet", "Stone pickaxe", "Copper sickle"];
    static readonly string[] SkillIds = ["woodcutting", "harvesting", "mining"];
    static readonly string[] SkillNames = ["Woodcutting", "Harvesting", "Mining"];
    static readonly Recipe[] Recipes =
    [
        new("rope", "Braid rope", "", false, 0, [new(Item.Reeds, 1)], "Bind a bundle of river rushes into rope.", Item.Rope),
        new("hatchet", "Stone hatchet", "", true, 0, [new(Item.Wood, 2), new(Item.Stone, 2), new(Item.Rope, 1)], "Gather two timber per cut.", Item.Hatchet),
        new("pickaxe", "Stone pickaxe", "", true, 0, [new(Item.Wood, 2), new(Item.Stone, 3), new(Item.Rope, 1)], "Gather more stone and work copper seams.", Item.Pickaxe),
        new("sickle", "Copper sickle", "", true, 0, [new(Item.Wood, 1), new(Item.Copper, 2), new(Item.Rope, 1)], "Gather two bundles of rushes or herbs per cut.", Item.Sickle),
        new("campfire", "Campfire", "campfire", false, .44f, [new(Item.Wood, 2), new(Item.Stone, 3)], "Rest here to recover health."),
        new("crate", "Supply crate", "crate", false, .44f, [new(Item.Wood, 3), new(Item.Rope, 1)], "Store supplies at your camp."),
        new("fence", "Split-rail fence", "fence", false, .42f, [new(Item.Wood, 2)], "Mark a boundary with a solid fence."),
        new("workbench", "Workbench", "bench", false, .48f, [new(Item.Wood, 4), new(Item.Stone, 2), new(Item.Rope, 1)], "Make tools from your own camp."),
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

    readonly int[] inventory = new int[ItemNames.Length];
    readonly int[] experience = new int[SkillNames.Length];
    readonly Gathering[] gathering = NewNodes();
    readonly List<Structure> structures = [];
    readonly Dictionary<HexCoordinates, Structure> occupiedCells = [];
    int nextStructureId = 1;
    public int WorldRevision { get; private set; } = 1;

    int Count(Item item) => inventory[(int)item];
    bool Has(Cost[] materials) => materials.All(c => Count(c.Item) >= c.Quantity);
    void Add(Item item, int quantity) => inventory[(int)item] += quantity;
    void Spend(Cost[] materials) { foreach (var c in materials) Add(c.Item, -c.Quantity); }
    void Changed()
    {
        Dirty = true;
        WorldRevision++;
    }

    static ItemAmount Amount(Item item, int count) => new(ItemIds[(int)item], ItemNames[(int)item], count);
    static ItemAmount[] Amounts(int[] counts) => counts.Select((count, index) => Amount((Item)index, count)).Where(a => a.Count > 0).ToArray();
    static SavedStack[] Stacks(int[] counts) => Amounts(counts).Select(a => new SavedStack(a.Id, a.Count)).ToArray();
    static bool CanStore(Cost[] materials, int[] counts) =>
        materials.All(c => counts[(int)c.Item] <= StackLimit - c.Quantity);
    bool CanCraft(Recipe recipe) => Has(recipe.Cost)
        && (recipe.Output is not Item output || Count(output) < (output >= Item.Hatchet ? 1 : StackLimit));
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
        gathering.Select(n => new GatherView(n.Id, n.Slot, n.Name, n.At.X, n.At.Y, n.Remaining, n.Capacity, n.Reach)).ToArray(),
        structures.Select(s => new PlacedView(s.Id, s.Recipe.Slot, s.Recipe.Name, s.Cell.X, s.Cell.Z,
            s.At.X, s.At.Y, s.Rotation, PlacementReach, Amounts(s.Contents), s.Project,
            s.Project ? s.Recipe.Cost.Select(cost => Amount(cost.Item, cost.Quantity)).ToArray() : [],
            s.Project ? Amounts(s.Delivered) : [])).ToArray(),
        Amounts(inventory).Concat(ResidentPropertyInventory()).ToArray(),
        Recipes.Select(r => new RecipeView(r.Id, r.Name, r.Places ? "place" : "craft", r.Bench ? "bench" : "hand",
            r.Slot, r.Cost.Select(c => Amount(c.Item, c.Quantity)).ToArray(),
            r.Places ? structures.Count < PlacementLimit : CanCraft(r), r.Description, CraftLimit(r))).ToArray(),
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
            if (distance >= nearest || !Vale.InReach(Player, node.At, node.Reach, Built, Blocks)) continue;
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
        if (occupiedCells.TryGetValue(cell, out var objectAtCell) && Touches(point, objectAtCell.At, objectAtCell.Recipe.Radius))
            return true;
        foreach (var n in gathering)
        {
            // A depleted tree leaves a stump with the same collision footprint.
            if (n.Radius > 0 && Touches(point, n.At, n.Radius))
                return true;
        }
        return false;
    }

    bool NearBench() => Vale.InReach(Player, Vale.Sites[2].At, Vale.Sites[2].Reach + .02f, Built, Blocks)
        || structures.Any(s => !s.Project && s.Recipe.Id == "workbench" && CanUse(s));

    public void VisitNode(int id)
    {
        if (CombatLocked) return;
        var node = GetNode(id);
        if (node != null) Approach(new(ActionKind.Gather, id), node.At, node.Reach);
    }

    public void VisitPlacement(int id)
    {
        if (CombatLocked) return;
        if (activeWork == new WorkTarget(ActionKind.Build, id)) return;
        var structure = GetPlacement(id);
        if (structure != null) Approach(new(ActionKind.Placed, id), structure.At, PlacementReach);
    }

    public void Craft(string id)
    {
        if (CombatLocked) return;
        int index = RecipeId(id);
        if (index < 0 || Recipes[index].Places) return;
        var recipe = Recipes[index];
        if (!CanCraft(recipe))
        {
            Say("hint", Has(recipe.Cost) ? "You already carry that tool or a full stack." : "Gather the materials listed in the recipe.");
            return;
        }

        var target = new WorkTarget(ActionKind.Craft, index);
        if (!recipe.Bench || NearBench())
        {
            Cancel();
            Begin(target);
            return;
        }

        var workshop = Vale.Sites[2];
        var benches = structures.Where(s => !s.Project && s.Recipe.Id == "workbench")
            .Select(s => (s.At, Reach: PlacementReach)).Append((workshop.At, workshop.Reach));
        foreach (var bench in benches.OrderBy(s => Vector2.DistanceSquared(Player, s.At)))
        {
            if (RouteTo(target, nav.Approach(Player, bench.At, bench.Reach, Built, Blocks))) return;
        }
        Say("hint", "You need a reachable workbench to make this tool.");
    }

    public PlacementCheck CheckPlacement(string id, float x, float z, int rotation)
    {
        if (CombatLocked) return new(false, "Finish the encounter before building.", 0, 0, 0, 0, 0, "");
        int index = RecipeId(id);
        if (index < 0 || !Recipes[index].Places || !float.IsFinite(x) || !float.IsFinite(z)
            || MathF.Abs(x) > 23 || MathF.Abs(z) > 16)
            return new(false, "Select a building hex.", 0, 0, 0, 0, 0, "");
        var recipe = Recipes[index];
        var cell = HexCoordinates.FromPosition(new(x, z));
        var at = cell.Center();
        string reason = !HexWorld.CanPlace(cell, Built) ? "This hex cannot hold a structure."
            : occupiedCells.ContainsKey(cell) || gathering.Any(n => n.Cell == cell) ? "This hex is occupied."
            : !ValeScenery.HasVisualClearance(at, ValeScenery.StructureRadius) ? "Leave room around the trees and objects."
            : Touches(Player, at, .94f) || (Built && GuardHp > 0 && Touches(Guard, at, .94f)) ? "Stand clear of the hex."
            : !Touches(Player, at, PlacementRange + .01f) ? "Move closer to this hex."
            : !Vale.Segment(Player, at, Built, Blocks) ? "Reach this hex from open ground."
            : structures.Count >= PlacementLimit ? "Your settlement has reached its structure limit."
            : "";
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
    }

    bool CanUse(Structure structure, float reach = PlacementReach) =>
        structure != null && Vale.InReach(Player, structure.At, reach + .02f, Built, Blocks);

    public bool CanUsePlacement(int id) => CanUse(GetPlacement(id));

    public bool Transfer(int placementId, string itemId, int count)
    {
        if (CombatLocked) return false;
        var crate = GetPlacement(placementId);
        int item = Array.IndexOf(ItemIds, itemId);
        if (crate?.Recipe.Id != "crate" || crate.Project || !CanUse(crate) || item < 0 || count == 0 || count > StackLimit || count < -StackLimit)
            return false;
        var source = count > 0 ? inventory : crate.Contents;
        var destination = count > 0 ? crate.Contents : inventory;
        int amount = Math.Abs(count);
        int limit = item >= (int)Item.Hatchet ? 1 : StackLimit;
        if (source[item] < amount || destination[item] > limit - amount) return false;
        source[item] -= amount;
        destination[item] += amount;
        Changed();
        Say("store", amount + " × " + ItemNames[item] + (count > 0 ? " stored." : " taken."));
        return true;
    }

    public bool Remove(int placementId)
    {
        if (CombatLocked) return false;
        var structure = GetPlacement(placementId);
        if (!CanUse(structure))
        {
            Say("hint", "Move closer to take this structure apart.");
            return false;
        }
        Cost[] refund = structure.Project
            ? structure.Recipe.Cost.Select(cost => new Cost(cost.Item, structure.Delivered[(int)cost.Item])).ToArray()
            : structure.Recipe.Cost;
        if (structure.Contents.Any(value => value > 0) || !CanStore(refund, inventory))
        {
            Say("hint", "Empty the structure and make room for its materials.");
            return false;
        }
        Cancel();
        structures.Remove(structure);
        occupiedCells.Remove(structure.Cell);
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
            if (node.Remaining != 0) continue;
            node.RecoverIn -= dt;
            if (node.RecoverIn > 0) continue;
            node.Remaining = node.Capacity;
            Changed();
        }
    }

    string GatherBlock(Gathering node)
    {
        if (node.Remaining == 0) return "This source is depleted. Check it again later.";
        if (node.NeedsTool && node.Tool is Item tool && Count(tool) == 0) return "Make a stone pickaxe at a workbench to mine this seam.";
        return Count(node.Output) >= StackLimit ? "Make room in your pack first." : null;
    }

    bool CanGather(Gathering node) => GatherBlock(node) == null;

    void StartGather(Gathering node, WorkTarget target)
    {
        string reason = GatherBlock(node);
        if (reason != null) { Say("hint", reason); return; }
        StartWork(target, node.At);
    }

    void Gather(Gathering node)
    {
        int amount = Math.Min(node.Remaining, Math.Min(StackLimit - Count(node.Output),
            node.Tool is Item tool && Count(tool) > 0 ? 2 : 1));
        if (amount <= 0) return;
        Add(node.Output, amount);
        node.Remaining -= amount;
        if (node.Remaining == 0) node.RecoverIn = RecoveryTime;
        string sound = node.Output switch
        {
            Item.Wood => "wood",
            Item.Reeds => "rush",
            Item.Herb => "herb",
            Item.Stone => "stone",
            Item.Copper => "copper",
            _ => "craft"
        };
        Say(sound, amount + " × " + ItemNames[(int)node.Output] + " gathered." + Award(node.Output, amount));
        Changed();
    }

    void Make(Recipe recipe)
    {
        if (!CanCraft(recipe) || (recipe.Bench && !NearBench()) || recipe.Output is not Item item) return;
        Spend(recipe.Cost);
        Add(item, 1);
        Changed();
        Say("craft", ItemNames[(int)item] + " ready.");
    }

    void UseStructure(Structure structure)
    {
        if (structure.Project) { UseProject(structure); return; }
        if (structure.Recipe.Id == "campfire") { StartWork(new(ActionKind.Placed, structure.Id), structure.At); return; }
        Say("hint", structure.Recipe.Id switch
        {
            "workbench" => "Open your pack to select a tool recipe.",
            "crate" => "Open your pack beside the crate to move supplies.",
            _ => "A split-rail fence marks the edge of your camp."
        });
    }

    void UseProject(Structure structure)
    {
        if (structure.Ready)
        {
            StartWork(new(ActionKind.Build, structure.Id), structure.At);
            return;
        }

        bool contributed = false;
        foreach (var cost in structure.Recipe.Cost)
        {
            int item = (int)cost.Item;
            int amount = Math.Min(inventory[item], cost.Quantity - structure.Delivered[item]);
            if (amount <= 0) continue;
            inventory[item] -= amount;
            structure.Delivered[item] += amount;
            contributed = true;
        }

        if (!contributed) { Say("hint", "Bring the remaining supplies to this site."); return; }
        Changed();
        Say("store", structure.Ready ? "All supplies delivered. The plan is ready to build." : "Supplies delivered. This site still needs materials.");
    }

    void CompleteConstruction(int id)
    {
        var structure = GetPlacement(id);
        if (structure is not { Project: true, Ready: true } || !CanUse(structure)) return;
        structure.Project = false;
        Array.Clear(structure.Delivered);
        Changed();
        Say("build", structure.Recipe.Name + " complete.");
    }

    SavedWorld SaveWorld() => new(Stacks(inventory),
        gathering.Where(n => n.Remaining != n.Capacity).Select(n => new SavedNode(n.Id, n.Remaining, n.RecoverIn)).ToArray(),
        structures.Select(s => new SavedPlacement(s.Id, s.Recipe.Id, s.Cell.X, s.Cell.Z, s.Rotation,
            Stacks(s.Contents), s.Project, s.Project ? Stacks(s.Delivered) : null)).ToArray(),
        experience.Select((xp, i) => new SavedSkill(SkillIds[i], xp)).Where(s => s.TotalXp > 0).ToArray(),
        DateTimeOffset.UtcNow.ToUnixTimeSeconds());

    static void LoadStacks(SavedStack[] stacks, int[] into)
    {
        foreach (var stack in stacks ?? [])
        {
            if (stack == null) continue;
            int i = Array.IndexOf(ItemIds, stack.Id);
            if (i >= 0) into[i] = Math.Clamp(stack.Count, 0, i < (int)Item.Hatchet ? StackLimit : 1);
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
            if (node.Remaining != 0) continue;
            node.RecoverIn = Math.Max(0, node.RecoverIn - elapsed);
            if (node.RecoverIn == 0) node.Remaining = node.Capacity;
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
                int[] delivery = new int[ItemNames.Length];
                LoadStacks(loaded.Delivered, delivery);
                foreach (var cost in recipe.Cost)
                    placed.Delivered[(int)cost.Item] = Math.Min(cost.Quantity, delivery[(int)cost.Item]);
            }
            else if (placed.Recipe.Id == "crate") LoadStacks(loaded.Contents, placed.Contents);
            AddStructure(placed);
            nextStructureId = Math.Max(nextStructureId, loaded.Id + 1);
        }
    }
}
