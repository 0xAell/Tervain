namespace Tervain;

internal sealed record ExpeditionStop(
    int Site, string Name, string Action, string Objective, string Voice, int Seals, string Icon,
    string Supply = "", int Cost = 0);

internal sealed record ExpeditionDecision(string Id, string Label, string Voice, int Standing, string Consequence = "");

internal sealed record ExpeditionRegion(
    string Id, string Name, ExpeditionStop[] Stops, ExpeditionDecision[] Choices);

internal static class NeonExpeditions
{
    internal static readonly ExpeditionRegion[] Regions =
    [
        new("alder", "Alder Basin",
        [
            new(20, "Under-Spring seep", "Brace the seep grate",
                "Bring one stone to Sister Edda’s seep grate and recover the Bell-Key of the Catchment.",
                "alder-seep", 1, "stone", "stone", 1),
            new(21, "Millhaven grain wharf", "Compare the wharf manifests",
                "Compare the marked sacks with Sel Anrit’s copy at Millhaven wharf.",
                "alder-wharf", 0, "investigation"),
            new(22, "Bramblekeep aid gate", "Repair the broken grain ramp",
                "Bring one timber to mend the grain ramp so the crews can unload the disputed sacks.",
                "alder-ramp", 0, "timber", "wood", 1),
            new(23, "Bramblekeep hearing", "Hear Prior Halden’s terms",
                "Bring the wharf evidence to Prior Halden and settle who controls Millhaven’s grain.",
                "alder-hearing", 1, "dialogue"),
        ],
        [
            new("mandate", "Put the grain under inspected Marcher rationing", "alder-mandate", 15),
            new("hearth", "Give the barge crews town warrants to move the grain", "alder-hearth", 15),
            new("witness", "Give the guild and hospice joint oversight of the locks", "alder-witness", 25),
        ]),
        new("rimeward", "Rimeward Heights",
        [
            new(24, "Windrow windbreak", "Light the shared brazier",
                "Bring one bundle of rushes to Windrow so the wardens and caravan can share a fire.",
                "rimeward-windrow", 0, "reeds", "reeds", 1),
            new(25, "Ancestor’s Cairn", "Return the hearth ember",
                "Follow Astrid’s rite at the Cairn to lay the wakeful guard to rest and recover the Frost-Plumb.",
                "rimeward-cairn", 1, "stone"),
            new(26, "Kragholt wind gallery", "Brace the smelt gallery",
                "Bring two timber to Kragholt to brace the lower gallery and free the trapped apprentices.",
                "rimeward-smelt", 0, "repair", "wood", 2),
            new(27, "Frost-Glass Spire", "Witness the Living Vial",
                "Find Corvin Dal at the Spire and agree how the clans will carry their witness to Vespergate.",
                "rimeward-spire", 1, "dialogue"),
        ],
        [
            new("mandate", "Sell the first smelt under a limited Marcher contract", "rimeward-mandate", 15),
            new("hearth", "Reserve the first smelt for the clans and stranded caravans", "rimeward-hearth", 15),
            new("witness", "Sign a shared iron, grain, and meltwater charter", "rimeward-witness", 25),
        ]),
        new("saltward", "Saltward Expanse",
        [
            new(28, "Redstep customs post", "Inspect the caravan receipt",
                "Take Joss’s receipt at Redstep and trace the diverted cistern supplies.",
                "saltward-redstep", 0, "sign"),
            new(29, "Qas-Well water-clock", "Fit a reed gasket and inspect the clock",
                "Bring one bundle of rushes to seal the maintenance hatch and inspect the filed clockwork.",
                "saltward-clock", 0, "investigation", "reeds", 1),
            new(30, "Sunken Cisterns of Old Marah", "Lift the brass level and take a rubbing",
                "Recover the brass astrolabe-level and a rubbing of the original Accord at Old Marah.",
                "saltward-marah", 1, "journal"),
            new(31, "Qas-Well water-court", "Present the clock and Accord evidence",
                "Bring the evidence to Judge Nadir and settle who gets access to the outer cisterns.",
                "saltward-court", 0, "dialogue"),
        ],
        [
            new("mandate", "Keep the kiln contracts and post public well guards", "saltward-mandate", 10),
            new("hearth", "Open the private sluices and place them in the commons", "saltward-hearth", 15),
            new("witness", "Fine the syndicate and restore public water rights", "saltward-witness", 25),
        ]),
    ];

    internal static readonly ExpeditionStop Finale = new(
        32, "Vespergate Assembly", "Convene the Assembly of Witnesses",
        "Bring the five witnesses to Vespergate and settle the future of the Accord.",
        "vespergate-assembly", 0, "bell");

    internal static readonly ExpeditionDecision[] Endings =
    [
        new("iron-charter", "The Iron Charter", "vespergate-iron-charter", 75,
            "The High Archive keeps the seals. Marcher crews open the roads and the Marshal signs the levies."),
        new("open-ledger", "The Open Ledger", "vespergate-open-ledger", 75,
            "Five witnesses take the seals home. Their councils have to agree on repairs and water draws."),
        new("still-water", "The Still Water", "vespergate-still-water", 85,
            "Give the seals to the spring. Neighbors have to settle each water draw in person."),
    ];
}
