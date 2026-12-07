using System;
using System.Linq;
using System.Collections.Generic;
using System.Numerics;
using System.Text.Json;
using Tervain;

internal static class ThreatSupportChecks
{
    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Load(Save data) => Journey.Load(JsonSerializer.Serialize(data, SaveContext.Default.Save));
    static EnemySupportView View(Journey game, string target = "sentinel") => JsonSerializer.Deserialize(
        game.EnemySupport(target), ThreatDisplayContext.Default.EnemySupportView);
    static CombatView Battle(Journey game) => JsonSerializer.Deserialize(game.ReadCombat(), CombatDisplayContext.Default.CombatView);

    static void Walk(Journey game, Vector2 to)
    {
        if (!game.Go(to.X, to.Y)) throw new Exception($"Failed to route to {to} from {game.Player}");
        for (int i = 0; i < 600 && game.Planned > 0 && !game.CombatLocked; i++) game.Tick(.1f, 0, 0, false);
    }

    public static void Run(Action<bool, string> check)
    {
        var original = Snapshot(new Journey());
        var seed = original with { Built = true, X = 4, Z = 0, CombatSeed = 3,
            Residents = original.Residents with { RandomState = 4 } };
        var actor = Load(seed);
        var distantScout = Load(seed with { X = -17, Z = 3 });
        check(View(distantScout) is { CanInsight: false, Insight: null } distantView &&
            distantView.InsightReason.Contains("hexes away. Move within 12 hexes") &&
            !distantScout.TryEnemyInsight("sentinel"),
            "scouting from outside the range explains both distances without rolling");
        check(View(actor, "torren") == null && View(actor, "not-a-target") == null && View(Load(original)) == null,
            "friendly residents, unknown ids and an absent sentinel cannot be assessed as enemies");
        check(!actor.TryRallyHelper("sentinel", "hunter") && !actor.SignalHelper("sentinel") &&
            View(actor).CanInsight && actor.TryEnemyInsight("sentinel") && View(actor).Insight is { Roll: 16, Success: true } &&
            !actor.TryEnemyInsight("sentinel") && Battle(actor) == null,
            "watching the crossing grants one Wisdom check without starting combat");
        check(!actor.TryRallyHelper("sentinel", "torren"), "a successful read does not let the traveler recruit across the river");
        Walk(actor, actor.ResidentPosition(5));
        check(actor.TryRallyHelper("sentinel", "torren") && View(actor).Helpers.Single(h => h.Id == "torren").Roll is { Roll: 20, Success: true }
            && !actor.TryRallyHelper("sentinel", "torren"), "talking to the ferryman wins one named volunteer with a real Charisma roll");
        var initial = View(actor).Ally;
        actor = Load(Snapshot(actor));
        check(View(actor).Ally is { Id: "torren", Stage: "following" } && !actor.SignalHelper("sentinel"),
            "a peaceful escort and both rolls survive reloading without firing or rerolling");
        Walk(actor, new(6.5f, 0));
        for (int i = 0; i < 120 && Battle(actor)?.Turn == "enemy"; i++) actor.Tick(.1f, 0, 0, false);
        var battle = Battle(actor);
        var ally = View(actor).Ally;
        var newAt = new Vector2(ally.X, ally.Z);
        check(battle?.Turn == "player" && Vector2.Distance(new(initial.X, initial.Z), newAt) > 6 &&
            actor.ResidentPosition(5) == newAt && Vale.CanStand(newAt, true),
            "the same ferryman walks from the west bank into a real sentinel encounter");
        var beforeShot = Snapshot(actor);
        var preview = View(actor);
        check(preview.CanSignal && preview.ShotPreview.Contains("Keeps your action.") && actor.SignalHelper("sentinel"),
            "a volunteer with a clear shot previews range and can respond to the traveler’s signal");
        var tooFar = Load(beforeShot with { ThreatSupport = beforeShot.ThreatSupport with {
            Ally = beforeShot.ThreatSupport.Ally with { X = -20, Z = 0 },
        } });
        check(!View(tooFar).CanSignal && View(tooFar).SignalReason.Contains("Maximum range is 24") &&
            !tooFar.SignalHelper("sentinel"), "an out-of-range sling names its limit and cannot spend the pledged shot");
        foreach (var (from, target, cover) in new (Vector2, Vector2, int)[] {
            (new(-10, -10), new(-2, -8), 2),
            (new(-10, 4), new(-2, -4), 5),
        })
        {
            var covered = Load(beforeShot with {
                Combat = beforeShot.Combat with { GuardX = target.X, GuardZ = target.Y },
                ThreatSupport = beforeShot.ThreatSupport with {
                    Ally = beforeShot.ThreatSupport.Ally with { X = from.X, Z = from.Y },
                },
            });
            var offer = View(covered);
            check(offer.CanSignal && offer.ShotPreview.Contains($"+{cover} AC") && covered.SignalHelper("sentinel") &&
                Snapshot(covered).Combat.Battle.Events.Any(e => e.Kind == "ally-sling" && e.TargetArmor == battle.Enemy.Ac + cover && e.CoverBonus == cover),
                $"a volunteer fires against the previewed +{cover} cover AC");
        }
        var result = Battle(actor);
        var shot = Snapshot(actor).Combat.Battle.Events.Single(e => e.Kind == "ally-sling");
        check(preview.ShotPreview.Contains("gives disadvantage") == (shot.RollMode == -1),
            "covering shot preview matches the attack’s actual disadvantage");
        check(shot.AllyId == "torren" && shot.Roll.HasValue && shot.Bonus == 3 && shot.TargetArmor == battle.Enemy.Ac &&
            result.Enemy.Hp == Math.Max(0, battle.Enemy.Hp - (shot.Damage ?? 0)) && result.Player.Action == battle.Player.Action &&
            result.Effects.Any(e => e.Actor == "torren" && e.OriginX == ally.X && e.OriginZ == ally.Z) &&
            !actor.SignalHelper("sentinel") && !Load(Snapshot(actor)).SignalHelper("sentinel"),
            "the helper’s ranged attack rolls against AC, applies real damage once, and preserves the traveler's action and shot origin");
        var restored = Load(beforeShot);
        check(restored.SignalHelper("sentinel") && Battle(restored).Enemy.Hp == result.Enemy.Hp, "an in-combat save preserves the pledged attack and combat RNG");

        var failed = Load(seed with { Residents = original.Residents with { RandomState = 1 } });
        check(failed.TryEnemyInsight("sentinel") && View(failed).Insight is { Success: false } && View(failed).Helpers.Length == 0 &&
            !Load(Snapshot(failed)).TryEnemyInsight("sentinel"), "an unsuccessful Insight roll stays failed on reload and unlocks no persuasion attempts");
        var combatCheck = Load(beforeShot with { ThreatSupport = null });
        check(Battle(combatCheck).Player.Action && combatCheck.TryEnemyInsight("sentinel") && !Battle(combatCheck).Player.Action &&
            !combatCheck.TryEnemyInsight("sentinel"), "reading an enemy during combat spends the traveler's action exactly once");
        var refusedSave = Snapshot(Load(seed)) with {
            Residents = original.Residents with { RandomState = 1 },
            ThreatSupport = new([new("sentinel", "", 16, 12, 0)], null, "")
        };
        var refused = Load(refusedSave);
        Walk(refused, refused.ResidentPosition(5));
        check(refused.TryRallyHelper("sentinel","torren") && View(refused).Helpers.Single(h => h.Id == "torren").Roll is { Success: false }
            && View(refused).Ally == null && !Load(Snapshot(refused)).TryRallyHelper("sentinel","torren"),
            "a failed persuasion spends the attempt and leaves the ferryman at his job");

        var hunterSave = refusedSave with { X = -18.8f, Z = 4.5f, Residents = original.Residents with { RandomState = 4 },
            ResidentClock = original.ResidentClock with { Hours = 7 + 52d / 60d } };
        var walker = Load(hunterSave with { X = 1.5f, Z = 0,
            ResidentClock = hunterSave.ResidentClock with { Hours = 8 + 12d / 60d } });
        bool beganApproach = walker.ApproachVolunteer("sentinel", "hunter");
        var firstDestination = walker.Destination;
        bool rerouted = false;
        for (int i = 0; i < 95; i++)
        {
            walker.Tick(.1f, 0, 0, false);
            rerouted |= walker.Planned > 0 && Vector2.Distance(firstDestination, walker.Destination) > .65f;
        }
        var hunterOffer = View(walker).Helpers.Single(h => h.Id == "hunter");
        check(beganApproach && rerouted && hunterOffer.Available && hunterOffer.Roll == null && Battle(walker) == null,
            $"a volunteer approach follows Sorel as he moves and leaves Persuasion to the traveler (started {beganApproach}, rerouted {rerouted}, available {hunterOffer.Available})");

        var hunting = Load(hunterSave);
        check(hunting.TryRallyHelper("sentinel","hunter") && View(hunting).Ally is { Id: "hunter" },
            "an available Sorel on the commonwood road can pledge a shortbow");
        var escortSave = Snapshot(hunting);
        var marketDay = Load(escortSave with { ResidentClock = escortSave.ResidentClock with { Hours = 8.1 } });
        var market = JsonSerializer.Deserialize(marketDay.ReadLivingVale(), LivingValeDisplayContext.Default.ValeLivingView);
        check(market.Supporter?.Id == "hunter" && market.Actors.Single(v => v.Id == "hunter") is { Visible:true, CarryCount:0, SupportStage:"following" }
            && !market.Events.Any(e => e.Actor == "hunter" && e.Kind == "delivery"), "a recruited hunter occupies one world position and cannot also deliver stock across town");

        var fixedDice = new Queue<int>([19, 1, 20, 5, 3, 1, 20]);
        var rules = new DndEncounter(_ => fixedDice.Dequeue());
        var critical = rules.CoveringShot("hunter", "Sorel", 1, 2, false);
        var distant = rules.CoveringShot("guard", "Ossa", 1, 2, true);
        check(critical is { Critical:true, Hit:true, Damage:10, DamageDie:5, ExtraDamageDie:3 } &&
            distant is { Hit:false, Roll:1, OtherRoll:20, RollMode:-1 } && rules.ActionAvailable,
            "a supporting shortbow doubles its dice on a critical, while a long-range sling takes the lower of two d20s");

        var local = Load(original with { Residents = original.Residents with { RandomState = 4 } });
        local.BeginResidentCombat(5);
        for (int i = 0; i < 120 && Battle(local)?.Turn == "enemy"; i++) local.Tick(.1f, 0, 0, false);
        check(View(local,"torren") != null && !local.TryRallyHelper("torren","guard"), "a villager in a confrontation can be selected without recruiting neighbors to attack him");
    }
}
