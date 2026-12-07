using System;
using System.Collections.Generic;
using System.Linq;

namespace Tervain;

internal sealed record WildernessFreightCrate(string Id, string Name, int Count);
internal sealed record WildernessFreightView(string Id, string Stage, string Title, string Detail, string Target,
    bool Ready, bool BeaconLit, float? Progress, WildernessFreightCrate[] Freight, WildernessTradeReceipt[] Invoices,
    int CargoPocketsUsed, int PaymentDue);
internal sealed record WildernessFreightSave(int Stage, int Crate, double FinishAt, int Paid, WildernessTradeReceipt[] Invoices);

internal sealed partial class WildernessJourney
{
    // Two distinct IDs occupy ordinary freight pockets. The seal makes them unavailable
    // for routine pack transfers or other trade orders.
    const int AlderDispatch = 3, BeaconOil = 4, FreightPay = 6;
    const double BeaconWorkSeconds = 12;
    static readonly int[] ContractCargoLimits = [StackSize, StackSize, StackSize, 1, 1];
    enum FreightStage { Available, Reedgate, Saltcross, Beaconfall, Lighting, Complete }
    FreightStage freightStage;
    double beaconWorkEnds;
    int freightPaid;
    readonly List<WildernessTradeReceipt> freightInvoices = [];
    const string FreightContractId = "alder-beacon-service";

    bool BeaconLit => freightStage == FreightStage.Complete;
    int SealedCargoPockets => cargo.Count(AlderDispatch) + cargo.Count(BeaconOil);
    static readonly (string Id, string Name)[] ContractCrates =
        [("alder-dispatch", "Sealed Alderreach dispatch"), ("beacon-oil", "Keeper’s oil and wick crate")];

    int FreightItemNeeded => freightStage switch
    {
        FreightStage.Reedgate or FreightStage.Saltcross => AlderDispatch,
        FreightStage.Beaconfall => BeaconOil,
        _ => 0,
    };

    bool CoastalMarketOpen(TradeMarket market) => market.Stop.Id != "beaconfall" || BeaconLit;

    string ContractStop() => freightStage switch
    {
        FreightStage.Available => "alderreach",
        FreightStage.Reedgate => "reedgate",
        FreightStage.Saltcross => "saltcross",
        _ => "beaconfall",
    };

    WildernessTownChoice FreightChoice(TradeMarket market)
    {
        if (market.Stop.Id != ContractStop()) return null;
        string action, title, detail;
        switch (freightStage)
        {
            case FreightStage.Available:
                action = "trade-contract-accept";
                title = "Take the Beaconfall dispatch";
                detail = "Reserve one cargo pocket. Deliver the sealed freight through Reedgate and Saltcross.";
                break;
            case FreightStage.Reedgate:
                action = "trade-contract-checkin";
                title = "Stamp the waybill";
                detail = "Show the sealed dispatch and supply 1 bundle of reeds for the tide gauge.";
                break;
            case FreightStage.Saltcross:
                action = "trade-contract-exchange";
                title = "Exchange the sealed freight";
                detail = "Present the Reedgate waybill and load the keeper’s oil and wick into the same cargo pocket.";
                break;
            case FreightStage.Beaconfall:
                action = "trade-contract-light";
                title = "Relight the harbor beacon";
                detail = "Hand over the oil crate, 1 timber and 1 stone. Collect 6 crowns when the work is complete.";
                break;
            case FreightStage.Complete when freightPaid < FreightPay:
                action = "trade-contract-payment";
                title = "Collect remaining freight pay";
                detail = $"{CrownPrice(FreightPay - freightPaid)} left in the sealed payroll.";
                break;
            default:
                return null;
        }
        return new(action, title, detail, FreightBlock(market, action));
    }

    string FreightBlock(TradeMarket market, string action)
    {
        if (action == "trade-contract-payment")
            return townCoins >= TradeWalletLimit ? "Spend a crown before claiming your remaining payment." : "";
        if (!CargoForTrade(market))
            return ship ? "Moor your ship at the marked berth and bring the cargo ledger."
                : "Bring your stopped caravan close enough to unload.";
        if (freightStage == FreightStage.Available)
            return cargo.RoomFor(AlderDispatch) > 0 ? "" : "Free one cargo pocket for the sealed dispatch.";

        int item = FreightItemNeeded;
        // A save with an obsolete pocket format can recover its recorded sealed freight
        // from the issuing clerk when the crew has cleared physical room for it.
        if (item > 0 && cargo.Count(item) == 0)
            return cargo.RoomFor(item) > 0 ? "" : "Free one cargo pocket to retrieve the bonded crate.";
        if (freightStage == FreightStage.Reedgate && CountForTrade(market, TradeReeds) < 1)
            return "Bring 1 bundle of reeds. Fen keeps some in the market when the reed barge comes in.";
        if (freightStage == FreightStage.Beaconfall &&
            (CountForTrade(market, TradeWood) < 1 || CountForTrade(market, TradeStone) < 1))
            return "Bring 1 timber and 1 stone. Saltcross sells timber and Reedgate sells stone.";
        return "";
    }

    string FreightClerkLine(TradeMarket market) => market.Stop.Id switch
    {
        "alderreach" when freightStage == FreightStage.Available =>
            "Beaconfall's light went dark. I have a sealed dispatch for the oil keeper. If you take it, keep the seal whole and call at each landing.",
        "alderreach" => "The downstream waybill is in your freight book. Our next timber order is separate.",
        "reedgate" when freightStage == FreightStage.Reedgate =>
            "The dispatch is dry. Good. The flood took the tide flag's lash. Leave us one bundle of reed for a binding, and I'll stamp you through.",
        "reedgate" when freightStage > FreightStage.Reedgate =>
            "That new lash held on the rising tide. The waybill I signed will get you the keeper's crate at Saltcross.",
        "saltcross" when freightStage == FreightStage.Saltcross =>
            "The quay's seal and Reedgate's stamp match. Here is the keeper's oil and wick. Don't break this seal before Beaconfall.",
        "saltcross" when freightStage > FreightStage.Saltcross =>
            "We put the oil aboard ourselves. The beacon keeper will know my square knot.",
        "beaconfall" when freightStage == FreightStage.Beaconfall =>
            "You got through. We saved a wick stand, but the flood took two of its feet. One timber and one stone will set it straight. Then we'll light it.",
        "beaconfall" when freightStage == FreightStage.Lighting =>
            "Give us a moment to set the feet and pull the new wick. The keepers know what to do from here.",
        "beaconfall" when BeaconLit =>
            "I can see the last marker from the quay again. The fishing boats have a fair light and the market can open.",
        "beaconfall" =>
            "We light the outer channel once the right oil gets through. Until then I keep the sea market shut. Nessa has the dispatch at Alderreach.",
        _ => null,
    };

    string ApplyFreightAction(TradeMarket market, string kind)
    {
        var choice = FreightChoice(market);
        if (choice?.Id != kind) return "That freight instruction is not available at this stop.";
        if (choice.Block.Length > 0) return choice.Block;

        if (FreightItemNeeded > 0 && cargo.Count(FreightItemNeeded) == 0)
        {
            cargo.AddPartial(FreightItemNeeded, 1);
            tradeLine = "The clerk compares the waybill with the bonded copy and restores the sealed crate to your cargo. Continue when ready.";
            tradeStamp = double.NaN;
            return "";
        }

        switch (kind)
        {
            case "trade-contract-accept":
                if (cargo.AddPartial(AlderDispatch, 1) != 1) return "Free one cargo pocket before taking the load.";
                freightStage = FreightStage.Reedgate;
                FreightInvoice(market, "Nessa sealed one dispatch chest into your cargo. Reedgate has the first stamp.", "alder-dispatch");
                break;
            case "trade-contract-checkin":
                if (CountForTrade(market, TradeReeds) < 1) return "Bring 1 bundle of reeds for the tide gauge.";
                TakeContractMaterial(market, TradeReeds);
                freightStage = FreightStage.Saltcross;
                FreightInvoice(market, "Fen took one bundle for the tide gauge and stamped the sealed dispatch.", "reeds");
                NoteCrewDelivery(market.Stop.Id);
                break;
            case "trade-contract-exchange":
                if (!cargo.Remove(AlderDispatch, 1)) return "Look for the sealed dispatch in your cargo.";
                if (cargo.AddPartial(BeaconOil, 1) != 1)
                {
                    cargo.AddPartial(AlderDispatch, 1);
                    return "There is no room for the keeper's crate.";
                }
                freightStage = FreightStage.Beaconfall;
                FreightInvoice(market, "Ivo signed for the sealed dispatch and loaded the keeper's oil and wick crate.", "beacon-oil");
                NoteCrewDelivery(market.Stop.Id);
                break;
            case "trade-contract-light":
                if (CountForTrade(market, TradeWood) < 1 || CountForTrade(market, TradeStone) < 1)
                    return "Bring 1 timber and 1 stone for the beacon stand.";
                if (!cargo.Remove(BeaconOil, 1)) return "Look for the keeper's oil and wick crate in your cargo.";
                TakeContractMaterial(market, TradeWood);
                TakeContractMaterial(market, TradeStone);
                freightStage = FreightStage.Lighting;
                beaconWorkEnds = time + BeaconWorkSeconds;
                FreightInvoice(market, "Nera signed for the oil, wick, timber and stone. The crew is fitting a new stand.", "beacon-oil");
                break;
            case "trade-contract-payment":
                int paid = ReleaseFreightPay();
                FreightInvoice(market, $"Collected {CrownPrice(paid)} from the freight payroll.", "waybill", paid);
                break;
        }
        return "";
    }

    void TakeContractMaterial(TradeMarket market, int item) =>
        TradePockets(market).First(inventory => inventory.Count(item) > 0).Remove(item, 1);

    int ReleaseFreightPay()
    {
        // This is the signed freight payroll, kept out of the stall's daily supply purse.
        int paid = Math.Min(FreightPay - freightPaid, TradeWalletLimit - townCoins);
        townCoins += paid;
        freightPaid += paid;
        return paid;
    }

    void FreightInvoice(TradeMarket market, string line, string item, int paid = 0)
    {
        var invoice = RecordTradeReceipt(market, line, item, 1, paid, "contract");
        freightInvoices.Add(invoice);
        if (tradeSpeaker == market.Stop.Id) tradeLine = line;
        tradeStamp = double.NaN;
        Announce(line);
    }

    void TickFreight()
    {
        if (freightStage != FreightStage.Lighting || time < beaconWorkEnds) return;
        var harbor = Markets().FirstOrDefault(market => market.Stop.Id == "beaconfall");
        if (harbor == null) return;
        freightStage = FreightStage.Complete;
        int paid = ReleaseFreightPay();
        string line = paid == FreightPay
            ? $"Beaconfall lit the outer channel. The sea market is open; {CrownPrice(paid)} paid."
            : $"Beaconfall lit the outer channel. The sea market is open; {CrownPrice(FreightPay - freightPaid)} remain in payroll.";
        FreightInvoice(harbor, line, "waybill", paid);
        NoteCrewDelivery(harbor.Stop.Id);
    }

    WildernessFreightView FreightView(TradeMarket open)
    {
        var (stage, title, detail) = freightStage switch
        {
            FreightStage.Available => ("available", "Carry the Beaconfall dispatch", "Read the freight terms at Alderreach Quay."),
            FreightStage.Reedgate => ("reedgate", "Take the waybill to Reedgate", "Moor with the sealed dispatch and supply a bundle of reeds for the tide gauge."),
            FreightStage.Saltcross => ("saltcross", "Collect the keeper's crate", "Moor at Saltcross and exchange the sealed dispatch for oil and wick."),
            FreightStage.Beaconfall => ("beaconfall", "Relight Beaconfall", "Deliver the keeper's oil along with one timber and one stone. Reeds and stone can be bought at Reedgate, timber at Saltcross."),
            FreightStage.Lighting => ("lighting", "The keepers are fitting the light", "The crew has all the supplies. The outer channel will light when the stand is ready."),
            _ => ("complete", "The outer channel is lit", "Beaconfall trades again. The signed freight receipts are in your journal."),
        };
        return new(FreightContractId, stage, title, detail, ContractStop(),
            open != null && FreightChoice(open) is { Block.Length: 0 }, BeaconLit,
            freightStage == FreightStage.Lighting ? Math.Clamp(1 - (float)((beaconWorkEnds - time) / BeaconWorkSeconds), 0, 1) : null,
            ContractCrates.Select((item, index) => new WildernessFreightCrate(item.Id, item.Name, cargo.Count(AlderDispatch + index)))
                .Where(item => item.Count > 0).ToArray(),
            freightInvoices.ToArray(), SealedCargoPockets, BeaconLit ? FreightPay - freightPaid : 0);
    }

    WildernessFreightSave SaveFreight() => freightStage == FreightStage.Available ? null :
        new((int)freightStage, FreightItemNeeded > 0 ? cargo.Count(FreightItemNeeded) : 0,
            beaconWorkEnds, freightPaid, freightInvoices.ToArray());

    void RestoreFreight(WildernessFreightSave saved)
    {
        if (saved == null || saved.Stage is < 1 or > (int)FreightStage.Complete) return;
        freightStage = (FreightStage)saved.Stage;
        beaconWorkEnds = double.IsFinite(saved.FinishAt) ? Math.Clamp(saved.FinishAt, time, time + BeaconWorkSeconds) : time;
        freightPaid = BeaconLit ? Math.Clamp(saved.Paid, 0, FreightPay) : 0;
        if (saved.Crate > 0 && FreightItemNeeded > 0 && HasTownCaravan) cargo.AddPartial(FreightItemNeeded, 1);
        foreach (var invoice in (saved.Invoices ?? []).TakeLast(16))
            if (invoice is { Direction: "contract", Id: > 0 and < int.MaxValue - 20 } && Markets().Any(market => market.Stop.Id == invoice.Stop))
                freightInvoices.Add(invoice);
        tradeSerial = Math.Max(tradeSerial, freightInvoices.Select(invoice => invoice.Id).DefaultIfEmpty().Max());
    }
}
