using System;
using System.Collections.Generic;
using System.Linq;

namespace Tervain;

public sealed record SavedFateAct(string Kind, int Site = -1);
public sealed record SavedValeFate(SavedFateAct[] Acts = null);

internal sealed record ValeGodView(string Name, string Domain, string Sign);
internal sealed record ValeFateView(ValeGodView[] Gods, string[] Concerns, int ShrineSite, string ShrineAction, string ShrineDetail);

public sealed partial class Journey
{
    internal const int FateShrineSite = 33;
    const string Nera = "Nera of the Ford", Brann = "Brann at the Hearth", Witness = "The Last Witness";
    readonly HashSet<SavedFateAct> fateActs = new();

    sealed record ShrineRite(string Action, string Detail, string Completion = null, int Subject = -1, Item? Offering = null);

    SavedValeFate CaptureValeFate() => new(fateActs.OrderBy(act => act.Kind, StringComparer.Ordinal)
        .ThenBy(act => act.Site).ToArray());

    void LoadValeFate(SavedValeFate saved)
    {
        foreach (var act in saved?.Acts ?? [])
        {
            if (act == null) continue;
            bool known = act.Site == -1
                ? act.Kind is "dispatch-returned" or "landing-lit" or "wagon-freed" or "watchword-kept" or "ford-grace" or "hearth-grace"
                : act.Site >= 5 && act.Site < Vale.Sites.Length && act.Kind is ("theft" or "return-property" or "coercion" or "assault"
                    or "restitution" or "killing" or "assault-vigil" or "coercion-vigil" or "killing-vigil");
            if (known) fateActs.Add(act);
        }
    }

    bool FateHas(string kind, int site = -1) => fateActs.Contains(new(kind, site));

    int FirstOutstanding(string kind, string fulfillment) => fateActs
        .Where(act => act.Kind == kind && !FateHas(fulfillment, act.Site) && (kind != "assault" || !FateHas("killing", act.Site)))
        .Select(act => act.Site).DefaultIfEmpty(-1).Min();

    bool HearthEarned => FateHas("dispatch-returned") || FateHas("landing-lit") || FateHas("wagon-freed");
    bool LifeTaken => fateActs.Any(act => act.Kind == "killing");
    bool WaterDebt => FirstOutstanding("theft", "return-property") >= 0 || FirstOutstanding("coercion", "coercion-vigil") >= 0;
    int OutstandingRestVigil
    {
        get
        {
            int death = FirstOutstanding("killing", "killing-vigil");
            return death >= 0 ? death : FirstOutstanding("assault", "assault-vigil");
        }
    }

    public bool FateRestInterrupted => OutstandingRestVigil >= 0;
    internal int FateRestHealth() => Math.Max(Hp, DndEncounter.PlayerMaxHp - (FateRestInterrupted ? 3 : 0));

    internal void RecordFateDeed(string kind, int site = -1)
    {
        string sign;
        bool reopened = false;
        switch (kind)
        {
            case "dispatch-returned" or "landing-lit" or "wagon-freed" when site == -1:
                sign = HearthEarned ? null : "At the wayside shrine, Brann’s cold hearth holds a live ember.";
                break;
            case "watchword-kept" when site == -1:
                sign = "Nera’s ford-stone rings once. You carried the watchword without drawing blood.";
                break;
            default:
                if (site < 5 || site >= Vale.Sites.Length) return;
                switch (kind)
                {
                    case "theft":
                        reopened = fateActs.Remove(new("return-property", site));
                        sign = "Nera’s pool goes still. The shrine asks you to return what you took.";
                        break;
                    case "return-property" when FateHas("theft", site):
                        sign = "A ripple crosses Nera’s pool. The stolen thing has found its way home.";
                        break;
                    case "coercion":
                        reopened = fateActs.Remove(new("coercion-vigil", site));
                        sign = "Something catches at the edge of your spell. Nera’s blessing recedes.";
                        break;
                    case "assault":
                        // A fresh assault reopens a vow that had been fulfilled.
                        reopened = fateActs.Remove(new("assault-vigil", site));
                        reopened |= fateActs.Remove(new("restitution", site));
                        sign = "The Last Witness remembers the harm. Your rest will be troubled until you make vigil.";
                        break;
                    case "restitution" when FateHas("assault", site):
                        sign = "The Last Witness has heard the settlement. There is still a vigil to keep.";
                        break;
                    case "killing":
                        sign = "The Last Witness keeps the dead person’s name. The shrine’s grace goes dark.";
                        break;
                    default: return;
                }
                break;
        }
        if (!fateActs.Add(new(kind, site)) && !reopened) return;
        Changed();
        if (sign != null) Say("fate", sign);
    }

    string RiteSubject(int site) => site == WatchwordSite ? "Sir Aldric Fen" : Vale.Sites[site].Name;

    ShrineRite ShrineOffering(string action, string detail, string completion, int subject, Item offering)
    {
        if (Count(offering) > 0) return new(action, detail, completion, subject, offering);
        return new("Read the shrine", $"Offering missing. {detail}");
    }

    ShrineRite NextFateRite()
    {
        int death = FirstOutstanding("killing", "killing-vigil");
        if (death >= 0)
            return ShrineOffering("Lay a memorial stone", $"Offer 1 stone for {RiteSubject(death)}. Mourning can settle your rest. The Last Witness keeps the name.",
                "killing-vigil", death, Item.Stone);
        int assault = FirstOutstanding("assault", "assault-vigil");
        if (assault >= 0)
        {
            if (FateHas("restitution", assault))
                return new("Keep vigil", $"Name the harm you did to {RiteSubject(assault)}. Their settlement is already on the ledger.", "assault-vigil", assault);
            return ShrineOffering("Leave a healing herb", $"Leave 1 river herb for those caring for {RiteSubject(assault)}. The vigil can settle your rest. The village keeps its own memory.",
                "assault-vigil", assault, Item.Herb);
        }
        if (!LifeTaken && HearthEarned && !FateHas("hearth-grace") && Hp < DndEncounter.PlayerMaxHp)
            return new("Warm yourself at Brann’s hearth", "Your work kept the roads and houses going. Brann offers one full recovery.", "hearth-grace");
        int theft = FirstOutstanding("theft", "return-property");
        if (theft >= 0)
            return new("Read the shrine", $"Return what you took from {RiteSubject(theft)} before asking Nera for her blessing.");
        int coercion = FirstOutstanding("coercion", "coercion-vigil");
        if (coercion >= 0)
            return ShrineOffering("Tie a rush at the ford-stone", $"Offer 1 bundle of rushes and name the will you took from {RiteSubject(coercion)}.",
                "coercion-vigil", coercion, Item.Reeds);
        if (LifeTaken)
            return new("Read the shrine", "The Last Witness still keeps the names. Your vigil has made rest possible. The shrine grants no gifts.");
        if (FateHas("watchword-kept") && !FateHas("ford-grace") && SharedSpellSlots < DndEncounter.MaxSpellSlots)
            return new("Drink from Nera’s basin", "You released the old watcher without blood. Nera will restore one spell slot.", "ford-grace");
        if (HearthEarned && !FateHas("hearth-grace"))
            return new("Read the shrine", "Brann keeps one healing ember here for you when you are hurt.");
        if (FateHas("watchword-kept") && !FateHas("ford-grace"))
            return new("Read the shrine", "Nera keeps one draught here for when you spend a spell slot.");
        return new("Read the shrine", "Nera keeps the crossings. Brann keeps the hearths. The Last Witness keeps the names of the dead.");
    }

    TownSiteView FateShrineView()
    {
        var shrine = Vale.Sites[FateShrineSite];
        var rite = NextFateRite();
        return new(FateShrineSite, shrine.Id, shrine.Name, shrine.X, shrine.Z, rite.Action, rite.Detail, true, "shrine");
    }

    TownJobView FateJob()
    {
        var rite = NextFateRite();
        return new("threefold-shrine", "The Threefold shrine", rite.Detail, FateShrineSite, "available");
    }

    bool BeginFateShrine(int site)
    {
        if (site != FateShrineSite) return false;
        if (CombatLocked || !CanReachSite(site)) return true;
        var rite = NextFateRite();
        if (rite.Completion == null)
        {
            Say("fate", rite.Detail);
            return true;
        }
        if (rite.Offering is Item offering) Add(offering, -1);
        fateActs.Add(new(rite.Completion, rite.Subject));
        string sign = rite.Completion switch
        {
            "hearth-grace" => "Brann’s ember flares, warms your bones, and falls back to ash. Your health is restored.",
            "ford-grace" => "Nera’s water runs warm. One spell slot returns.",
            "coercion-vigil" => "The rush knots in your hand. Nera’s pool moves again.",
            "killing-vigil" => $"You lay a memorial stone for {RiteSubject(rite.Subject)}. The Last Witness keeps the name.",
            _ => $"You keep vigil for {RiteSubject(rite.Subject)}.",
        };
        if (rite.Completion is "killing-vigil" or "assault-vigil")
        {
            int remaining = OutstandingRestVigil;
            sign += remaining >= 0
                ? $" A vigil for {RiteSubject(remaining)} is still owed. Your rest remains troubled."
                : " You can rest without the vigil weighing on you.";
        }
        if (rite.Completion == "hearth-grace") Hp = DndEncounter.PlayerMaxHp;
        if (rite.Completion == "ford-grace") SharedSpellSlots++;
        Changed();
        Say("fate", sign);
        return true;
    }

    ValeFateView FateStatus()
    {
        var rite = NextFateRite();
        List<string> concerns = [];
        int vigil = OutstandingRestVigil;
        if (vigil >= 0)
            concerns.Add($"Troubled rest. Rest can restore up to {DndEncounter.PlayerMaxHp - 3} HP. The next vigil is for {RiteSubject(vigil)}.");
        if (WaterDebt) concerns.Add("Nera withholds her blessing while theft or magical coercion remains unresolved.");
        foreach (var killed in fateActs.Where(act => act.Kind == "killing").OrderBy(act => act.Site))
            concerns.Add($"The Last Witness keeps {RiteSubject(killed.Site)}’s name.");
        return new([
            new(Nera, "Crossings and promises", LifeTaken ? "The basin offers no gifts." : WaterDebt ? "The pool is still." :
                FateHas("ford-grace") ? "The draught was given."
                : FateHas("watchword-kept") ? "A spell waits in the basin." : "A ferryman’s oath is carved around her basin."),
            new(Brann, "Shelter and common work", LifeTaken || FateRestInterrupted ? "The hearth is dark." : FateHas("hearth-grace") ? "The ember has been spent."
                : HearthEarned ? "A healing ember waits for you." : "The cold hearth marks who keeps others warm."),
            new(Witness, "Violence and remembrance", FateRestInterrupted ? "A vigil is owed." : LifeTaken ? "The vigil is kept. The names remain."
                : "Three knocks are carved in the stone."),
        ], concerns.ToArray(), FateShrineSite, rite.Action, rite.Detail);
    }
}
