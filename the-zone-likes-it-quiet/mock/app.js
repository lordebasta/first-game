import { audio } from '/audio.js';

const byId = (id) => document.getElementById(id);
const view = byId('view');
const stock = byId('stock');
const tabs = byId('tabs');
const scenario = byId('scenario');
const lighting = byId('lighting');
const connect = byId('connect');
const log = byId('log');
const residents = [['ada', 'Ada', 'Sa coltivare in terreni poveri.'], ['milo', 'Milo', 'Sa recuperare materiali senza rovinarli.']];
const number = new Intl.NumberFormat('it', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
let activeTab = 'actions';
let state;
let inFlight = false;
let rendered = '';
let renderedStock = '';
let renderedLog = '';

const escape = (text) => text.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const button = (action, label, disabled = false) => (
  `<button data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
);
const row = (label, detail, action = '') => (
  `<div class="row"><div><strong>${label}</strong><small>${detail}</small></div>${action}</div>`
);
const option = (value, label, selected) => (
  `<option value="${value}" ${selected ? 'selected' : ''}>${label}</option>`
);

function resource(id, label, total, flows) {
  const net = flows.reduce((rate, [, amount, seconds]) => rate + (seconds ? amount / seconds : 0), 0);
  const color = net < 0 ? 'negative' : net > 0 ? 'positive' : '';
  return `<div class="has-tooltip stock-row">
    <button class="stock-grid stock-button" data-resource="${id}" aria-describedby="${id}-details">
      <span>${label}</span><span>${total}</span><span class="${color}">${number.format(net)}/s</span>
    </button>
    <div id="${id}-details" class="tooltip" role="tooltip">
      <strong>${label} · ${number.format(net)}/s</strong>
      <dl>${flows.map(([source, amount, seconds]) => `<dt>${source}</dt>
        <dd>${seconds ? `${number.format(amount)} ogni ${seconds} s` : amount}</dd>`).join('')}</dl>
    </div>
  </div>`;
}

function renderStock(s) {
  const f = s.flows;
  const food = [['Consumo · protagonista', -1, f.mealSeconds], ['Ricerca di cibo', 'Al rientro', 0]];
  if (f.meals > 1) food.push(['Consumo · abitanti', 1 - f.meals, f.mealSeconds]);
  if (f.gardenFood) food.push([`Produzione · Giardino (${s.gardens})`, f.gardenFood, f.harvestSeconds]);
  const materials = [['Materiali trovati in uscita', 'Al rientro', 0]];
  residents.forEach(([, name], index) => {
    if (f.growers[index]) food.push([`Coltivazione · ${name}`, f.growers[index], f.harvestSeconds]);
    if (f.salvagers[index]) materials.push([`Recupero · ${name}`, f.salvagers[index], f.salvageSeconds]);
  });
  const html = resource('food', 'Cibo', s.food, food) + resource('materials', 'Materiali', s.materials, materials)
    + (s.housing ? `<div class="stock-grid stock-row"><span>Rispetto</span><span>${s.respect}</span><span>—</span></div>` : '');
  if (html !== renderedStock) {
    const focused = document.activeElement?.dataset.resource;
    stock.innerHTML = html;
    if (focused) stock.querySelector(`[data-resource="${focused}"]`)?.focus({ preventScroll: true });
    renderedStock = html;
  }
  byId('health').value = s.health;
  byId('health-value').textContent = `${s.health}%`;
  byId('stock-warning').hidden = s.food > 0;
}

function purchase(action, label, cost, effect, affordable, currency = 'materiali') {
  return `<div class="has-tooltip purchase">
    <button data-action="${action}" aria-disabled="${!affordable}" aria-describedby="${action}-details">${label}</button>
    <div id="${action}-details" class="tooltip" role="tooltip">
      <dl><dt>Costo</dt><dd>${cost} ${currency}</dd><dt>Effetto</dt><dd>${effect}</dd></dl>
    </div>
  </div>`;
}

function actions(s) {
  const search = s.seconds ? `Ricerca in corso · ${s.seconds} s` : 'Cerca cibo nei dintorni';
  const builds = [
    s.materials >= 5 && !s.privateRoom && purchase('room', 'Camera privata', 5, 'Sblocca le uscite automatiche.', true),
    s.gardenUnlocked && purchase('garden', s.gardens ? `Giardino (${s.gardens})` : 'Costruisci giardino',
      s.gardenCost, `+${s.flows.foodPerGarden} cibo ogni ${s.flows.harvestSeconds} s`, s.materials >= s.gardenCost),
    s.privateRoom && s.materials >= 9 && !s.housing && purchase('housing', 'Alloggio comune', 9, 'Ospita due abitanti.', true),
    s.housing && !s.reinforced && purchase('reinforce', 'Rinforza la vedetta', 6, 'Sblocca l’indicatore di stabilità.', s.materials >= 6),
    s.reinforced && s.stability < 100 && purchase('repair', 'Ripara la vedetta', 3, 'Ripristina fino a 26 punti di stabilità.', s.materials >= 3),
  ].filter(Boolean);
  return `
    <div class="actions">
      ${button('search', search, !s.canLeave)}
      ${!s.canLeave && !s.seconds ? '<small>Recuperi salute alla vedetta.</small>' : ''}
    </div>
    ${s.privateRoom ? `<div class="priority">
      <label for="priority">La tua priorità</label>
      <select id="priority" data-task="self">
        ${option('manual', 'Uscite a comando', s.priority === 0)}
        ${option('auto-search', 'Cerca cibo a salute piena', s.priority === 1)}
      </select></div>` : ''}
    ${builds.length || s.reinforced ? `<section class="construction">
      <h2>Costruzione</h2>
      ${s.reinforced ? `<p class="muted">Stabilità della struttura · ${s.stability}%</p>` : ''}
      <div class="actions">${builds.join('')}</div>
    </section>` : ''}
    ${s.housing && !s.leader ? purchase('lead', 'Assumi la guida', 5, 'Sblocca le priorità degli abitanti.', s.respect >= 5, 'rispetto') : ''}`;
}

function equipment() {
  return `<h2>Equipaggiamento indossato</h2>
    <dl class="loadout">
      <div class="slot head"><dt>Elmetto</dt><dd>Vuoto</dd></div>
      <div class="slot body"><dt>Corpo</dt><dd>Vuoto</dd></div>
      <div class="slot weapon primary-weapon"><dt>Arma primaria</dt><dd>Vuoto</dd></div>
      <div class="slot weapon secondary-weapon"><dt>Arma secondaria</dt><dd>Vuoto</dd></div>
    </dl>`;
}

function people(s) {
  return residents.map(([key, name, skill], index) => {
    const priority = s.residentPriorities[index];
    const task = `<label class="sr-only" for="task-${key}">Priorità di ${name}</label>
      <select id="task-${key}" data-task="${key}">
        ${option(`${key}-garden`, 'Giardino', priority === 1)}
        ${option(`${key}-salvage`, 'Recupero materiali', priority === 2)}
      </select>`;
    return row(name, skill, task);
  }).join('');
}

const screens = { actions, equipment, people };

function render(force = false) {
  if (!state) return;
  const available = { actions: true, equipment: state.housing, people: state.leader };
  if (!available[activeTab]) activeTab = 'actions';
  for (const tab of tabs.querySelectorAll('button')) {
    tab.hidden = !available[tab.dataset.tab];
    if (tab.dataset.tab === activeTab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  renderStock(state);
  byId('garden').hidden = state.gardens === 0;
  byId('housing').hidden = !state.housing;
  byId('caption').textContent = [
    state.reinforced ? 'Vedetta rinforzata' : 'Vedetta',
    state.gardens ? `Giardino (${state.gardens})` : '',
    state.housing ? 'Alloggio' : '',
  ].filter(Boolean).join(' · ');
  const logHtml = [...state.log].reverse().map((line) => `<li>${escape(line)}</li>`).join('');
  if (logHtml !== renderedLog) {
    log.innerHTML = logHtml;
    renderedLog = logHtml;
  }

  const html = screens[activeTab](state);
  const old = document.activeElement;
  if (html !== rendered && (force || !(old instanceof HTMLSelectElement && view.contains(old)))) {
    const action = view.contains(old) ? old.dataset.action : undefined;
    const task = view.contains(old) ? old.dataset.task : undefined;
    view.innerHTML = html;
    if (action) view.querySelector(`[data-action="${action}"]:not(:disabled)`)?.focus({ preventScroll: true });
    if (task) view.querySelector(`[data-task="${task}"]`)?.focus({ preventScroll: true });
    rendered = html;
  }
}

async function update(action, reset = false) {
  if (inFlight && !action) return;
  while (inFlight) await new Promise((resolve) => setTimeout(resolve, 40));
  inFlight = true;
  try {
    const response = await fetch(action ? `/action/${action}` : '/state', { method: action ? 'POST' : 'GET' });
    if (!response.ok) throw new Error('Risposta non valida');
    const next = await response.json();
    if (!reset && state && next.trips > state.trips) audio.notice();
    if (reset) activeTab = 'actions';
    scenario.value = next.scenario;
    state = next;
    render(Boolean(action));
    connect.hidden = true;
  } catch {
    connect.textContent = 'Connessione alla vedetta interrotta. Riprovo…';
    connect.hidden = false;
  } finally {
    inFlight = false;
  }
}

tabs.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (!tab) return;
  activeTab = tab.dataset.tab;
  render(true);
});

view.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-action]:not([aria-disabled="true"])');
  if (selected) update(selected.dataset.action);
});

view.addEventListener('change', (event) => {
  if (event.target.dataset.task) update(event.target.value);
});

scenario.addEventListener('change', () => update(scenario.value, true));
lighting.addEventListener('change', () => {
  byId('scene').dataset.light = lighting.value;
  byId('lookout').src = `/assets/lookout-${lighting.value}.png`;
});
byId('audio').addEventListener('click', async (event) => {
  const enabled = await audio.toggle();
  event.target.textContent = enabled ? 'Audio acceso' : 'Audio spento';
  event.target.setAttribute('aria-pressed', String(enabled));
});

update();
setInterval(update, 750);
