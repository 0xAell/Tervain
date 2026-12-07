using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

static class ResidentSocialChecks
{
    const int Mara = 6;
    const int Torren = 5;

    static Save Capture(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save saved) => Journey.Load(JsonSerializer.Serialize(saved, SaveContext.Default.Save));
    static Journey Fixture(uint seed, int slots = 2) => Restore(Capture(new Journey()) with
    {
        X = -9.13f,
        Z = 1.41f,
        CombatSeed = 1574,
        Residents = new(seed),
        SharedSpellSlots = slots,
    });
    static ResidentSocialView State(Journey game, int site = Mara) =>
        JsonSerializer.Deserialize(game.ReadResidentSocial(site), ResidentSocialDisplayContext.Default.ResidentSocialView);
    static ResidentSocialResult Choose(Journey game, string action, int site = Mara) =>
        JsonSerializer.Deserialize(game.ChooseResidentAction(site, action), ResidentSocialDisplayContext.Default.ResidentSocialResult);
    static WorldView Pack(Journey game) =>
        JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView);

    public static void Run(Action<bool, string> check)
    {
        CheckGrapple(check);
        var distant = new Journey();
        var outsideSpellRange = Restore(Capture(distant) with { X = -18, Z = 8 });
        check(Choose(distant, "steal").Code == "out-of-reach" && State(distant, 0) == null &&
            Choose(distant, "charm", 4).Code == "not-available" && distant.SharedSpellSlots == 2 &&
            Choose(outsideSpellRange, "charm") is { Code: "out-of-reach", State.SpellSlots: 2 },
            "resident actions validate closeness and reject non-humanoid sites without spending resources");

        var crossing = Fixture(2);
        var open = Restore(Capture(crossing) with { Built = true, GuardDown = true, Bell = true });
        var available = State(open).Actions;
        check(State(crossing) is { CrossingOpen: false } && !State(crossing).Actions.Contains("flirt") &&
            Choose(crossing, "flirt").Code == "not-available" && State(open).CrossingOpen &&
            !available.Intersect(new[] { "check", "persuade", "deceive" }).Any() &&
            available.Contains("flirt") && available.Contains("steal") &&
            Choose(open, "deceive").Code == "not-available" && !open.CombatLocked,
            "resident choices replace stranded-cart leverage with company after the bell and take no turn");

        var contested = Fixture(259);
        var tie = Choose(contested, "deceive");
        check(tie is { Code: "deception-failed", State.Trust: 0, Roll: { Roll: 18, OpposedRoll: 15,
                OpposedModifier: 3, Dc: 18, Total: 18, Success: false } } &&
            Choose(contested, "deceive").Code == "already-resolved",
            "the contested Deception tie preserves the relationship and cannot be attempted again");
        var naturalTwenty = Choose(Fixture(57), "deceive");
        check(naturalTwenty is { Code: "deception-failed", State.Trust: -1, Roll: { Roll: 20, Dc: 21, Success: false } },
            "a natural 20 does not override the defender's winning ability check");
        var liar = Fixture(3);
        check(Choose(liar, "deceive") is { Code: "deception-succeeded", State.ClaimVerifyInHours: > 0 },
            "a convincing false claim starts a verification delay");
        var pendingClaim = Capture(liar);
        var confirmed = Restore(pendingClaim with { ResidentClock = pendingClaim.ResidentClock with { Hours = pendingClaim.ResidentClock.Hours + .46 } });
        check(State(Restore(pendingClaim)) is { ClaimExposed: false, ClaimVerifyInHours: > 0 } &&
            State(confirmed) is { ClaimExposed: true, ClaimVerifyInHours: 0, Disposition: "hostile" } &&
            State(Journey.Load(confirmed.SaveGame())).Trust == -2,
            "a resident exposes the false order after the saved delay and applies the trust penalty once");

        var charm = Fixture(1);
        var applied = Choose(charm, "charm");
        check(applied is { Code: "charm-applied", State: { Charmed: true, Disposition: "friendly", SpellSlots: 1 },
                Roll: { TargetRoll: true, Roll: 9, Modifier: 2, Dc: 12, Total: 11, Success: false } } &&
            Math.Abs(applied.State.CharmExpiresInHours - 1) < 0.001 && !applied.State.Actions.Contains("flirt") &&
            Choose(charm, "flirt").Code == "not-available",
            "Charm Person spends a shared slot, uses the target's Wisdom save, lasts an hour and does not enable flirting");
        var charmedCheck = Choose(charm, "persuade");
        check(charmedCheck.Roll.OtherRoll.HasValue &&
            charmedCheck.Roll.Total == Math.Max(charmedCheck.Roll.Roll, charmedCheck.Roll.OtherRoll.Value) + charmedCheck.Roll.Modifier,
            "charmed social checks use the better of two d20 results");
        var savedCharm = Capture(charm);
        var reloaded = Restore(savedCharm);
        check(State(reloaded) is { Charmed: true, SpellSlots: 1 } && Choose(reloaded, "charm").Code == "already-resolved",
            "a reload preserves the active effect, its slot cost and its resolved attempt");
        var expired = Restore(savedCharm with { ResidentClock = savedCharm.ResidentClock with { Hours = savedCharm.ResidentClock.Hours + 1 } });
        check(State(expired) is { Charmed: false, KnowsCharmed: true } &&
            State(expired).Trust == State(charm).Trust - 2, "the target recognizes the enchantment at expiry");
        check(Choose(Fixture(10), "charm") is { Code: "charm-resisted", State.SpellSlots: 1, Roll: { Success: true, Total: 12 } } &&
            Choose(Fixture(1, 0), "charm").Code == "no-spell-slots", "meeting the Charm Person save DC resists the spell");
        var harmful = Fixture(1);
        check(Choose(harmful, "charm").Code == "charm-applied" &&
            Choose(harmful, "fight") is { Code: "combat-started", State: { Charmed: false, KnowsCharmed: true } },
            "hostile action immediately breaks the charm and the resident knows who cast it");

        var thief = Fixture(2);
        var stolen = Choose(thief, "steal");
        check(stolen is { Code: "property-taken", State: { HasProperty: true, Trust: 0 }, Roll: { OtherRoll: null, Dc: 13 } } &&
            Pack(thief).Inventory.Any(item => item is { Id: "brass-ledger-clasp", Count: 1, Bound: true }) &&
            !State(thief, Torren).HasProperty, "unnoticed theft uses passive Perception and creates a unique bound pack item");
        thief = Journey.Load(thief.SaveGame());
        check(State(thief).HasProperty && Choose(thief, "steal").Code == "already-resolved" &&
            Choose(thief, "return-property").Code == "property-returned" &&
            !Pack(thief).Inventory.Any(item => item.Id == "brass-ledger-clasp") &&
            Choose(thief, "return-property").Code == "not-available", "reload cannot duplicate theft and restitution removes the actual item");
        var caught = Fixture(1);
        check(Choose(caught, "steal") is { Code: "theft-caught", State: { Disposition: "hostile", HasProperty: false } } &&
            Choose(caught, "persuade").Code == "not-available" &&
            Choose(caught, "apologize") is { Code: "apology-heard", State: { Disposition: "hostile", TheftUnsettled: true } } &&
            Choose(caught, "persuade").Code == "not-available" &&
            Choose(caught, "apologize").Code == "not-available",
            "the resident hears an apology but keeps their distance until the theft complaint is resolved");

        var old = Restore(Capture(Fixture(1)) with { Version = 6, Residents = null, Town = null, TalkChecks = [new(Mara, 14)] });
        check(Choose(old, "check") is { Code: "checked", Roll: { Skill: "Insight", Roll: 14, Modifier: 1, Total: 15 } } &&
            Choose(Journey.Load(old.SaveGame()), "check").Roll.Roll == 14 && old.ObjectiveSite == 0,
            "existing Insight results migrate and resident choices leave the main objective intact");
        check(Choose(Fixture(1), "check").Roll is { Skill: "Insight", Modifier: 2 },
            "new Insight checks use the traveler's Wisdom modifier");

        var friendly = Capture(Fixture(2));
        var invited = Restore(friendly with { Residents = new(2,
            [new(Mara, 2, 0, false, false, false, false, 0, false, null, [])]) });
        check(Choose(invited, "flirt") is { Code: "flirt-warm", Roll: null } &&
            Choose(invited, "company").Code == "not-available",
            "an established friendship can invite company without a roll, with a real time and place to meet");
        var invitation = Capture(invited);
        var at = Vale.NearestStandable(new(-10.35f, -3.4f), built: false);
        var meeting = Restore(invitation with
        {
            X = -10.35f, Z = -2.55f,
            ResidentClock = invitation.ResidentClock with
            {
                Hours = 19.2,
                Locations = invitation.ResidentClock.Locations.Select(location => location.Site == Mara
                    ? location with { X = at.X, Z = at.Y } : location).ToArray(),
            },
        });
        check(Choose(meeting, "company") is { Code: "company-shared", State.Trust: 4 } &&
            Choose(Journey.Load(meeting.SaveGame()), "company").Code == "not-available",
            "keeping the invitation at dusk has its own scene and cannot be repeated after reload");

        var injured = Fixture(1);
        check(Choose(injured, "fight") is { Code: "combat-started", Close: true } && injured.CombatLocked &&
            Choose(injured, "persuade").Code == "combat-active", "a deliberate resident fight enters tactical turns and suspends social actions");
        var witnessSave = Capture(Fixture(1));
        var nearWitness = Restore(witnessSave with
        {
            ResidentClock = witnessSave.ResidentClock with
            {
                Locations = witnessSave.ResidentClock.Locations.Select(location =>
                    location.Site == Torren ? location with { X = -8.3f, Z = 1.6f } : location).ToArray(),
            },
        });
        check(Choose(nearWitness, "fight").Code == "combat-started" &&
            State(Journey.Load(nearWitness.SaveGame()), Torren) is { WitnessedAssault: true, Disposition: "hostile", Trust: -2 },
            "a nearby resident with line of sight remembers witnessing the assault after a reload");
        var fleeing = Restore(Capture(nearWitness));
        var beforeRetreat = fleeing.ResidentPosition(Torren);
        for (int frame = 0; frame < 45; frame++) fleeing.Tick(1f / 60f, 0, 0, false);
        check(fleeing.CombatLocked && Vector2.Distance(beforeRetreat, fleeing.ResidentPosition(Torren)) > .25f &&
            fleeing.ResidentActivity(Torren) == "Getting to shelter", "a bystander moves toward shelter while the fight is ongoing");

        var ready = FinalBlow(nearWitness);
        var lethal = Restore(ready);
        check(lethal.CombatCommand("attack") && lethal.CombatCommand("continue") &&
            State(lethal, Mara).Status == "dead" &&
            State(lethal, Torren) is { ViolenceMemory: "killing-witnessed", WitnessedKilling: true, Trust: -4, Disposition: "hostile" } &&
            State(lethal, Torren).Actions.SequenceEqual(new[] { "return-property" }),
            "a visible lethal blow leaves the survivor with a distinct memory and only practical restitution");
        check(Choose(lethal, "apologize", Torren) is { Code: "apology-refused", State.Trust: -4 } &&
            Choose(lethal, "charm", Torren) is { Code: "not-available", State.SpellSlots: 2 } &&
            Choose(lethal, "return-property", Torren) is { Code: "property-returned-under-threat", State.Trust: -4 },
            "apologies and magic cannot reset a witnessed killing, and returning an item leaves the boundary intact");
        var lethalReload = Restore(Capture(lethal) with
        {
            ResidentClock = Capture(lethal).ResidentClock with { Hours = lethal.ResidentTimeHours + 24 },
        });
        check(State(lethalReload, Torren) is { ViolenceMemory: "killing-witnessed", Trust: -4, Actions.Length: 0 },
            "the witness keeps the memory through reload and a full day passing");

        var nonlethal = Restore(ready);
        check(nonlethal.CombatCommand("subdue") && nonlethal.CombatCommand("continue") &&
            State(nonlethal, Torren) is { ViolenceMemory: "knockout-witnessed", WitnessedKilling: false } &&
            Choose(nonlethal, "apologize", Torren).Code == "apology-refused",
            "watching someone get knocked out also closes apologies without treating it as a death");

        var absent = Restore(ready);
        absent.SetResidentCombatPosition(Torren, Vale.NearestStandable(new Vector2(-19, 7), built: false));
        check(absent.CombatCommand("attack") && absent.CombatCommand("continue") &&
            State(Journey.Load(absent.SaveGame()), Torren) is { ViolenceMemory: "assault-witnessed", WitnessedKilling: false },
            "a witness who leaves before the fatal blow only remembers what they saw, even after reloading");

        var legacyViolence = Capture(absent);
        var migratedViolence = Restore(legacyViolence with
        {
            Residents = legacyViolence.Residents with
            {
                Entries = legacyViolence.Residents.Entries.Select(entry => entry.Site == Torren
                    ? entry with { WitnessedOutcome = null, Trust = 0, Apologized = true } : entry).ToArray(),
            },
        });
        check(State(Journey.Load(migratedViolence.SaveGame()), Torren) is
            { ViolenceMemory: "killing-suspected", WitnessedKilling: false, Disposition: "hostile", Trust: -4 },
            "an older save combines a known assault and death without pretending the witness saw the fatal blow");

        var downed = Fixture(1);
        downed.ResidentCombatResolved(Mara, true, false);
        check(State(downed) is { Status: "unconscious", Assaulted: true, RecoveryInHours: >= 1 and <= 4 } &&
            Choose(downed, "flirt").Code == "unconscious", "a nonlethal defeat leaves the resident unconscious and unable to interact");
        var recovery = Capture(downed);
        check(State(Restore(recovery)).Status == "unconscious" &&
            State(Restore(recovery with { ResidentClock = recovery.ResidentClock with { Hours = recovery.ResidentClock.Hours + 4 } }))
                is { Status: "well", Assaulted: true, Disposition: "hostile" }, "nonlethal recovery persists through reload without erasing the assault");
        var awake = Restore(recovery with { ResidentClock = recovery.ResidentClock with { Hours = recovery.ResidentClock.Hours + 4 } });
        check(Choose(awake, "apologize") is { Code: "apology-refused", State.ViolenceMemory: "assaulted" },
            "the person attacked can recover physically without agreeing to resume friendly conversation");
        downed.ResidentCombatResolved(Mara, true, true);
        check(State(Journey.Load(downed.SaveGame())) is { Status: "dead", RecoveryInHours: 0 }, "lethal resident defeat is permanent");
    }

    static void CheckGrapple(Action<bool, string> check)
    {
        var held = Fixture(2);
        var grip = Choose(held, "grapple");
        check(grip is { Code: "grapple-held", Close: true, Roll: { Roll: 18, OpposedRoll: 10, OpposedModifier: 4, Total: 18, Dc: 14 } } &&
            held.HeldResidentSite == Mara && !held.CombatLocked && held.Hp == DndEncounter.PlayerMaxHp && held.ResidentCondition(Mara) == "well",
            "a higher Athletics check restrains Mara without dealing damage or starting combat");

        var start = held.Player;
        var residentStart = held.ResidentPosition(Mara);
        held.Tick(.18f, 0, 1, false);
        var delta = held.Player - start;
        check(delta.Length() > .07f && delta.Length() < .43f && held.HeldResidentSite == Mara &&
            Vector2.Distance(delta, held.ResidentPosition(Mara) - residentStart) < .01f,
            "an outdoor grapple moves both actors together at half pace without pulling them out of reach");

        var reloaded = Journey.Load(held.SaveGame());
        check(reloaded.HeldResidentSite == Mara && Vector2.Distance(reloaded.ResidentPosition(Mara), held.ResidentPosition(Mara)) < .01f &&
            Choose(reloaded, "grapple").Code == "not-available",
            "an active grapple and the next escape opportunity survive save without rerolling the opening contest");
        for (int i = 0; i < 43; i++) reloaded.Tick(.15f, 0, 0, false);
        check(reloaded.HeldResidentSite < 0 && !reloaded.CombatLocked && reloaded.ResidentCondition(Mara) == "well" &&
            reloaded.ResidentActivity(Mara).Contains("shelter"),
            "a successful later escape frees Mara and sends her running instead of forcing combat");

        var tied = Fixture(14);
        check(Choose(tied, "grapple") is { Code: "grapple-tied", Roll: { Roll: 6, OpposedRoll: 2, Total: 6, Dc: 6, Success: false } } &&
            tied.HeldResidentSite < 0 && !tied.CombatLocked,
            "an opening grapple tie preserves the unrestrained state");

        var fled = Fixture(1);
        var from = fled.ResidentPosition(Mara);
        check(Choose(fled, "grapple") is { Code: "grapple-resisted", Close: true } && !fled.CombatLocked &&
            State(fled).Assaulted && Capture(fled).Residents.Grapple.Flights.Any(flight => flight.Site == Mara),
            "a failed grab leaves an assault memory and Mara chooses a reachable route to safety");
        fled.Tick(.18f, 0, 0, false);
        check(Vector2.Distance(from, fled.ResidentPosition(Mara)) > .8f && fled.ResidentSnapshot()[11] == 3,
            "a fleeing villager runs rather than walking through the daily schedule");

        var flight = Capture(fled).Residents.Grapple.Flights.Single();
        var shelter = new Vector2(flight.X, flight.Z);
        for (int i = 0; i < 48 && Vector2.DistanceSquared(fled.ResidentPosition(Mara), shelter) > .01f; i++)
            fled.Tick(.15f, 0, 0, false);
        var pursuer = Restore(Capture(fled) with { X = shelter.X + .32f, Z = shelter.Y - 1.3f });
        for (int i = 0; i < 8; i++) pursuer.Tick(.15f, 0, 0, false);
        var reroute = Capture(pursuer).Residents.Grapple.Flights.SingleOrDefault();
        check(reroute != null && new Vector2(reroute.X, reroute.Z) != shelter && Math.Abs(reroute.Until - flight.Until) < .001 &&
            Vector2.DistanceSquared(pursuer.ResidentPosition(Mara), shelter) > .4f,
            "a pursued villager changes to another reachable shelter without resetting the flight window");

        var againstTorren = Restore(Capture(Fixture(1)) with { X = -5.22f, Z = -2.24f });
        check(Choose(againstTorren, "grapple", Torren) is { Code: "grapple-resisted", Roll.OpposedModifier: 5 } &&
            againstTorren.CombatLocked && againstTorren.CombatResidentSite == Torren && againstTorren.Hp == DndEncounter.PlayerMaxHp,
            "Torren resists with Athletics and rolls initiative to defend himself without a free hit");
    }

    static Save FinalBlow(Journey game)
    {
        var seed = Capture(game);
        var from = HexCoordinates.FromPosition(game.Player);
        var target = from.ImmediateNeighbors().Select(hex => hex.Center())
            .First(at => Vale.Segment(from.Center(), at, built: false));
        var witness = from.ImmediateNeighbors().Select(hex => hex.Center())
            .First(at => at != target && Vale.Segment(from.Center(), at, built: false) &&
                Vale.CombatLineOfSight(at, target, built: false));
        return seed with
        {
            Combat = seed.Combat with
            {
                Battle = seed.Combat.Battle with
                {
                    RandomState = 2, Turn = DndSide.Player, ActionAvailable = true, SentinelHp = 1,
                },
                PlayerX = from.Center().X, PlayerZ = from.Center().Y, GuardX = target.X, GuardZ = target.Y,
            },
            ResidentClock = seed.ResidentClock with
            {
                Locations = seed.ResidentClock.Locations.Select(location => location.Site == Torren
                    ? location with { X = witness.X, Z = witness.Y } : location).ToArray(),
            },
            Residents = seed.Residents with
            {
                Entries = seed.Residents.Entries.Select(entry => entry.Site == Torren
                    ? entry with { HasProperty = true } : entry).ToArray(),
            },
        };
    }
}
