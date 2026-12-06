import './market-panel.css';

export function createMarketPanel(host, { barter, wait, onClose }) {
  const panel = document.createElement('dialog');
  panel.id = 'market-panel';
  panel.setAttribute('aria-labelledby', 'market-title');
  panel.innerHTML = `<header><h2 id="market-title">Westbank market</h2><button type="button" data-market-close aria-label="Close market">Close</button></header>
    <p id="market-clock"></p><div class="market-content">
      <ul id="market-stock" aria-label="Market stock"></ul>
      <details><summary>Today’s trade</summary><p id="market-oven"></p><ul id="market-trade"></ul></details>
    </div><div class="market-controls"><button type="button" id="market-wait" data-action-tone="turn">Wait one hour</button></div>`;
  host.append(panel);
  const dismiss = panel.querySelector('[data-market-close]');
  const stock = panel.querySelector('#market-stock');
  const trades = panel.querySelector('#market-trade');
  const clock = panel.querySelector('#market-clock');
  let previous = '';

  function update(town) {
    if (!panel.open || !town) return;
    const hour = Math.floor(town.hour);
    const closing = town.marketOpen ? 'Stall open' : 'Stall closed';
    const clockText = `Day ${town.day} · ${String(hour).padStart(2, '0')}:00 · ${closing}`;
    if (clock.textContent !== clockText) clock.textContent = clockText;
    const recent = town.events.filter(event => Math.floor(event.hour / 24) === Math.floor(town.hours / 24)).slice(-4).reverse();
    const signature = JSON.stringify([town.goods, recent, town.fuel, town.grain]);
    if (signature === previous) return;
    previous = signature;
    panel.querySelector('#market-oven').textContent = `The shared oven has ${town.grain} grain and ${town.fuel} fuel.`;
    const focus = document.activeElement?.dataset.barter;
    stock.replaceChildren(...town.goods.map((good) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = good.name;
      const detail = document.createElement('span');
      detail.id = `market-${good.id}-detail`;
      detail.textContent = !good.stock ? 'Sold out' : `${good.stock} on the stall · ${good.use}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.barter = good.id;
      button.dataset.actionTone = 'storage';
      button.disabled = !good.canBarter;
      button.textContent = good.block || `Trade · ${good.barter}`;
      button.setAttribute('aria-label', `Trade for ${good.name} · ${good.block || good.barter}`);
      button.setAttribute('aria-describedby', detail.id);
      button.onclick = () => barter(good.id);
      row.append(name, detail, button);
      return row;
    }));
    if (focus) (stock.querySelector(`[data-barter="${CSS.escape(focus)}"]:enabled`) ?? dismiss).focus({ preventScroll: true });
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
  panel.querySelector('#market-wait').onclick = wait;
  panel.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  return {
    get active() { return panel.open; },
    open(town) {
      if (panel.open) return;
      previous = '';
      panel.show();
      update(town);
      dismiss.focus({ preventScroll: true });
    },
    close,
    update,
  };
}
