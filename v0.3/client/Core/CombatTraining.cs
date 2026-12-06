using System.Linq;
using System.Collections.Generic;

namespace Tervain;

public sealed record SavedCombatTraining(bool Drilled = false, bool PaddedCoat = false, bool? CoatEquipped = null);

public sealed partial class Journey
{
    SavedCombatTraining training = new();

    SavedCombatTraining CaptureCombatTraining() => training;
    void LoadCombatTraining(SavedCombatTraining saved) => training = saved ?? new();

    // Older saves used ownership as the active equipment flag.
    public bool OwnsPaddedCoat => training.PaddedCoat;
    public bool PaddedCoatEquipped => OwnsPaddedCoat && training.CoatEquipped != false;
    public float TravelerMovementScale => (PaddedCoatEquipped ? .80f : 1f) * (Burdened ? .80f : 1f);

    // SRD 5.1 variant encumbrance for a Strength 12 traveler: over 5 x Strength pounds is encumbered.
    public const int CarryLimit = 60;
    static int ItemWeight(Item item) => item switch
    {
        Item.Wood or Item.Stone => 5,
        Item.Copper or Item.Pickaxe => 3,
        Item.Rope or Item.Hatchet or Item.Sickle or Item.Rabbit or Item.Cloth => 2,
        Item.RoastRabbit => 1,
        _ => 0,
    };
    public int CarriedWeight => PocketItems.Sum(i => Count((Item)i) * ItemWeight((Item)i));
    public bool Burdened => CarriedWeight > CarryLimit;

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
        | (Burdened ? DndReadiness.Burdened : DndReadiness.Untrained);

    bool EarnedCartersCoat => town.WagonFreed && (town.LandingLit || town.DispatchReturned);
    bool CanUseCombatTrainingSite(int site) =>
        site == WagonSite && town.WagonFreed && !HasWestbankJusticeNotice &&
        (!training.Drilled || (!training.PaddedCoat && EarnedCartersCoat));

    TownSiteView CombatTrainingSiteView(TownSiteView view)
    {
        if (view.Site != WagonSite || !town.WagonFreed) return view;
        return view with
        {
            Enabled = CanUseCombatTrainingSite(WagonSite),
            Action = !training.Drilled ? "Drill with the carters"
                : training.PaddedCoat ? "Carters’ practice yard" : "Collect the padded coat",
            Detail = HasWestbankJusticeNotice ? "The carters are withholding help while the complaint stands. Read the Westbank notice."
                : !training.Drilled ? "Spend an hour practicing footwork and using a hatchet. Training grants +2 Athletics and proficiency with your stone hatchet."
                : training.PaddedCoat ? "Your padded coat trades speed for 1 Armor Class. Equip it in the pack."
                : EarnedCartersCoat ? "The carters put aside a padded coat for you. It grants 1 Armor Class and slows your movement."
                : "Relight the landing marker or return the missing dispatch to earn a padded coat.",
        };
    }

    bool BeginCombatTrainingSite(int site)
    {
        if (!CanUseCombatTrainingSite(site)) return false;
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
    }
}
