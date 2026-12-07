import './market-panel.css';

export const marketArrivalHint = 'Trade begins when Nella reaches the counter. Keep the lane clear for her.';

export function marketTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function createMarketPanel(host, { barter, wait, trackRecord, onClose }) {
  const panel = document.createElement('dialog');
  panel.id = 'market-panel';
  panel.setAttribute('aria-labelledby', 'market-title');
  panel.innerHTML = `<header><h2 id="market-title">Westbank market</h2><button type="button" data-market-close aria-label="Close market">Close</button></header>
    <div class="market-summary">
      <p id="market-clock"></p><p id="market-wallet"></p><p id="market-restriction" role="status" hidden></p>
      <button type="button" id="market-record" data-action-tone="record" hidden>Track Westbank record</button>
    </div><div class="market-content">
      <ul id="market-stock" aria-label="Market stock"></ul>
      <details><summary>Today’s trade</summary><p id="market-oven"></p><ul id="market-trade"></ul></details>
    </div><div class="market-controls"><p id="market-receipt" role="status" aria-atomic="true"></p>
      <button type="button" id="market-wait" data-action-tone="turn">Wait one hour</button></div>`;
  host.append(panel);
  const dismiss = panel.querySelector('[data-market-close]');
  const stock = panel.querySelector('#market-stock');
  const trades = panel.querySelector('#market-trade');
  const clock = panel.querySelector('#market-clock');
  const wallet = panel.querySelector('#market-wallet');
  const waitButton = panel.querySelector('#market-wait');
  const receipt = panel.querySelector('#market-receipt');
  let untilOpen = false;
  const restriction = panel.querySelector('#market-restriction');
  const record = panel.querySelector('#market-record');
  const rows = new Map();
  let previous = '';

  function update(town, timber) {
    if (!panel.open || !town) return;
    const minute = Math.floor(town.hour * 60);
    const opens = marketTime(town.opensAt);
    const closes = marketTime(town.closesAt);
    const closing = town.marketOpen ? `Closes at ${closes}` :
      `Closed · Opens ${minute >= town.closesAt ? 'tomorrow ' : 'at '}${opens}`;
    const clockText = `Day ${town.day} · ${marketTime(minute)} · ${closing}`;
    if (clock.textContent !== clockText) clock.textContent = clockText;
    untilOpen = !town.marketOpen;
    const waitLabel = untilOpen ? `Wait until ${opens}` : 'Wait one hour';
    if (waitButton.textContent !== waitLabel) waitButton.textContent = waitLabel;
    const balance = `In your pack · ${timber} timber`;
    if (wallet.textContent !== balance) wallet.textContent = balance;
    const waitingForVendor = town.marketOpen && !town.vendorAtCounter;
    const notice = town.tradeRestriction || (waitingForVendor ? marketArrivalHint :
      town.playerBlocksDelivery ? 'Step away from the delivery spot so the supplier can reach Nella.' : '');
    if (restriction.textContent !== notice) restriction.textContent = notice;
    restriction.hidden = !notice;
    record.hidden = !town.tradeRestriction;
    const recent = town.events.filter(event => Math.floor(event.hour / 24) === Math.floor(town.hours / 24)).slice(-4).reverse();
    const signature = JSON.stringify([town.goods, recent, town.fuel, town.grain, town.waterSupply]);
    if (signature === previous) return;
    previous = signature;
    panel.querySelector('#market-oven').textContent = [`The shared oven has ${town.grain} grain and ${town.fuel} fuel.`,
      town.waterSupply].filter(Boolean).join(' ');
    const focusedTrade = stock.contains(document.activeElement) ? document.activeElement : null;
    for (const good of town.goods) {
      if (!rows.has(good.id)) {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = good.name;
        const detail = document.createElement('span');
        detail.id = `market-${good.id}-detail`;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.barter = good.id;
        button.dataset.actionTone = 'storage';
        button.setAttribute('aria-describedby', detail.id);
        button.onclick = () => {
          const result = barter(good.id);
          receipt.textContent = result.text;
          receipt.dataset.outcome = result.accepted ? 'trade' : 'blocked';
        };
        row.append(name, detail, button);
        stock.append(row);
        rows.set(good.id, { detail, button });
      }
      const { detail, button } = rows.get(good.id);
      const available = good.stock ? `${good.stock} on the stall` : 'Sold out';
      const carried = good.inPack > 0 ? `${good.inPack} in your pack` : '';
      const priceNote = good.lastInStock ? 'Last one costs 1 extra timber' : '';
      const reason = good.stock && town.marketOpen && !waitingForVendor && good.block !== notice ? good.block : '';
      detail.textContent = [available, carried, good.stock ? good.use : '', priceNote, reason]
        .filter(Boolean).join(' · ');
      button.disabled = !good.canBarter;
      button.textContent = good.stock ? `1 for ${good.barter}` : 'Sold out';
      button.setAttribute('aria-label', good.stock ? `Trade for ${good.name} · ${good.barter}` : `${good.name} · Sold out`);
    }
    if (focusedTrade?.disabled) {
      const controls = [...stock.querySelectorAll('button[data-barter]')];
      const index = controls.indexOf(focusedTrade);
      const next = controls.slice(index + 1).find(button => !button.disabled);
      const earlier = controls.slice(0, index).findLast(button => !button.disabled);
      (next ?? earlier ?? waitButton).focus();
    }
    trades.replaceChildren(...recent.map(event => {
      const item = document.createElement('li');
      item.textContent = event.text;
      return item;
    }));
  }

  function close() {
    if (!panel.open) return;
    panel.close();
    onClose();
  }
  dismiss.onclick = close;
  record.onclick = () => { close(); trackRecord(); };
  waitButton.onclick = () => {
    receipt.textContent = '';
    wait(untilOpen);
  };
  panel.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  return {
    get active() { return panel.open; },
    open(town, timber) {
      if (panel.open) return;
      previous = '';
      receipt.textContent = '';
      panel.show();
      update(town, timber);
      dismiss.focus({ preventScroll: true });
    },
    close,
    update,
  };
}
