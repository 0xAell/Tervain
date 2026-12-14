using System.Collections.Generic;

namespace Tervain;

public sealed record SavedCombatTraining(bool Drilled = false, bool PaddedCoat = false, bool? CoatEquipped = null, bool BladeHoned = false);

public sealed partial class Journey
{
    SavedCombatTraining training = new();

    SavedCombatTraining CaptureCombatTraining() => training;
    void LoadCombatTraining(SavedCombatTraining saved) => training = saved ?? new();

    // Older saves used ownership as the active equipment flag.
    public bool OwnsPaddedCoat => training.PaddedCoat;
    public bool PaddedCoatEquipped => OwnsPaddedCoat && training.CoatEquipped != false;
    public bool BladeHoned => training.BladeHoned && Count(Item.Hatchet) > 0;
    public float TravelerMovementScale => PaddedCoatEquipped ? .80f : 1f;

    internal void ConsumeHonedBlade()
    {
        if (!training.BladeHoned) return;
        training = training with { BladeHoned = false };
        Changed();
    }

    public bool SetPaddedCoat(bool equipped)
    {
        if (!OwnsPaddedCoat || battle != null || HeldResidentSite >= 0 || Hp <= 0 || equipped == PaddedCoatEquipped)
            return false;
        training = training with { CoatEquipped = equipped };
        Changed();
        Say("hint", equipped ? "Padded coat on. Armor Class +1. Movement slowed."
                              : "Padded coat packed away. Full movement restored.");
        return true;
    }

    internal static float ResidentFlightPace(int site) => site == 5 ? 5.0f : 5.45f;

    DndReadiness TravelerReadiness => (Count(Item.Hatchet) > 0 ? DndReadiness.StoneHatchet : DndReadiness.Untrained)
        | (training.Drilled ? DndReadiness.Drilled : DndReadiness.Untrained)
        | (PaddedCoatEquipped ? DndReadiness.PaddedCoat : DndReadiness.Untrained)
        | (BladeHoned ? DndReadiness.HonedEdge : DndReadiness.Untrained);

    bool EarnedCartersCoat => town.WagonFreed && (town.LandingLit || town.DispatchReturned);
    bool NeedsCartersCoat => !training.PaddedCoat && EarnedCartersCoat;
    bool CanHoneAtWhetstone => training.Drilled && !NeedsCartersCoat && Count(Item.Hatchet) > 0 && !training.BladeHoned;
    bool CanUseCombatTrainingSite(int site) =>
        site == WagonSite && town.WagonFreed && !HasWestbankJusticeNotice &&
        (!training.Drilled || NeedsCartersCoat || CanHoneAtWhetstone);

    TownSiteView CombatTrainingSiteView(TownSiteView view)
    {
        if (view.Site != WagonSite || !town.WagonFreed) return view;
        return view with
        {
            Enabled = CanUseCombatTrainingSite(WagonSite),
            Action = !training.Drilled ? "Drill with the carters"
                : NeedsCartersCoat ? "Collect the padded coat"
                : CanHoneAtWhetstone ? "Hone hatchet at the whetstone"
                : "Carters’ practice yard",
            Detail = HasWestbankJusticeNotice ? "The carters are withholding help while the complaint stands. Read the Westbank notice."
                : !training.Drilled ? "Spend an hour practicing footwork and using a hatchet. Training grants +2 Athletics and proficiency with your stone hatchet."
                : NeedsCartersCoat ? "The carters put aside a padded coat for you. It grants 1 Armor Class and slows your movement."
                : CanHoneAtWhetstone ? "Grind a keen edge on the carters’ sandstone whetstone (+1 melee damage for your next fight)."
                : training.BladeHoned && Count(Item.Hatchet) > 0 ? "Your stone hatchet carries a fresh whetstone edge (+1 melee damage for your next fight)."
                : training.PaddedCoat ? "Your padded coat trades speed for 1 Armor Class. Bring a stone hatchet to use the whetstone."
                : "Relight the landing marker or return the missing dispatch to earn a padded coat.",
        };
    }

    bool BeginCombatTrainingSite(int site)
    {
        if (!CanUseCombatTrainingSite(site)) return false;
        if (CanHoneAtWhetstone)
        {
            training = training with { BladeHoned = true };
            Changed();
            Say("craft", "You hone your stone hatchet on the sandstone wheel. +1 melee damage for your next fight.");
            return true;
        }
        bool drills = !training.Drilled;
        bool coat = !training.PaddedCoat && EarnedCartersCoat;
        if (drills) AdvanceWorldTime(1);
        training = training with { Drilled = true, PaddedCoat = training.PaddedCoat || coat,
            CoatEquipped = coat ? true : training.CoatEquipped };
        Changed();
        Say("build", drills ? (coat ? "Drill complete. You put on the carters’ padded coat. Armor Class +1. Movement slowed."
            : "Drill complete. You can use a stone hatchet in a fight and brace against a grapple.")
            : "You put on the carters’ padded coat. Armor Class +1. Movement slowed.");
        return true;
    }

    IEnumerable<TownJobView> CombatTrainingJobs()
    {
        if (!town.WagonFreed) yield break;
        yield return new("carters-drill", "Drill with the carters",
            training.Drilled ? "Trained in Athletics and use of the stone hatchet."
            : HasWestbankJusticeNotice ? "The carters will reconsider after the Westbank complaint is settled."
            : "The carters are willing to drill you at the wagon for an hour.", WagonSite,
            training.Drilled ? "complete" : HasWestbankJusticeNotice ? "waiting" : "available");
        if (training.Drilled && Count(Item.Hatchet) > 0)
            yield return new("whetstone-hone", "The carters’ whetstone",
                training.BladeHoned ? "Your stone hatchet holds a keen whetstone edge (+1 melee damage)."
                : HasWestbankJusticeNotice ? "Settle the Westbank complaint before using the carters’ wheel."
                : "Hone your stone hatchet on the sandstone wheel beside the wagon (+1 melee damage).",
                WagonSite, training.BladeHoned ? "complete" : HasWestbankJusticeNotice ? "waiting" : "available");
    }
}
