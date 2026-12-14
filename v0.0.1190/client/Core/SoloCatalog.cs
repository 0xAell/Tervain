// The profession XP curve adapts Clockwork Labs' experience_stack.rs, Apache-2.0.
// BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c, BitCraftServer/packages/game/src/game/entities.
using System;

namespace Tervain;

internal sealed record SoloItem(int Id, string Name, string Kind, int Stack, int Tier = 1);
internal readonly record struct SoloAmount(int Item, int Count);
internal sealed record SoloRecipe(string Id, string Name, string Station, string Skill, int Level,
    SoloAmount[] Inputs, SoloAmount Output, int Strokes, double Seconds, int MaxBatch = 10);
internal sealed record SoloPlan(string Id, string Name, string Description, SoloAmount[] Inputs,
    int Labor, bool ClaimRequired = true);

internal static class SoloCatalog
{
    internal const int Timber = 1;
    internal const int Stone = 2;
    internal const int Reeds = 3;
    internal const int Clay = 4;
    internal const int CopperOre = 5;
    internal const int Berries = 6;
    internal const int Cord = 7;
    internal const int Mallet = 8;
    internal const int FlintAxe = 9;
    internal const int FlintPick = 10;
    internal const int Planks = 11;
    internal const int Bricks = 12;
    internal const int CopperIngot = 13;
    internal const int CopperAxe = 14;
    internal const int CopperPick = 15;
    internal const int Seeds = 16;
    internal const int Rations = 17;
    internal const int CopperSickle = 18;
    internal const int HearthTiles = 19;
    internal const int WovenPanels = 20;
    internal const int Soil = 21;
    internal const int WoodenSpade = 22;
    internal const int ReedPunt = 23;
    internal const int RiverFish = 24;
    internal const int CookedFish = 25;
    internal const int CommonsSupplies = 26;
    internal const int Wheelset = 27;
    internal const int CabinRafters = 28;
    internal const int RiverFittings = 29;
    internal const int MaxLevel = 125;

    internal static readonly SoloItem[] Items =
    [
        new(Timber, "Timber", "resource", 24),
        new(Stone, "Fieldstone", "resource", 24),
        new(Reeds, "Reeds", "resource", 24),
        new(Clay, "Clay", "resource", 24),
        new(CopperOre, "Copper Ore", "resource", 16, 2),
        new(Berries, "Berries", "resource", 16),
        new(Cord, "Binding Cord", "material", 16),
        new(Mallet, "Wooden Mallet", "tool", 1),
        new(FlintAxe, "Flint Axe", "tool", 1),
        new(FlintPick, "Flint Pick", "tool", 1),
        new(Planks, "Planks", "material", 20),
        new(Bricks, "Fired Bricks", "material", 16),
        new(CopperIngot, "Copper Ingot", "material", 12, 2),
        new(CopperAxe, "Copper Axe", "tool", 1, 2),
        new(CopperPick, "Copper Pick", "tool", 1, 2),
        new(Seeds, "Berry Seed Pouch", "supply", 12),
        new(Rations, "Trail Rations", "food", 12),
        new(CopperSickle, "Copper Sickle", "tool", 1, 2),
        new(HearthTiles, "Hearth Tiles", "material", 12, 2),
        new(WovenPanels, "Woven Panels", "material", 12),
        new(Soil, "Soil", "resource", 24),
        new(WoodenSpade, "Wooden Spade", "tool", 1),
        new(ReedPunt, "Reed Punt", "boat", 1),
        new(RiverFish, "River Fish", "ingredient", 12),
        new(CookedFish, "Cooked Fish", "food", 12),
        new(CommonsSupplies, "Commons Supplies", "supply", 12),
        new(Wheelset, "Wheelset", "material", 8),
        new(CabinRafters, "Cabin Rafters", "material", 8),
        new(RiverFittings, "River Fittings", "material", 4),
    ];

    internal static readonly string[] Skills =
    [
        "foraging", "woodcutting", "quarrying", "woodworking", "masonry", "smithing", "farming",
    ];

    internal static readonly SoloRecipe[] Recipes =
    [
        new("cord", "Braid Binding Cord", "hand", "foraging", 1,
            [new(Reeds, 2)], new(Cord, 2), 2, .68),
        new("mallet", "Carve a Wooden Mallet", "hand", "woodworking", 1,
            [new(Timber, 2), new(Stone, 1)], new(Mallet, 1), 3, .75),
        new("flint-axe", "Haft a Flint Axe", "hand", "woodworking", 1,
            [new(Timber, 1), new(Stone, 2), new(Cord, 1)], new(FlintAxe, 1), 3, .75),
        new("flint-pick", "Haft a Flint Pick", "hand", "woodworking", 1,
            [new(Timber, 1), new(Stone, 2), new(Cord, 1)], new(FlintPick, 1), 3, .78),
        new("seeds", "Save Berry Seeds", "hand", "farming", 1,
            [new(Berries, 3)], new(Seeds, 1), 2, .64),
        new("rations", "Pack Trail Rations", "hand", "foraging", 1,
            [new(Berries, 4)], new(Rations, 2), 2, .68),
        new("planks", "Cut Planks", "bench", "woodworking", 1,
            [new(Timber, 3)], new(Planks, 3), 3, .78),
        new("woven-panels", "Weave Reed Panels", "bench", "woodworking", 1,
            [new(Reeds, 3), new(Cord, 1)], new(WovenPanels, 2), 3, .84),
        new("bricks", "Fire Clay Bricks", "kiln", "masonry", 1,
            [new(Clay, 3), new(Timber, 1)], new(Bricks, 4), 4, .86),
        new("ingot", "Smelt Copper", "kiln", "smithing", 1,
            [new(CopperOre, 3), new(Timber, 1)], new(CopperIngot, 2), 4, .94),
        new("hearth-tiles", "Fire Hearth Tiles", "kiln", "masonry", 1,
            [new(Clay, 2), new(Bricks, 2), new(Timber, 1)], new(HearthTiles, 4), 4, .90),
        new("copper-axe", "Forge a Copper Axe", "kiln", "smithing", 2,
            [new(CopperIngot, 2), new(Planks, 1), new(Cord, 1)], new(CopperAxe, 1), 4, .90),
        new("copper-pick", "Forge a Copper Pick", "kiln", "smithing", 2,
            [new(CopperIngot, 2), new(Planks, 1), new(Cord, 1)], new(CopperPick, 1), 4, .94),
        new("copper-sickle", "Forge a Copper Sickle", "kiln", "smithing", 2,
            [new(CopperIngot, 1), new(Planks, 1), new(Cord, 1)], new(CopperSickle, 1), 4, .88),
        new("spade", "Carve a Wooden Spade", "bench", "woodworking", 1,
            [new(Timber, 2), new(Cord, 1)], new(WoodenSpade, 1), 3, .77),
        new("punt", "Build a Reed Punt", "bench", "woodworking", 1,
            [new(Planks, 6), new(Reeds, 4), new(Cord, 2)], new(ReedPunt, 1), 5, .9, MaxBatch: 1),
        new("commons-supplies", "Bundle Commons Supplies", "bench", "woodworking", 1,
            [new(Planks, 2), new(Reeds, 2)], new(CommonsSupplies, 2), 3, .74),
        new("wheelset", "Make a Wheelset", "bench", "woodworking", 1,
            [new(Planks, 2), new(Cord, 1)], new(Wheelset, 1), 3, .87),
        new("rafters", "Join Cabin Rafters", "bench", "woodworking", 1,
            [new(Planks, 2), new(WovenPanels, 1)], new(CabinRafters, 1), 4, .84),
        new("river-fittings", "Shape River Fittings", "bench", "woodworking", 1,
            [new(Planks, 3), new(Cord, 2), new(Reeds, 3)], new(RiverFittings, 1), 5, .85),
        new("caravan-rations", "Cook Trail Provisions", "galley", "foraging", 1,
            [new(Berries, 3), new(Timber, 1)], new(Rations, 3), 2, .73),
        new("caravan-fish", "Cook River Fish", "galley", "foraging", 1,
            [new(RiverFish, 1), new(Timber, 1)], new(CookedFish, 1), 2, .75),
        new("cook-fish", "Cook River Fish", "shelter", "foraging", 1,
            [new(RiverFish, 1), new(Timber, 1)], new(CookedFish, 1), 3, .75),
    ];

    internal static readonly SoloPlan[] Plans =
    [
        new("claim", "Claim Stake", "Mark a boundary for your homestead and open the surrounding ground for construction.",
            [new(Timber, 2), new(Stone, 2), new(Cord, 1)], 4, ClaimRequired: false),
        new("bench", "Joiner's Bench", "Cut timber into planks and weave reeds into wall panels.",
            [new(Timber, 4), new(Stone, 2), new(Cord, 1)], 5),
        new("kiln", "Clay Kiln", "Fire bricks for a dry hearth and smelt copper for stronger tools.",
            [new(Stone, 5), new(Clay, 4)], 7),
        new("storehouse", "Storehouse", "Keep spare building stock under cover.",
            [new(Planks, 4), new(WovenPanels, 1), new(Stone, 4)], 6),
        new("shelter", "Field Shelter", "Raise a roof over a tiled hearth and reed walls.",
            [new(Planks, 6), new(HearthTiles, 4), new(WovenPanels, 2)], 8),
        new("plot", "Garden Plot", "Plant saved berry seeds and tend a renewable food supply.",
            [new(Planks, 2), new(Clay, 3), new(Reeds, 2)], 5),
        new("trail", "Gravel Path", "Pack gravel for a clear route through your homestead.",
            [new(Stone, 2)], 2),
    ];

    internal static SoloItem DescribeItem(int id) => id >= Timber && id <= Items.Length
        ? Items[id - 1]
        : new(id, "Unknown item", "unknown", 1);

    internal static string SkillName(string id) => id switch
    {
        "foraging" => "Foraging",
        "woodcutting" => "Woodcutting",
        "quarrying" => "Quarrying",
        "woodworking" => "Woodworking",
        "masonry" => "Masonry",
        "smithing" => "Smithing",
        "farming" => "Farming",
        _ => id,
    };

    internal static long ExperienceForLevel(int level)
    {
        if (level > MaxLevel) return -1;
        if (level <= 1) return 0;
        float growth = MathF.Pow(2f, .158f);
        float threshold = 52f * ((MathF.Pow(growth, level) - growth) / (growth * growth - growth));
        return (long)MathF.Floor(threshold) * 10;
    }

    internal static int LevelForExperience(long experience)
    {
        int level = 1;
        while (level < MaxLevel && experience >= ExperienceForLevel(level + 1))
            level++;
        return level;
    }
}
