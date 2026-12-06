using System.Collections.Generic;

namespace Tervain;

public sealed record SavedCombatTraining(bool Drilled = false, bool PaddedCoat = false);

public sealed partial class Journey
{
    SavedCombatTraining training = new();

    SavedCombatTraining CaptureCombatTraining() => training;
    void LoadCombatTraining(SavedCombatTraining saved) => training = saved ?? new();

    DndReadiness TravelerReadiness => (Count(Item.Hatchet) > 0 ? DndReadiness.StoneHatchet : DndReadiness.Untrained)
        | (training.Drilled ? DndReadiness.Drilled : DndReadiness.Untrained)
        | (training.PaddedCoat ? DndReadiness.PaddedCoat : DndReadiness.Untrained);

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
                : training.PaddedCoat ? "You drilled here and earned a padded coat."
                : EarnedCartersCoat ? "The carters put aside a padded coat for the work you did. It raises your Armor Class by 1."
                : "Relight the landing marker or return the missing dispatch to earn a padded coat.",
        };
    }

    bool BeginCombatTrainingSite(int site)
    {
        if (!CanUseCombatTrainingSite(site)) return false;
        bool drills = !training.Drilled;
        bool coat = !training.PaddedCoat && EarnedCartersCoat;
        if (drills) UpdateResidentClock(1);
        training = new(true, training.PaddedCoat || coat);
        Changed();
        Say("build", drills ? (coat ? "Drill complete. The carters hand you a padded coat."
            : "Drill complete. You can use a stone hatchet in a fight and brace against a grapple.")
            : "You put on the carters’ padded coat. Armor Class +1.");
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
