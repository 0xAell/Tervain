// SPDX-License-Identifier: Apache-2.0
// Adapts the validation and settlement order in Clockwork Labs' barter_stall_order_accept.rs
// and the periodic quota refresh in traveler_task_agent.rs, BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c.
// Tervain defines the merchant, prices, household orders, and shipment cadence.
using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal sealed record SoloMarketLine(int Item, string Name, int Stock, int Demand, int BuyPrice,
    int SellPrice, int BuyLimit, int SellLimit);
internal sealed record SoloMarketReceipt(string Direction, int Item, int Quantity, int UnitPrice, int Total, double Clock);
internal sealed record SoloMarketView(string Id, string Name, int Crowns, int Reserve, double NextDelivery,
    SoloMarketLine[] Lines, SoloMarketReceipt[] Receipts);
internal sealed record SoloMarketSavedLine(int Item, int Stock, int Demand);
internal sealed record SoloMarketSave(int Version, int Crowns, int Reserve, int DeliveryWindow,
    SoloMarketSavedLine[] Lines, SoloMarketReceipt[] Receipts);

internal sealed class SoloMarket
{
    internal const string Id = "commons-market";
    internal const string Kind = "market";
    internal const string Name = "Mara Fen";

    const int DeliverySeconds = 120;
    const int WalletLimit = 1_000_000;
    const int StartingReserve = 72;
    const int ReserveTarget = 160;
    const int RevenuePerDelivery = 26;
    const int HistorySize = 8;
    const int MaxQuantity = 100;

    sealed record Offer(int Item, int BuyPrice, int SellPrice, int OpeningStock, int Inbound, int Outbound, int Demand);

    static readonly Offer[] Offers =
    [
        new(SoloCatalog.Timber,       4, 2, 4, 2, 4, 8),
        new(SoloCatalog.Stone,        3, 1, 6, 2, 4, 8),
        new(SoloCatalog.Reeds,        4, 2, 2, 2, 3, 6),
        new(SoloCatalog.Clay,         5, 2, 0, 0, 5, 6),
        new(SoloCatalog.Berries,      4, 2, 0, 0, 4, 6),
        new(SoloCatalog.Cord,         5, 2, 3, 2, 2, 4),
        new(SoloCatalog.Planks,       6, 3, 4, 2, 2, 6),
        new(SoloCatalog.Bricks,       7, 4, 0, 0, 4, 4),
        new(SoloCatalog.Seeds,        5, 2, 2, 1, 1, 2),
        new(SoloCatalog.Rations,      6, 3, 3, 2, 2, 4),
        new(SoloCatalog.WovenPanels,   9, 5, 0, 0, 3, 4),
        new(SoloCatalog.CopperOre,     7, 4, 0, 0, 4, 3),
        new(SoloCatalog.CopperIngot, 12, 7, 0, 0, 2, 2),
    ];
    static readonly Dictionary<int, Offer> ByItem = Offers.ToDictionary(offer => offer.Item);
    static readonly int[] StackLimits = Enumerable.Range(0, SoloCatalog.Items.Max(item => item.Id) + 1)
        .Select(id => SoloCatalog.DescribeItem(id).Stack).ToArray();
    static readonly int[] StallPockets = Offers.Select(offer => offer.Item).ToArray();

    readonly ItemPockets stock = new(StallPockets.Length, StackLimits, StallPockets);
    readonly int[] remainingOrders = new int[StackLimits.Length];
    readonly List<SoloMarketReceipt> receipts = new(HistorySize);
    int reserve = StartingReserve;
    int deliveryWindow;

    internal int Crowns { get; private set; }
    internal int CrownRoom => WalletLimit - Crowns;
    internal bool PayCrowns(int crowns)
    {
        if (crowns <= 0 || crowns > Crowns) return false;
        Crowns -= crowns;
        return true;
    }

    internal bool CreditCrowns(int crowns)
    {
        if (crowns <= 0 || crowns > CrownRoom) return false;
        Crowns += crowns;
        return true;
    }

    internal SoloMarketReceipt LastReceipt => receipts.Count > 0 ? receipts[^1] : null;

    internal SoloMarket()
    {
        foreach (var offer in Offers)
        {
            stock.AddPartial(offer.Item, offer.OpeningStock);
            remainingOrders[offer.Item] = offer.Demand;
        }
    }

    internal SoloMarketView View(ItemPockets pack, double clock)
    {
        Advance(clock);
        return new(Id, Name, Crowns, reserve, (deliveryWindow + 1L) * DeliverySeconds,
            Offers.Select(offer => Quote(pack, offer)).ToArray(), receipts.ToArray());
    }

    SoloMarketLine Quote(ItemPockets pack, Offer offer)
    {
        int item = offer.Item;
        int held = stock.Count(item);
        int demand = remainingOrders[item];
        int buy = Math.Min(held, Math.Min(Crowns / offer.BuyPrice, pack?.RoomFor(item) ?? 0));
        int sell = Math.Min(demand, Math.Min(stock.RoomFor(item), pack?.Count(item) ?? 0));
        sell = Math.Min(sell, Math.Min(reserve, WalletLimit - Crowns) / offer.SellPrice);
        return new(item, SoloCatalog.DescribeItem(item).Name, held, demand, offer.BuyPrice, offer.SellPrice,
            Math.Min(buy, (WalletLimit - reserve) / offer.BuyPrice), sell);
    }

    internal string Buy(ItemPockets pack, int item, int quantity, double clock)
    {
        if (pack == null || quantity is < 1 or > MaxQuantity || !ByItem.TryGetValue(item, out var offer))
            return "Choose a listed good and a valid quantity.";
        if (!double.IsFinite(clock) || clock < 0) return "The market clock is unavailable.";
        Advance(clock);
        int total = offer.BuyPrice * quantity;
        if (stock.Count(item) < quantity) return "Mara has less stock than that.";
        if (Crowns < total) return $"You need {total} crowns for that purchase.";
        if (reserve > WalletLimit - total) return "The stall's till is full.";
        if (pack.RoomFor(item) < quantity) return "Your pack cannot hold the full purchase.";

        stock.TransferTo(pack, item, quantity);
        Crowns -= total;
        reserve += total;
        Record("buy", item, quantity, offer.BuyPrice, total, clock);
        return "";
    }

    internal string Sell(ItemPockets pack, int item, int quantity, double clock)
    {
        if (pack == null || quantity is < 1 or > MaxQuantity || !ByItem.TryGetValue(item, out var offer))
            return "Choose a listed good and a valid quantity.";
        if (!double.IsFinite(clock) || clock < 0) return "The market clock is unavailable.";
        Advance(clock);
        int total = offer.SellPrice * quantity;
        if (remainingOrders[item] < quantity) return "Mara's current order is smaller than that.";
        if (pack.Count(item) < quantity) return "You are carrying less than that.";
        if (stock.RoomFor(item) < quantity) return "Mara's shelves cannot hold that much.";
        if (reserve < total) return "Mara's till is short until the next delivery.";
        if (Crowns > WalletLimit - total) return "Your purse is full.";

        pack.TransferTo(stock, item, quantity);
        Crowns += total;
        reserve -= total;
        remainingOrders[item] -= quantity;
        Record("sell", item, quantity, offer.SellPrice, total, clock);
        return "";
    }

    void Record(string direction, int item, int quantity, int unitPrice, int total, double clock)
    {
        if (receipts.Count == HistorySize) receipts.RemoveAt(0);
        receipts.Add(new(direction, item, quantity, unitPrice, total, clock));
    }

    static int WindowAt(double clock) => double.IsFinite(clock)
        ? (int)Math.Clamp(Math.Floor(clock / DeliverySeconds), 0, int.MaxValue - 1d)
        : 0;

    internal void Advance(double clock)
    {
        int currentWindow = WindowAt(clock);
        int cycles = currentWindow - deliveryWindow;
        if (cycles <= 0) return;
        deliveryWindow = currentWindow;

        foreach (var offer in Offers)
        {
            int before = stock.Count(offer.Item);
            int settled = before;
            // Ferry crews take outgoing goods first, then unload this stall's scheduled bundles.
            // Once the stock repeats, every later delivery leaves that shelf at the same level.
            for (int delivery = 0; delivery < cycles; delivery++)
            {
                int outbound = Math.Min(settled, offer.Outbound);
                int afterDispatch = settled - outbound;
                int afterDelivery = afterDispatch + Math.Clamp(offer.OpeningStock - afterDispatch, 0, offer.Inbound);
                if (afterDelivery == settled) break;
                settled = afterDelivery;
            }
            if (settled < before) stock.Remove(offer.Item, before - settled);
            if (settled > before) stock.AddPartial(offer.Item, settled - before);
            remainingOrders[offer.Item] = offer.Demand;
        }

        if (reserve < ReserveTarget)
            reserve += (int)Math.Min(ReserveTarget - reserve, (long)cycles * RevenuePerDelivery);
    }

    internal SoloMarketSave Save(double clock)
    {
        Advance(clock);
        return new(1, Crowns, reserve, deliveryWindow,
            Offers.Select(offer => new SoloMarketSavedLine(offer.Item, stock.Count(offer.Item), remainingOrders[offer.Item])).ToArray(),
            receipts.ToArray());
    }

    internal static SoloMarket Load(SoloMarketSave saved, double clock)
    {
        var market = new SoloMarket();
        if (saved is { Version: 1 })
        {
            market.Crowns = Math.Clamp(saved.Crowns, 0, WalletLimit);
            market.reserve = Math.Clamp(saved.Reserve, 0, WalletLimit);
            market.deliveryWindow = Math.Clamp(saved.DeliveryWindow, 0, WindowAt(clock));
            var seen = new HashSet<int>();
            foreach (var line in saved.Lines ?? [])
            {
                if (line == null || !ByItem.TryGetValue(line.Item, out var offer) || !seen.Add(line.Item)) continue;
                market.stock.Remove(line.Item, market.stock.Count(line.Item));
                market.stock.AddPartial(line.Item, Math.Clamp(line.Stock, 0, StackLimits[line.Item]));
                market.remainingOrders[line.Item] = Math.Clamp(line.Demand, 0, offer.Demand);
            }
            market.receipts.AddRange((saved.Receipts ?? []).Where(ValidReceipt).TakeLast(HistorySize));
        }
        market.Advance(clock);
        return market;
    }

    static bool ValidReceipt(SoloMarketReceipt receipt) =>
        receipt is { Direction: "buy" or "sell", Quantity: >= 1 and <= MaxQuantity, UnitPrice: > 0 } &&
        ByItem.ContainsKey(receipt.Item) && (long)receipt.Quantity * receipt.UnitPrice == receipt.Total &&
        double.IsFinite(receipt.Clock) && receipt.Clock >= 0;
}
