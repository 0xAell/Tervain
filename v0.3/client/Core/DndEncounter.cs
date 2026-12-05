using System;
using System.Collections.Generic;
using System.Linq;

namespace Tervain;

public enum DndSide { Player, Sentinel }
public enum DndAction { Attack, Dash, Disengage, Dodge, Stand, Subdue }
public enum DndSpell { SacredFlame, GuidingBolt, CureWounds }
public enum DndOutcome { Ongoing, Victory, Defeat }
public enum DndOpponent { Sentinel, Torren, Mara }

internal sealed record DndSpellDefinition(DndSpell Spell, string Id, string Name, int Level, int RangeHexes,
    string Summary)
{
    public bool TargetsSelf => RangeHexes == 0;
}

public sealed record DndEvent(
    int Id,
    string Kind,
    DndSide Actor,
    string Message,
    int? Roll = null,
    int? OtherRoll = null,
    int? Bonus = null,
    int? Total = null,
    DndSide? Target = null,
    int? Damage = null,
    bool Critical = false,
    bool? Hit = null,
    int? TargetArmor = null,
    int? DamageDie = null,
    int? ExtraDamageDie = null,
    int? DamageBonus = null,
    int RollMode = 0,
    int? SaveDc = null,
    int[] Dice = null,
    int? Healing = null,
    int? OpposedTotal = null);

public sealed record DndBattleSave(
    uint RandomState,
    DndSide Turn,
    int Round,
    int PlayerInitiative,
    int SentinelInitiative,
    int PlayerHp,
    int SentinelHp,
    int Movement,
    bool ActionAvailable,
    bool PlayerReaction,
    bool SentinelReaction,
    bool PlayerDodge,
    bool SentinelDodge,
    bool Disengaging,
    int DeathSuccesses,
    int DeathFailures,
    bool PlayerProne,
    bool PlayerStable,
    bool PlayerDead,
    DndOutcome Outcome,
    int EventSequence,
    DndEvent[] Events,
    int SpellSlots = DndEncounter.MaxSpellSlots,
    int GuidingBoltExpiresRound = 0,
    DndOpponent Opponent = DndOpponent.Sentinel,
    bool PlayerHolding = false,
    bool OpponentHolding = false,
    bool OpponentSubdued = false);

// Combat, damage and conditions are implemented against the 2014 SRD 5.1.
// The Journey supplies line of sight and melee reach on the Vale's one-point steps.
public sealed class DndEncounter
{
    public const int PlayerMaxHp = 12;
    public const int SentinelMaxHp = 9;
    public const int PlayerArmor = 15;
    public const int SentinelArmor = 13;
    public const int SpeedFeet = 30;
    public const int HexFeet = 5;
    public const int SpeedHexes = SpeedFeet / HexFeet;
    public const int StandHexes = SpeedHexes / 2;
    public const int MaxSpellSlots = 2;
    const int PlayerDexterity = 2;
    const int PlayerAttackBonus = 5;
    const int PlayerDamageBonus = 3;
    const int PlayerAthletics = 5;
    const int SpellcastingModifier = 2;
    const int SpellAttackBonus = 4;
    internal const int SpellSaveDc = 12;
    const int EventLimit = 12;
    const uint DefaultSeed = 0x9e3779b9U;

    internal static readonly IReadOnlyList<DndSpellDefinition> Spells =
    [
        new(DndSpell.SacredFlame, "sacred-flame", "Sacred Flame", 0, 60 / HexFeet, "1d8 radiant on a failed Dexterity save."),
        new(DndSpell.GuidingBolt, "guiding-bolt", "Guiding Bolt", 1, 120 / HexFeet, "4d6 radiant on a hit. The next attack gains advantage."),
        new(DndSpell.CureWounds, "cure-wounds", "Cure Wounds", 1, 0, "Restore 1d8 + 2 HP to yourself."),
    ];

    sealed record OpponentStats(string Name, int MaxHp, int Armor, int Dexterity, int Athletics, int Acrobatics,
        int AttackBonus, int DamageBonus);

    static readonly OpponentStats Sentinel = new("Barrow sentinel", SentinelMaxHp, SentinelArmor, 1, 2, 1, 3, 1);
    static readonly OpponentStats Torren = new("Torren", 14, 12, 1, 4, 1, 4, 2);
    static readonly OpponentStats Mara = new("Mara Venn", 16, 13, 2, 1, 4, 4, 2);

    static OpponentStats StatsFor(DndOpponent opponent) => opponent switch
    {
        DndOpponent.Torren => Torren,
        DndOpponent.Mara => Mara,
        _ => Sentinel,
    };

    readonly Func<int, int> testDie;
    readonly List<DndEvent> events = [];
    readonly OpponentStats stats;
    uint randomState;
    int eventSequence;
    bool disengaging;
    int guidingBoltExpiresRound;

    public DndSide Turn { get; private set; }
    public int Round { get; private set; } = 1;
    public int PlayerInitiative { get; private set; }
    public int SentinelInitiative { get; private set; }
    public DndSide First => PlayerInitiative >= SentinelInitiative ? DndSide.Player : DndSide.Sentinel;
    public int PlayerHp { get; private set; }
    public int SentinelHp { get; private set; }
    public int OpponentHp => SentinelHp;
    public DndOpponent Opponent { get; }
    public string OpponentName => stats.Name;
    public int OpponentMaxHp => stats.MaxHp;
    public int OpponentArmor => stats.Armor;
    public bool PlayerHolding { get; private set; }
    public bool OpponentHolding { get; private set; }
    public bool OpponentSubdued { get; private set; }
    public int Movement { get; private set; }
    public bool ActionAvailable { get; private set; }
    public bool PlayerReaction { get; private set; } = true;
    public bool SentinelReaction { get; private set; } = true;
    public bool PlayerDodge { get; private set; }
    public bool SentinelDodge { get; private set; }
    public bool Disengaging => disengaging;
    public int DeathSuccesses { get; private set; }
    public int DeathFailures { get; private set; }
    public bool PlayerProne { get; private set; }
    public bool PlayerStable { get; private set; }
    public bool PlayerDead { get; private set; }
    public int SpellSlots { get; private set; } = MaxSpellSlots;
    public DndOutcome Outcome { get; private set; }
    public IReadOnlyList<DndEvent> Events => events;
    public DndEvent LastEvent => events.Count == 0 ? null : events[^1];

    public DndEncounter(uint seed, int playerHp = PlayerMaxHp, DndOpponent opponent = DndOpponent.Sentinel,
        int spellSlots = MaxSpellSlots)
        : this(seed, playerHp, opponent, spellSlots, null) { }

    internal DndEncounter(Func<int, int> die, int playerHp = PlayerMaxHp, DndOpponent opponent = DndOpponent.Sentinel)
        : this(DefaultSeed, playerHp, opponent, MaxSpellSlots, die ?? throw new ArgumentNullException(nameof(die))) { }

    DndEncounter(uint seed, int playerHp, DndOpponent opponent, int spellSlots, Func<int, int> die)
    {
        testDie = die;
        Opponent = opponent;
        stats = StatsFor(Opponent);
        SentinelHp = stats.MaxHp;
        SpellSlots = Math.Clamp(spellSlots, 0, MaxSpellSlots);
        randomState = seed == 0 ? DefaultSeed : seed;
        PlayerHp = Math.Clamp(playerHp, 0, PlayerMaxHp);
        PlayerProne = PlayerHp == 0;
        PlayerReaction = PlayerHp > 0;
        PlayerInitiative = Initiative(DndSide.Player, PlayerDexterity);
        SentinelInitiative = Initiative(DndSide.Sentinel, stats.Dexterity);
        StartTurn(First);
    }

    DndEncounter(DndBattleSave save)
    {
        Opponent = save.Opponent;
        stats = StatsFor(Opponent);
        randomState = save.RandomState == 0 ? DefaultSeed : save.RandomState;
        PlayerInitiative = Math.Clamp(save.PlayerInitiative, 1 + PlayerDexterity, 20 + PlayerDexterity);
        SentinelInitiative = Math.Clamp(save.SentinelInitiative, 1 + stats.Dexterity, 20 + stats.Dexterity);
        Turn = IsSide(save.Turn) ? save.Turn : First;
        Round = Math.Max(1, save.Round);
        PlayerHp = Math.Clamp(save.PlayerHp, 0, PlayerMaxHp);
        SentinelHp = Math.Clamp(save.SentinelHp, 0, stats.MaxHp);
        PlayerStable = PlayerHp == 0 && save.PlayerStable;
        PlayerDead = PlayerHp == 0 && !PlayerStable && save.PlayerDead;
        PlayerProne = PlayerHp == 0 || save.PlayerProne;
        DeathSuccesses = PlayerHp == 0 && !PlayerStable ? Math.Clamp(save.DeathSuccesses, 0, 2) : 0;
        DeathFailures = PlayerHp == 0 && !PlayerStable ? Math.Clamp(save.DeathFailures, 0, PlayerDead ? 3 : 2) : 0;
        Outcome = SentinelHp == 0 ? DndOutcome.Victory
            : PlayerStable || PlayerDead ? DndOutcome.Defeat : DndOutcome.Ongoing;
        OpponentSubdued = Outcome == DndOutcome.Victory && save.OpponentSubdued;
        if (Outcome == DndOutcome.Ongoing && PlayerHp > 0)
        {
            PlayerHolding = save.PlayerHolding;
            OpponentHolding = save.OpponentHolding;
        }
        bool canAct = Outcome == DndOutcome.Ongoing && IsConscious(Turn);
        // Active journeys through 0.7.1 saved this budget in feet. Keep that wire unit.
        Movement = canAct && !IsGrappled(Turn) ? Math.Clamp(save.Movement / HexFeet, 0, SpeedHexes * 2) : 0;
        ActionAvailable = canAct && save.ActionAvailable;
        disengaging = canAct && save.Disengaging;
        PlayerReaction = PlayerHp > 0 && save.PlayerReaction;
        SentinelReaction = SentinelHp > 0 && save.SentinelReaction;
        PlayerDodge = PlayerHp > 0 && save.PlayerDodge;
        SentinelDodge = SentinelHp > 0 && save.SentinelDodge;
        SpellSlots = Math.Clamp(save.SpellSlots, 0, MaxSpellSlots);
        if (Outcome == DndOutcome.Ongoing && save.GuidingBoltExpiresRound >= Round &&
            (long)save.GuidingBoltExpiresRound <= (long)Round + 1)
            guidingBoltExpiresRound = save.GuidingBoltExpiresRound;
        events.AddRange((save.Events ?? []).Where(entry => entry is { Id: > 0 }).TakeLast(EventLimit));
        eventSequence = Math.Max(Math.Max(0, save.EventSequence), events.Count == 0 ? 0 : events.Max(entry => entry.Id));
    }

    public DndBattleSave Capture() => new(randomState, Turn, Round, PlayerInitiative, SentinelInitiative, PlayerHp,
        SentinelHp, Movement * HexFeet, ActionAvailable, PlayerReaction, SentinelReaction, PlayerDodge, SentinelDodge,
        disengaging, DeathSuccesses, DeathFailures, PlayerProne, PlayerStable, PlayerDead, Outcome, eventSequence,
        events.ToArray(), SpellSlots, guidingBoltExpiresRound, Opponent, PlayerHolding, OpponentHolding, OpponentSubdued);

    public static DndEncounter Restore(DndBattleSave save) => save == null ? null : new(save);

    public bool IsHolding(DndSide actor) => actor == DndSide.Player ? PlayerHolding : OpponentHolding;
    public bool IsGrappled(DndSide actor) => IsHolding(Other(actor));

    public bool TryStep(DndSide actor, bool fromMeleeReach, bool toMeleeReach)
    {
        if (!CanTakeTurn(actor) || IsGrappled(actor) || Movement == 0) return false;
        var opponent = Other(actor);
        if (!disengaging && !IsHolding(actor) && fromMeleeReach && !toMeleeReach && CanReact(opponent))
        {
            SetReaction(opponent, false);
            Attack(opponent, opportunity: true);
            if (!CanTakeTurn(actor)) return false;
        }
        Movement--;
        return true;
    }

    public bool TryAction(DndSide actor, DndAction action, bool inMeleeReach)
    {
        if (!CanTakeTurn(actor)) return false;
        if (action == DndAction.Stand)
        {
            if (actor != DndSide.Player || !PlayerProne || Movement < StandHexes) return false;
            Movement -= StandHexes;
            PlayerProne = false;
            Record("stand", actor, $"Traveler spends {StandHexes} movement to stand up.");
            return true;
        }
        if (!ActionAvailable || ((action is DndAction.Attack or DndAction.Subdue) && !inMeleeReach) ||
            (action == DndAction.Subdue && actor != DndSide.Player) ||
            ((action is DndAction.Dash or DndAction.Dodge) && IsGrappled(actor))) return false;
        switch (action)
        {
            case DndAction.Attack:
            case DndAction.Subdue:
                ActionAvailable = false;
                Attack(actor, opportunity: false, subdue: action == DndAction.Subdue);
                return true;
            case DndAction.Dash:
                Movement += SpeedHexes;
                Record("dash", actor, $"{Name(actor)} dashes and gains {SpeedHexes} movement.");
                break;
            case DndAction.Disengage:
                disengaging = true;
                Record("disengage", actor, $"{Name(actor)} disengages.");
                break;
            case DndAction.Dodge:
                SetDodge(actor, true);
                Record("dodge", actor, $"{Name(actor)} takes the Dodge action.");
                break;
            default:
                return false;
        }
        ActionAvailable = false;
        return true;
    }

    public bool EndTurn(DndSide actor)
    {
        if (Outcome != DndOutcome.Ongoing || Turn != actor) return false;
        if (actor == DndSide.Player && guidingBoltExpiresRound == Round) guidingBoltExpiresRound = 0;
        var next = Other(actor);
        if (next == First && Round < int.MaxValue) Round++;
        StartTurn(next);
        return true;
    }

    public bool CanGrapple(DndSide actor, bool inMeleeReach, bool hasFreeHand = true) =>
        CanTakeTurn(actor) && ActionAvailable && inMeleeReach && hasFreeHand && !IsHolding(actor) && IsConscious(Other(actor));

    public bool TryGrapple(DndSide actor, bool inMeleeReach, bool hasFreeHand = true)
    {
        if (!CanGrapple(actor, inMeleeReach, hasFreeHand)) return false;
        var target = Other(actor);
        ActionAvailable = false;
        int bonus = Athletics(actor);
        var defense = BestWrestlingSkill(target);
        if (GrappleContest("grapple", actor, "attempts a grapple", bonus, "Athletics", target, defense.Bonus, defense.Name))
            SetHolding(actor, true);
        return true;
    }

    public bool CanEscape(DndSide actor) => CanTakeTurn(actor) && ActionAvailable && IsGrappled(actor);

    public bool TryEscape(DndSide actor)
    {
        if (!CanEscape(actor)) return false;
        ActionAvailable = false;
        var grappler = Other(actor);
        var escape = BestWrestlingSkill(actor);
        if (GrappleContest("escape", actor, "tries to escape", escape.Bonus, escape.Name, grappler, Athletics(grappler), "Athletics"))
            SetHolding(grappler, false);
        return true;
    }

    public bool TryRelease(DndSide actor)
    {
        if (Outcome != DndOutcome.Ongoing || !IsConscious(actor) || !IsHolding(actor)) return false;
        SetHolding(actor, false);
        Record("release", actor, $"{Name(actor)} releases {Name(Other(actor))}.", target: Other(actor), hit: true);
        return true;
    }

    bool GrappleContest(string kind, DndSide actor, string action, int bonus, string skill,
        DndSide target, int opposingBonus, string opposingSkill)
    {
        int roll = Roll(20), opposingRoll = Roll(20);
        int total = roll + bonus, opposingTotal = opposingRoll + opposingBonus;
        bool success = total > opposingTotal;
        string result = success ? "Success." : total == opposingTotal ? "Tie. Nothing changes." : "Failed.";
        Record(kind, actor,
            $"{Name(actor)} {action}. {skill} {roll} + {bonus} = {total} against {Name(target)}’s {opposingSkill} {opposingRoll} + {opposingBonus} = {opposingTotal}. {result}",
            roll, opposingRoll, bonus, total, target, hit: success, opposedTotal: opposingTotal);
        return success;
    }

    int Athletics(DndSide actor) => actor == DndSide.Player ? PlayerAthletics : stats.Athletics;

    (int Bonus, string Name) BestWrestlingSkill(DndSide actor)
    {
        int athletics = Athletics(actor);
        int acrobatics = actor == DndSide.Player ? PlayerDexterity : stats.Acrobatics;
        return acrobatics > athletics ? (acrobatics, "Acrobatics") : (athletics, "Athletics");
    }

    void SetHolding(DndSide actor, bool holding)
    {
        var target = Other(actor);
        bool wasGrappled = IsGrappled(target);
        if (actor == DndSide.Player) PlayerHolding = holding;
        else OpponentHolding = holding;
        if (holding) SetDodge(target, false);
        if (Turn == target && IsConscious(target) && wasGrappled != holding)
            Movement = holding ? 0 : SpeedHexes;
    }

    internal string SpellBlock(DndSpellDefinition spell, int distanceHexes, bool hasLineOfSight)
    {
        if (Outcome != DndOutcome.Ongoing) return "Combat has ended.";
        if (Turn != DndSide.Player) return "Wait for your turn.";
        if (PlayerHp == 0) return "The Traveler is down.";
        if (!ActionAvailable) return "Your action is already spent.";
        if (SpellSlots < spell.Level) return "No first-level spell slots remain.";
        if (spell.TargetsSelf) return null;
        if (!hasLineOfSight) return "Your opponent is out of sight.";
        return distanceHexes <= 0 || distanceHexes > spell.RangeHexes ? "Your opponent is out of range." : null;
    }

    public bool CanCastSpell(DndSpell spell, int distanceHexes, bool hasLineOfSight) =>
        Spells.FirstOrDefault(entry => entry.Spell == spell) is { } entry && SpellBlock(entry, distanceHexes, hasLineOfSight) == null;

    public bool TryCastSpell(DndSpell spell, int distanceHexes, bool hasLineOfSight) =>
        Spells.FirstOrDefault(entry => entry.Spell == spell) is { } definition &&
        TryCastSpell(definition, distanceHexes, hasLineOfSight, out _);

    internal bool TryCastSpell(DndSpellDefinition definition, int distanceHexes, bool hasLineOfSight, out string reason)
    {
        reason = SpellBlock(definition, distanceHexes, hasLineOfSight);
        if (reason != null) return false;
        ActionAvailable = false;
        SpellSlots -= definition.Level;
        switch (definition.Spell)
        {
            case DndSpell.SacredFlame:
                CastSacredFlame();
                break;
            case DndSpell.GuidingBolt:
                CastGuidingBolt(distanceHexes == 1);
                break;
            case DndSpell.CureWounds:
                CastCureWounds();
                break;
        }
        return true;
    }

    void CastSacredFlame()
    {
        int roll = Roll(20);
        int? other = SentinelDodge ? Roll(20) : null;
        int total = Math.Max(roll, other ?? roll) + stats.Dexterity;
        int? damage = total < SpellSaveDc ? Roll(8) : null;
        string result = damage.HasValue ? $"{damage} radiant damage." : $"{OpponentName} evades the flame.";
        Record("sacred-flame", DndSide.Player,
            $"Traveler casts Sacred Flame. {OpponentName} Dexterity save {DescribeRoll(roll, other, total - stats.Dexterity)} + {stats.Dexterity} = {total} against DC {SpellSaveDc}. {result}",
            roll, other, stats.Dexterity, total, DndSide.Sentinel, damage, hit: damage.HasValue,
            damageDie: damage, rollMode: other.HasValue ? 1 : 0, saveDc: SpellSaveDc);
        if (damage.HasValue) ApplyDamage(DndSide.Sentinel, damage.Value, critical: false);
    }

    void CastGuidingBolt(bool hostileAdjacent)
    {
        var attack = RollAttack(SpendGuidingBolt(), hostileAdjacent || PlayerProne || SentinelDodge, SpellAttackBonus, stats.Armor);
        int[] dice = attack.Hit ? new int[attack.Critical ? 8 : 4] : [];
        for (int i = 0; i < dice.Length; i++) dice[i] = Roll(6);
        int? damage = attack.Hit ? dice.Sum() : null;
        string result = attack.Critical ? $"Critical hit, {damage} radiant damage."
            : attack.Hit ? $"{damage} radiant damage." : "Miss.";
        if (damage < SentinelHp) result += $" The next attack against {OpponentName} has advantage through the end of Traveler’s next turn.";
        Record("guiding-bolt", DndSide.Player,
            $"Traveler casts Guiding Bolt. {DescribeRoll(attack.Roll, attack.Other, attack.Total - SpellAttackBonus)} + {SpellAttackBonus} = {attack.Total} against AC {stats.Armor}. {result}",
            attack.Roll, attack.Other, SpellAttackBonus, attack.Total, DndSide.Sentinel, damage, attack.Critical,
            attack.Hit, stats.Armor, rollMode: attack.Mode, dice: dice);
        if (damage is int dealt)
        {
            ApplyDamage(DndSide.Sentinel, dealt, attack.Critical);
            if (Outcome == DndOutcome.Ongoing) guidingBoltExpiresRound = Round < int.MaxValue ? Round + 1 : Round;
        }
    }

    void CastCureWounds()
    {
        int die = Roll(8);
        int amount = die + SpellcastingModifier;
        int recovered = Math.Min(PlayerMaxHp - PlayerHp, amount);
        PlayerHp += recovered;
        Record("cure-wounds", DndSide.Player, $"Traveler casts Cure Wounds. {die} + {SpellcastingModifier} = {amount}. Restores {recovered} HP.",
            roll: die, bonus: SpellcastingModifier, total: amount, target: DndSide.Player, hit: true, healing: recovered);
    }

    bool SpendGuidingBolt()
    {
        if (guidingBoltExpiresRound == 0) return false;
        guidingBoltExpiresRound = 0;
        return true;
    }

    void StartTurn(DndSide actor)
    {
        Turn = actor;
        disengaging = false;
        SetDodge(actor, false);
        Record("turn", actor, $"Round {Round} · {Name(actor)}.");
        if (actor == DndSide.Player && PlayerHp == 0) DeathSave();
        bool awake = Outcome == DndOutcome.Ongoing && IsConscious(actor);
        SetReaction(actor, awake);
        Movement = awake && !IsGrappled(actor) ? SpeedHexes : 0;
        ActionAvailable = awake;
    }

    int Initiative(DndSide actor, int dexterity)
    {
        int roll = Roll(20), total = roll + dexterity;
        Record("initiative", actor, $"{Name(actor)} rolls initiative. {roll} + {dexterity} = {total}.",
            roll: roll, bonus: dexterity, total: total);
        return total;
    }

    void Attack(DndSide actor, bool opportunity, bool subdue = false)
    {
        var target = Other(actor);
        bool targetUnconscious = actor == DndSide.Sentinel && PlayerHp == 0;
        bool advantage = actor == DndSide.Sentinel && (PlayerProne || targetUnconscious);
        if (actor == DndSide.Player) advantage = SpendGuidingBolt();
        bool disadvantage = actor == DndSide.Player && PlayerProne
            || (target == DndSide.Player ? PlayerDodge : SentinelDodge);
        bool player = actor == DndSide.Player;
        int armor = player ? stats.Armor : PlayerArmor;
        int bonus = player ? PlayerAttackBonus : stats.AttackBonus;
        var (roll, other, mode, total, hit, naturalCritical) = RollAttack(advantage, disadvantage, bonus, armor);
        bool critical = hit && (naturalCritical || targetUnconscious);
        int damageBonus = player ? PlayerDamageBonus : stats.DamageBonus;
        int faces = player ? 8 : 6;
        int? damageDie = hit ? Roll(faces) : null;
        int? extraDie = critical ? Roll(faces) : null;
        int? damage = hit ? damageDie.Value + (extraDie ?? 0) + damageBonus : null;

        string action = opportunity ? "makes an opportunity attack" : subdue ? "strikes to subdue" : "attacks";
        string rolls = DescribeRoll(roll, other, total - bonus);
        string result = critical ? $"Critical hit, {damage} damage." : hit ? $"{damage} damage." : "Miss.";
        if (player && subdue && damage >= SentinelHp) result += $" {OpponentName} falls unconscious and stable.";
        if (target == DndSide.Player && damage is int dealt)
        {
            if (dealt - PlayerHp >= PlayerMaxHp) result += " Traveler dies from massive damage.";
            else if (PlayerHp == 0 && DeathFailures + (critical ? 2 : 1) >= 3) result += " Traveler dies.";
            else if (PlayerHp > 0 && dealt >= PlayerHp) result += " Traveler falls unconscious.";
        }
        Record(opportunity ? "opportunity" : "attack", actor,
            $"{Name(actor)} {action}. {rolls} + {bonus} = {total} against AC {armor}. {result}",
            roll, other, bonus, total, target, damage, critical, hit, armor, damageDie, extraDie,
            hit ? damageBonus : null, mode);
        if (damage.HasValue) ApplyDamage(target, damage.Value, critical, subdue);
    }

    (int Roll, int? Other, int Mode, int Total, bool Hit, bool Critical) RollAttack(bool advantage, bool disadvantage, int bonus, int armor)
    {
        int mode = (advantage ? 1 : 0) - (disadvantage ? 1 : 0);
        int roll = Roll(20);
        int? other = mode == 0 ? null : Roll(20);
        int chosen = mode > 0 ? Math.Max(roll, other.Value) : mode < 0 ? Math.Min(roll, other.Value) : roll;
        int total = chosen + bonus;
        bool hit = chosen == 20 || (chosen != 1 && total >= armor);
        return (roll, other, mode, total, hit, chosen == 20);
    }

    static string DescribeRoll(int roll, int? other, int chosen) => other.HasValue ? $"{roll}/{other} → {chosen}" : roll.ToString();

    void ApplyDamage(DndSide target, int damage, bool critical, bool subdue = false)
    {
        if (target == DndSide.Sentinel)
        {
            SentinelHp = Math.Max(0, SentinelHp - damage);
            if (SentinelHp == 0)
            {
                OpponentSubdued = subdue;
                SentinelReaction = false;
                SentinelDodge = false;
                Finish(DndOutcome.Victory);
            }
            return;
        }

        int was = PlayerHp;
        PlayerHp = Math.Max(0, was - damage);
        if (PlayerHp > 0) return;
        SetHolding(DndSide.Player, false);
        SetHolding(DndSide.Sentinel, false);
        PlayerProne = true;
        PlayerReaction = false;
        PlayerDodge = false;
        if (Turn == DndSide.Player)
        {
            Movement = 0;
            ActionAvailable = false;
            disengaging = false;
        }
        if (damage - was >= PlayerMaxHp)
        {
            PlayerDead = true;
            Finish(DndOutcome.Defeat);
        }
        else if (was == 0)
        {
            DeathFailures += critical ? 2 : 1;
            if (DeathFailures >= 3)
            {
                DeathFailures = 3;
                PlayerDead = true;
                Finish(DndOutcome.Defeat);
            }
        }
    }

    void DeathSave()
    {
        int roll = Roll(20);
        string result;
        if (roll == 20)
        {
            PlayerHp = 1;
            DeathFailures = DeathSuccesses = 0;
            result = "Traveler regains 1 HP and is prone.";
        }
        else if (roll >= 10)
        {
            DeathSuccesses++;
            if (DeathSuccesses == 3)
            {
                DeathSuccesses = DeathFailures = 0;
                PlayerStable = true;
                Finish(DndOutcome.Defeat);
                result = "Traveler stabilizes and remains unconscious.";
            }
            else result = $"Success {DeathSuccesses}/3.";
        }
        else
        {
            DeathFailures = Math.Min(3, DeathFailures + (roll == 1 ? 2 : 1));
            if (DeathFailures == 3)
            {
                PlayerDead = true;
                Finish(DndOutcome.Defeat);
                result = "Traveler dies.";
            }
            else result = $"Failure {DeathFailures}/3.";
        }
        Record("death-save", DndSide.Player, $"Death save {roll}. {result}",
            roll: roll, bonus: 0, total: roll, hit: roll >= 10);
    }

    void Finish(DndOutcome outcome)
    {
        Outcome = outcome;
        Movement = 0;
        ActionAvailable = false;
        disengaging = false;
        guidingBoltExpiresRound = 0;
        PlayerHolding = OpponentHolding = false;
    }

    int Roll(int faces)
    {
        if (testDie != null) return testDie(faces);

        uint bound = uint.MaxValue - uint.MaxValue % (uint)faces;
        do
        {
            randomState ^= randomState << 13;
            randomState ^= randomState >> 17;
            randomState ^= randomState << 5;
        } while (randomState > bound);
        return 1 + (int)((randomState - 1) % (uint)faces);
    }

    void Record(string kind, DndSide actor, string message, int? roll = null, int? other = null,
        int? bonus = null, int? total = null, DndSide? target = null, int? damage = null, bool critical = false,
        bool? hit = null, int? armor = null, int? damageDie = null, int? extraDie = null, int? damageBonus = null,
        int rollMode = 0, int? saveDc = null, int[] dice = null, int? healing = null, int? opposedTotal = null)
    {
        if (events.Count == EventLimit) events.RemoveAt(0);
        if (eventSequence < int.MaxValue) eventSequence++;
        events.Add(new(eventSequence, kind, actor, message, roll, other, bonus, total, target, damage, critical, hit,
            armor, damageDie, extraDie, damageBonus, rollMode, saveDc, dice, healing, opposedTotal));
    }

    bool CanTakeTurn(DndSide actor) => Outcome == DndOutcome.Ongoing && Turn == actor && IsConscious(actor);
    bool IsConscious(DndSide actor) => actor == DndSide.Player ? PlayerHp > 0 : SentinelHp > 0;
    bool CanReact(DndSide actor) => IsConscious(actor) && (actor == DndSide.Player ? PlayerReaction : SentinelReaction);
    static DndSide Other(DndSide actor) => actor == DndSide.Player ? DndSide.Sentinel : DndSide.Player;
    static bool IsSide(DndSide side) => side is DndSide.Player or DndSide.Sentinel;
    string Name(DndSide actor) => actor == DndSide.Player ? "Traveler" : OpponentName;

    void SetReaction(DndSide actor, bool available)
    {
        if (actor == DndSide.Player) PlayerReaction = available;
        else SentinelReaction = available;
    }

    void SetDodge(DndSide actor, bool active)
    {
        if (actor == DndSide.Player) PlayerDodge = active;
        else SentinelDodge = active;
    }
}
