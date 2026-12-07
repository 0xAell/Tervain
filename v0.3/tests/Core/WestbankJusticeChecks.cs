using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

static class WestbankJusticeChecks
{
    const int Mara = 6, Torren = 5, Notice = 7, Bench = 2;

    static Save Capture(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save state) => Journey.Load(JsonSerializer.Serialize(state, SaveContext.Default.Save));
    static ResidentSocialResult Choose(Journey game, string action) =>
        JsonSerializer.Deserialize(game.ChooseResidentAction(Mara, action), ResidentSocialDisplayContext.Default.ResidentSocialResult);
    static ResidentSocialView State(Journey game, int site) =>
        JsonSerializer.Deserialize(game.ReadResidentSocial(site), ResidentSocialDisplayContext.Default.ResidentSocialView);
    static TownView Town(Journey game) => JsonSerializer.Deserialize(game.ReadTown(), TownDisplayContext.Default.TownView);
    static int Quote(Journey game) => Town(game).Sites.Single(site => site.Site == Notice).RestitutionQuote.Value;
    static SavedWestbankReport[] Reports(Journey game) => Capture(game).Residents.Reports ?? [];
    static int Count(Journey game, string item) =>
        Capture(game).World.Inventory.FirstOrDefault(row => row.Id == item)?.Count ?? 0;

    static Journey Fixture(uint seed) => Restore(Capture(new Journey()) with
    {
        X = -9.13f, Z = 1.41f, Residents = new(seed, Reports: []), Town = new(Briefed: true),
        World = new([new("stone", 5), new("wood", 2), new("reeds", 2), new("rope", 1)], [], []),
    });

    static Journey At(Journey game, Vector2 position) => Restore(Capture(game) with { X = position.X, Z = position.Y });

    static void Tick(Journey game, int frames)
    {
        for (int i = 0; i < frames; i++) game.Tick(1f / 60, 0, 0, false);
    }

    public static void Run(Action<bool, string> check)
    {
        var hidden = Fixture(2);
        check(Choose(hidden, "steal").Code == "property-taken" && Reports(hidden).Length == 0,
            "an unnoticed theft creates no public accusation");

        var caught = Fixture(1);
        check(Choose(caught, "steal").Code == "theft-caught" &&
            Reports(caught).Single() is { Crime: "theft", Reporter: Mara, Filed: false } &&
            !Town(caught).Jobs.Any(job => job.Id == "westbank-justice"),
            "a caught thief draws a real complaint which has yet to reach the board");
        caught = Restore(Capture(caught));
        Tick(caught, 360);
        check(!Reports(caught).Single().Filed, "reloading cannot make the complaint outrun the witness");
        Tick(caught, 1500);
        check(Reports(caught).Single().Filed &&
            Town(caught).Jobs.Any(job => job is { Id: "westbank-justice", Status: "active", Site: Notice }),
            "when Mara reaches the board her complaint becomes a trackable public record");
        var atBench = At(caught, Vale.Sites[Bench].Approach);
        atBench.Craft("hatchet");
        check(atBench.Work < 0 && atBench.Planned == 0 && Count(atBench, "wood") == 2,
            "the report blocks the ferryman's tools without charging materials or reserving a batch");
        atBench.Craft("rope");
        Tick(atBench, 180);
        check(Count(atBench, "rope") == 2, "the ferrymen's response leaves the essential rope route available");
        caught = At(caught, Vale.Sites[Notice].Approach);
        int stone = Count(caught, "stone");
        caught.Visit(Notice);
        check(Count(caught, "stone") == stone && !Reports(caught).Single().Settled,
            "reading the board cannot spend a restitution payment");
        int firstQuote = Quote(caught);
        caught.MakeWestbankRestitution(firstQuote);
        caught.MakeWestbankRestitution(firstQuote);
        check(Reports(caught).Single().Settled && Count(caught, "stone") == stone - 1 &&
            State(caught, Mara).Disposition == "hostile" &&
            Town(caught).Jobs.Any(job => job is { Id: "westbank-justice", Status: "complete" }),
            "restitution is charged once, stays recorded, and cannot purchase personal forgiveness");
        var paid = Town(Restore(Capture(caught)));
        check(paid.Jobs.Single(job => job.Id == "westbank-justice").Detail.Contains("Mara’s attempted-theft complaint was settled for one stone.") &&
            paid.Sites.Single(site => site.Site == Notice) is { Enabled: true, Action: "Read the Westbank record" },
            "after reload the board and journal name the paid complaint and the amount");
        var paidSave = Capture(caught);
        var mixed = Restore(paidSave with
        {
            Residents = paidSave.Residents with
            {
                Reports = [.. paidSave.Residents.Reports, new(Torren, Mara, "assault", 2, Filed: true)],
            },
        });
        var mixedRecord = Town(mixed).Jobs.Single(job => job.Id == "westbank-justice");
        check(mixedRecord.Status == "active" && mixedRecord.Detail.Contains("Compensate Torren") &&
            mixedRecord.Detail.Contains("Mara’s attempted-theft complaint was settled"),
            "a second complaint does not hide the earlier payment or imply the new case is settled");
        caught = At(caught, Vale.Sites[Bench].Approach);
        caught.Craft("hatchet");
        Tick(caught, 180);
        check(Count(caught, "hatchet") == 1, "the original bench reopens for tool-making after restitution");
        var reconciled = At(caught, caught.ResidentPosition(Mara));
        check(Choose(reconciled, "apologize") is { Code: "apology-accepted", State: { Disposition: "wary", Trust: -1 } } &&
            State(Restore(Capture(reconciled)), Mara).Trust == -1,
            "paying restitution and acknowledging the theft can reopen wary conversation, and repair survives a reload");

        var oldAssault = Capture(Fixture(1));
        oldAssault = oldAssault with
        {
            X = -20, Z = 3,
            Residents = new(1, Entries: [new(Mara, -3, 0, false, false, false, true, 0, false, null, [])],
                Reports: [new(Mara, Mara, "assault", 5, Filed: true)]),
        };
        var backAtWork = Restore(oldAssault);
        Tick(backAtWork, 720);
        check(backAtWork.ResidentActivity(Mara) == "Counting the waiting carts" &&
            State(backAtWork, Mara) is { ViolenceMemory: "assaulted", Disposition: "hostile" },
            "after the shock passes, Mara returns to work and still remembers the assault");
        var approached = At(backAtWork, backAtWork.ResidentPosition(Mara));
        Tick(approached, 30);
        check(approached.ResidentActivity(Mara).Contains("shelter") &&
            !Reports(approached).Single().Settled,
            "the traveler approaching Mara makes her step away without settling the public complaint");

        var sheltered = Restore(Capture(Fixture(1)) with { Hp = 7 });
        Choose(sheltered, "steal");
        Choose(sheltered, "apologize");
        var oldApology = Capture(sheltered);
        oldApology = oldApology with
        {
            Residents = oldApology.Residents with
            {
                Entries = oldApology.Residents.Entries.Select(entry =>
                    entry.Site == Mara ? entry with { Trust = 0 } : entry).ToArray(),
            },
        };
        sheltered = At(Restore(oldApology), Journey.Doorways[0].Approach);
        check(State(sheltered, Mara) is { Disposition: "hostile", Trust: -2 } && !Reports(sheltered).Single().Filed,
            "loading a pending dispute preserves its practical consequence even if an older apology had reset trust");
        check(sheltered.VisitDoor(0) && sheltered.ShortRest() && sheltered.IsIndoors && Reports(sheltered).Single().Filed,
            "a resident walks to report an offense while the traveler rests in a room");
        sheltered = At(Restore(Capture(sheltered) with { Room = null }), Vale.Sites[Notice].Approach);
        sheltered.MakeWestbankRestitution(Quote(sheltered));
        check(Reports(sheltered).Single().Settled && State(sheltered, Mara).Trust == -1,
            "acknowledgment before restitution has the same result as restitution before acknowledgment");

        var firstIncident = Capture(Fixture(2));
        var repeat = Restore(firstIncident with
        {
            Residents = firstIncident.Residents with
            {
                Reports = [new(Mara, Mara, "assault", 1, Filed: true, Settled: true)],
            },
        });
        check(Choose(repeat, "fight").Code == "combat-started" &&
            Reports(repeat).Count(report => !report.Settled && !report.Filed) == 1 &&
            Reports(repeat).Count(report => report.Settled) == 1,
            "another assault creates a fresh complaint even after restitution for the first one");
        repeat = Restore(Capture(repeat) with { Combat = null });
        Tick(repeat, 1860);
        var repeatMarket = JsonSerializer.Deserialize(repeat.ReadLivingVale(), LivingValeDisplayContext.Default.ValeLivingView);
        check(Reports(repeat).Length == 2 && Reports(repeat).Count(report => report.Filed && !report.Settled) == 1 &&
            repeatMarket.TradeRestriction.Contains("violence complaint"),
            "both incidents survive reload and the new public complaint closes trade again");
        repeat = At(repeat, Vale.Sites[Notice].Approach);
        int beforeSecondPayment = Count(repeat, "stone");
        int repeatQuote = Quote(repeat);
        repeat.MakeWestbankRestitution(0);
        check(Count(repeat, "stone") == beforeSecondPayment && !Reports(repeat).Last().Settled,
            "a stale restitution action cannot pay a different complaint");
        repeat.MakeWestbankRestitution(repeatQuote);
        repeat.MakeWestbankRestitution(repeatQuote);
        check(Count(repeat, "stone") == beforeSecondPayment - 2 && Reports(repeat).All(report => report.Settled) &&
            Town(repeat).Jobs.Single(job => job.Id == "westbank-justice").Detail.Contains("settled for 4 stone in total"),
            "the second complaint has one separate payment and the board shows the true total");

        var lethal = Fixture(2);
        var witness = new Vector2(-8.3f, 1.6f);
        lethal.SetResidentCombatPosition(Torren, witness);
        lethal = At(lethal, new Vector2(-9.13f, 1.41f));
        lethal.ResidentCombatResolved(Mara, true, true);
        check(lethal.ResidentCondition(Mara) == "dead" && State(lethal, Torren).WitnessedKilling &&
            Reports(lethal).Single() is { Crime: "killing", Reporter: Torren, Filed: false },
            "a known killing sends the surviving eyewitness to file a distinct accusation");
        Tick(lethal, 1860);
        lethal = At(lethal, Vale.Sites[Notice].Approach);
        int unspent = Count(lethal, "stone");
        lethal.Visit(Notice);
        check(Reports(lethal).Single() is { Filed: true, Settled: false } && Count(lethal, "stone") == unspent &&
            State(lethal, Torren).ViolenceMemory == "killing-witnessed" && lethal.CanUseTownSite(12),
            "a filed killing cannot be paid away and the peaceful sentinel route remains open");

        var unwitnessed = Fixture(2);
        unwitnessed.SetResidentCombatPosition(Torren, Vale.NearestStandable(new(-19, 7), built: false));
        unwitnessed.ResidentCombatResolved(Mara, true, true);
        check(Reports(unwitnessed).Length == 0 && !State(unwitnessed, Torren).WitnessedKilling,
            "a distant surviving resident cannot claim to have seen a killing");

        var discovered = Capture(unwitnessed);
        var linkedDeath = Restore(discovered with
        {
            Residents = discovered.Residents with
            {
                Entries = discovered.Residents.Entries.Select(entry =>
                    entry.Site == Torren ? entry with { WitnessedAssault = true, WitnessedOutcome = "none" } : entry).ToArray(),
                Reports = [new(Mara, Torren, "assault", unwitnessed.ResidentTimeHours, Filed: true)],
            },
        });
        linkedDeath.SetResidentCombatPosition(Torren, witness);
        linkedDeath.AdvanceResidentSocial();
        check(State(linkedDeath, Torren) is { ViolenceMemory: "killing-suspected", WitnessedKilling: false } &&
            Reports(linkedDeath).Any(report => report is { Crime: "death-inquiry", Filed: false }),
            "a resident who saw the assault and later discovers the body reports an inquiry rather than claiming eyewitness evidence");
        linkedDeath = Restore(Capture(linkedDeath));
        Tick(linkedDeath, 1860);
        linkedDeath = At(linkedDeath, Vale.Sites[Notice].Approach);
        unspent = Count(linkedDeath, "stone");
        linkedDeath.Visit(Notice);
        check(Reports(linkedDeath).Any(report => report is { Crime: "death-inquiry", Filed: true, Settled: false }) &&
            Count(linkedDeath, "stone") == unspent && Town(linkedDeath).Jobs.Any(job =>
                job.Id == "westbank-justice" && job.Detail.Contains("calls for an inquiry")),
            "a filed inquiry keeps the death on the record without taking stone for its related assault");

        var pending = Fixture(2);
        var pendingSave = Capture(pending);
        pending = Restore(pendingSave with
        {
            Residents = pendingSave.Residents with
            {
                Reports = [new(Mara, Torren, "assault", pending.ResidentTimeHours)],
            },
        });
        pending.ResidentCombatResolved(Torren, true, true);
        check(Reports(Restore(Capture(pending))).Any(report => report is
            { Crime: "assault", Victim: Mara, Reporter: Mara, Filed: false }),
            "a living victim can still deliver their own complaint if the assigned witness dies first");
    }
}
