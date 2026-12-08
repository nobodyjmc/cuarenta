import { applyMove, createDeck, DEFAULT_BOT_NAME, legalMoves, publicView } from './engine.js';
import { chooseBotMove } from './bot.js';
import { cardSvg, cardBackSvg, cardLabel } from './cards.js';
import { startCartonCount } from './carton.js';
import { renderCaptureScene } from './capture-scene.js';
import { playCardSound } from './card-sounds.js';
import { LocalSession, FELT_THEMES, loadPreferences, savePreferences } from './session.js';
import { createTutorialLessons } from './tutorial.js';
import { choosePracticeReply, createPracticeGame, practiceHint } from './practice.js';
import { MUSIC_TRACKS, TableMusic } from './music.js';
import { TABLE_CITIES, tableArt } from './table-art.js';
import { COVER_CARDS } from './home-art.js';
import { PrivateTableClient } from './private-client.js';

const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const tableScrollPositions = new WeakMap();
const tableSizeObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver(entries => entries.forEach(({ target }) => fitTableScroll(target)))
  : null;
const session = new LocalSession();
const prefs = loadPreferences();
let screen = 'home';
let comboPoints = 2;
let difficulty = 'easy';
const draftNames = { player: '', solo: '', pass: '' };
const difficultyNames = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil', expert: 'Experto' };
const tableLayouts = { horizontal: 'Horizontal', vertical: 'Vertical' };
const feltNames = {
  quito: 'Verde', azul: 'Azul Metro', borgona: 'Borgoña', oceano: 'Turquesa',
  violeta: 'Violeta', cobre: 'Cobre', oliva: 'Oliva', carbon: 'Carbón',
};
const cityNames = Object.fromEntries(TABLE_CITIES.map(({ id, name }) => [id, name]));
const cityDetails = Object.fromEntries(TABLE_CITIES.map(({ id, detail }) => [id, detail]));
const landscapeGame = window.matchMedia('(orientation: landscape) and (max-width: 1199px) and (max-height: 850px), (orientation: landscape) and (max-width: 1400px) and (pointer: coarse)');
const mobileView = window.matchMedia('(pointer: coarse), (max-width: 600px)');
const systemReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const impactCards = new Map(createDeck().map(card => [card.id, card]));
let horizontalRequested = false;
let pendingNativeRotation = false;
let rotationOwnsFullscreen = false;
let rotationOwnsLock = false;
const difficultyNotes = {
  easy: 'Una mesa tranquila: la máquina varía sus jugadas y aprovecha las victorias inmediatas.',
  medium: 'La máquina busca puntos y buenas capturas.',
  hard: 'La máquina calcula respuestas y cuida sus cartas de ronda.',
  expert: prefs.feedbackMode ? 'Analiza respuestas probables; al terminar la partida podrás valorar el reto.' : 'Analiza respuestas probables; la retroalimentación está desactivada en Preferencias.',
};
const legacyRules = v => v?.rules.id.startsWith('cuarenta-local-v1-');
let viewer = 0;
let locked = false;
let selectedId = null;
let selectedMoveIndex = 0;
let botTimer = null;
let toastTimer = null;
let renderedDeal = '';
let renderedTurn = '';
let pendingCardArrival = false;
let pendingPassMove = null;
let practice;
let practiceReplyTimer;
let cartonCount;
let tutorialStep = 0;
let tutorialTrack = 'starter';
let tutorialCourses;
let tutorialComboPoints = null;
let tutorialCardId = null;
const tutorialCaptures = new Set();
const tutorialSolved = new Map();
let tutorialFeedback = '';
let tutorialHint = 0;
const beginnerGuide = {
  'dejar-carta': ['Juega tu primera carta', '¿Qué carta puedes dejar sin recoger ninguna?', 'Se juega una carta por turno. Si esa carta no puede recoger, se queda en la mesa.'],
  igualdad: ['Recoge una pareja', 'Busca una pareja entre tu mano y la mesa.', 'Tu 7 y el otro 7 van al cartón. Recoger una pareja por sí sola no da puntos.'],
  caida: ['Haz una caída', 'Esta vez Don Julio acaba de dejar una carta. ¿Puedes igualarla?', 'Ganaste 2 puntos porque igualaste el 7 que Don Julio acababa de jugar. Eso es caída.'],
  'suma-dos': ['Suma dos cartas', 'Con tu 6, ¿qué dos cartas puedes recoger?', 'El 2 y el 4 suman 6. Las tres cartas van a tu cartón.'],
  escalera: ['Sigue la escalera', 'Encuentra una pareja y continúa con las cartas que le siguen.', 'Después de recoger, lleva las cartas consecutivas. Después del 7 va la J. La escalera termina cuando falta una carta o llegas a K.'],
  limpia: ['Deja la mesa limpia', 'Busca una captura que se lleve toda la mesa.', 'Una limpia deja la mesa vacía y aquí suma 2 puntos.'],
  'ronda-privada': ['Reconoce tu ronda', 'Te repartieron tres cincos. ¿Qué ocurre con tu marcador?', 'Tres cartas del mismo valor al repartir son una ronda. Sumas 2 automáticamente y solo tú ves el aviso.'],
  'desafio-final': ['Llega a 40', 'Tienes 38. El rival acaba de jugar un 6. Hazle una caída.', 'Igualaste el último 6 del rival. La caída te dio los 2 puntos que faltaban para ganar.'],
};
let modalKind = null;
let lastFocus = null;
const LOCAL_PRIVATE_TABLES = document.querySelector('meta[name="cuarenta-private"]')?.content === '1';
const PAGES_ORIGIN = 'https://nobodyjmc.github.io';
const privateApiOrigin = !LOCAL_PRIVATE_TABLES && location.origin === PAGES_ORIGIN
  ? document.querySelector('meta[name="cuarenta-private-api"]')?.content || ''
  : '';
const privateTable = new PrivateTableClient({
  apiOrigin: privateApiOrigin,
  onRoom: receivePrivateRoom,
  onConnection: updatePrivateConnection,
});
const PRIVATE_RESTORE_KEY = privateApiOrigin ? 'cuarenta.private.open.v1:' + privateApiOrigin : 'cuarenta.private.open.v1';
const privateAvailable = LOCAL_PRIVATE_TABLES || Boolean(privateApiOrigin);
let privateOpen = false;
let privateGame = false;
let privateRoom = null;
let privateConnection = 'disconnected';
let privatePending = false;
let audioContext = null;
const tableMusic = new TableMusic({ audio: document.querySelector('#table-audio'), getContext: getAudioContext });
let musicActivated = false;
let musicAttempt = null;
const FEEDBACK_MATCH_KEY = 'cuarenta.local.feedback.match.v1';
let feedbackCompletedMatchId = (() => {
  try { return globalThis.localStorage?.getItem(FEEDBACK_MATCH_KEY) || ''; }
  catch { return ''; }
})();

const iconPaths = {
  play: '<path d="m9 5 11 7-11 7z"/>',
  cards: '<rect x="7" y="3" width="13" height="17" rx="2"/><path d="m4 6-2 1 4 15 11-3M11 8h5M11 12h3"/>',
  book: '<path d="M12 5v16M3 4c4-1 6 0 9 2 3-2 5-3 9-2v15c-4-1-6 0-9 2-3-2-5-3-9-2z"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sound: '<path d="m11 4-6 5H2v6h3l6 5zM15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
  mute: '<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  music: '<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8m2 3c3 1 3 3 3 6"/>',
  bot: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M8 12v2m8-2v2m-7 3h6M1 12v4m22-4v4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  shield: '<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z"/><path d="m8 12 3 3 5-6"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3c0 3 2 5 5 5m9-8h4v3c0 3-2 5-5 5M12 15v6m-5 0h10"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.5-3.3 1.2 1.2 0 0 1 .9-2H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="11" cy="7.3" r=".8"/><circle cx="16" cy="9" r=".8"/>',
};
const icon = (name, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.cards}</svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const getView = () => privateGame ? privateRoom?.view : session.view(viewer);

function cardMarkup(card, { back = false, selected = false, highlight = false, interactive = false, last = false, coach = false, action = 'select-card' } = {}) {
  const tag = interactive ? 'button' : 'div';
  const label = [back ? 'Carta oculta' : cardLabel(card), last && 'Última carta jugada', coach && 'Pista'].filter(Boolean).join(' · ');
  const controls = interactive
    ? `type="button" data-action="${action}" data-card="${esc(card.id)}" aria-pressed="${selected}" ${coach ? 'data-coach="true"' : ''}`
    : 'role="img"';
  const badge = last ? '<span class="last-card-label" aria-hidden="true">Última</span>' : '';
  return `<${tag} class="playing-card ${back ? 'card-back' : ''} ${selected ? 'selected' : ''} ${highlight ? 'highlight' : ''} ${last ? 'last-card' : ''}" aria-label="${esc(label)}" ${controls}>${back ? cardBackSvg() : cardSvg(card)}${badge}</${tag}>`;
}

function shell(content) {
  const playing = screen === 'game';
  return `<div class="app-shell app-viewport ${playing ? 'is-playing' : 'is-lobby'}">
    <header class="app-bar">
      ${playing
        ? `<button type="button" class="app-tool" data-action="home" aria-label="Volver al inicio" title="Volver al inicio">${icon('back')}</button><h1 class="game-brand">Cuarenta</h1>`
        : '<button type="button" class="brand" data-action="home" aria-label="Cuarenta, inicio"><span class="brand-mark" aria-hidden="true">40</span><span class="studio-brand-word">Baraja ecuatoriana</span></button>'}
      <nav class="app-tools" aria-label="Herramientas">
        <button type="button" class="app-tool" data-action="settings" aria-label="Ajustes" title="Ajustes">${icon('settings')}${playing ? '' : '<span>Ajustes</span>'}</button>
      </nav>
    </header>
    <main id="main" class="workspace" tabindex="-1">${content}</main>
  </div>`;
}

function renderHome() {
  detachTableScroll(app);
  const saved = session.view(0);
  const draw = session.dealerDraw;
  const canResume = draw || (saved && saved.status !== 'finished');
  app.innerHTML = shell(`<section class="quick-home studio-home" aria-labelledby="setup-heading">
    <div class="home-cover">
      <h1 id="setup-heading">Cuarenta</h1>
      <div class="studio-illustration">${COVER_CARDS}</div>
    </div>
    <div class="home-actions${canResume ? ' has-saved' : ''}">
      ${canResume ? `<button class="button resume-button" type="button" data-action="resume">${icon('play')} <span>${draw ? 'Continuar sorteo' : 'Continuar partida'}</span><span class="resume-score">${draw ? icon('arrow') : `${saved.players[0].score} a ${saved.players[1].score}`}</span></button>` : ''}
      <button class="button primary start-button" type="button" data-action="quick-play"><span>Jugar contra ${esc(newGameOptions().names[1])}</span>${icon('arrow')}</button>
      ${privateAvailable ? `<button class="button local-entry private-entry" type="button" data-action="private-table">${icon('shield')}<span>${privateTable.credential ? 'Volver a mi mesa privada' : 'Mesa privada'}</span>${icon('arrow')}</button>` : ''}
      <button class="button learn-entry studio-row" type="button" data-action="tutorial">${icon('book')}<span>Aprender a jugar<small>Practica una mano con ayuda</small></span>${icon('arrow')}</button>
      <button class="button local-entry studio-row" type="button" data-action="local-game">${icon('people')}<span>Dos jugadores<small>Compartan el mismo dispositivo</small></span>${icon('arrow')}</button>
      <button class="button studio-row studio-custom" type="button" data-action="felt-settings">${icon('palette')}<span>Personalizar mesa<small><b data-table-city-name>${esc(cityNames[prefs.tableCity])}</b> · <b data-studio-felt-name>${esc(feltNames[prefs.feltTheme])}</b></small></span><i class="studio-felt-dot" aria-hidden="true"></i></button>
    </div>
  </section>`);
}

function updateHomeMatchLabels() {
  const play = app.querySelector('.start-button span');
  if (play) play.textContent = `Jugar contra ${newGameOptions().names[1]}`;
}

function scorePanel(v) {
  const rows = v.players.map((player, index) => {
    const current = v.status === 'playing' && !locked && player.id === v.turn;
    const gathered = player.capturedCount === 1 ? '1 carta recogida' : `${player.capturedCount} cartas recogidas`;
    const closing = player.score === 38 ? (legacyRules(v) ? ' · Cierra con caída' : ' · Cierra con caída o ronda') : '';
    return `<div class="score-row${current ? ' is-current' : ''}">
      <div class="score-name"><span class="score-dot${index ? ' opponent-dot' : ''}" aria-hidden="true"></span><span>${esc(player.name)}</span>${current ? '<span class="score-turn">Turno</span>' : ''}</div>
      <strong class="score-number">${player.score}</strong>
      <div class="score-track" aria-hidden="true"><span class="${index ? 'opponent-fill' : ''}" style="width:${Math.min(100, player.score / 40 * 100)}%"></span></div>
      <small class="score-meta">${gathered} · ${player.handCount} en mano${closing}</small>
    </div>`;
  }).join('');
  return `<section class="score-panel" aria-labelledby="score-heading">
    <header class="aside-panel-header"><span class="aside-panel-icon">${icon('trophy')}</span><h2 class="aside-panel-title" id="score-heading">Marcador</h2><span class="score-goal">A 40 puntos</span></header>
    ${rows}
    <div class="score-rule">${icon('spark')} Caída y limpia: ${v.rules.comboPoints} puntos</div>
  </section>`;
}

function gameSidebar(v, history) {
  const recent = history.slice(-7).reverse().map((event, index) =>
    `<li class="${index === 0 ? 'latest' : ''}${event.points ? ' is-scoring' : ''}">
      <span class="history-icon">${icon(event.points ? 'spark' : 'cards')}</span><span>${esc(event.text)}</span>
    </li>`
  ).join('');
  return `<aside class="game-aside" aria-label="Marcador e historial">
    ${scorePanel(v)}
    <section class="history-panel" aria-labelledby="history-heading">
      <header class="aside-panel-header"><span class="aside-panel-icon">${icon('cards')}</span><h2 class="aside-panel-title" id="history-heading">Últimas jugadas</h2></header>
      <ol class="history-list">${recent || '<li>La baraja está lista.</li>'}</ol>
    </section>
    <button type="button" class="help-tile" data-action="rules">${icon('book')}<span>Reglas de la mesa</span>${icon('arrow')}</button>
  </aside>`;
}

function tableLayoutPicker() {
  const buttons = Object.entries(tableLayouts).map(([value, label]) =>
    `<button type="button" data-action="table-layout" data-layout="${value}" aria-pressed="${prefs.tableLayout === value}">${label}</button>`
  );
  return `<div class="table-layout-choice">
    <span class="table-layout-label" aria-hidden="true">Vista de la mesa</span>
    <div class="table-layout-picker" role="group" aria-label="Vista de la mesa">${buttons.join('')}</div>
  </div>`;
}

function changeTableLayout(layout) {
  if (!Object.hasOwn(tableLayouts, layout)) return;
  horizontalRequested = layout === 'horizontal';
  if (!horizontalRequested) releaseNativeRotation();
  const changed = prefs.tableLayout !== layout;
  prefs.tableLayout = layout;
  updateGameOrientation();
  for (const button of document.querySelectorAll('.table-layout-picker button')) {
    button.setAttribute('aria-pressed', String(button.dataset.layout === layout));
  }
  if (changed && !savePreferences(prefs)) toast('No se pudo guardar la orientación en este navegador.');
  if (horizontalRequested) void requestNativeRotation();
}

function updateGameOrientation() {
  const physicalLandscape = window.innerWidth > window.innerHeight;
  const rotated = horizontalRequested && mobileView.matches && !physicalLandscape;
  const root = document.documentElement;
  if (root.classList.contains('is-rotated-view') !== rotated) app.scrollTop = 0;
  root.classList.toggle('is-rotated-view', rotated);
  const gameShell = app.querySelector('.app-shell');
  if (!gameShell) return;
  const landscape = landscapeGame.matches || rotated;
  const compact = landscape && (rotated ? window.innerWidth : window.innerHeight) <= 500;
  gameShell.classList.toggle('is-compact-play', compact);
  if (screen !== 'game') return;
  gameShell.classList.toggle('is-landscape-play', landscape);
  gameShell.querySelector('#main').dataset.tableLayout = prefs.tableLayout;
}

async function requestNativeRotation() {
  const orientation = window.screen?.orientation;
  if (!mobileView.matches || !orientation?.lock || pendingNativeRotation || rotationOwnsLock) return;
  pendingNativeRotation = true;
  try {
    if (!document.fullscreenElement && document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      rotationOwnsFullscreen = document.fullscreenElement === document.documentElement;
    }
    if (!horizontalRequested) return;
    await orientation.lock('landscape');
    rotationOwnsLock = true;
  } catch {
    // The rotated page remains available when the browser declines a native lock.
  } finally {
    pendingNativeRotation = false;
    if (!horizontalRequested) releaseNativeRotation();
    updateGameOrientation();
  }
}

function releaseNativeRotation() {
  if (rotationOwnsLock) {
    try { window.screen?.orientation?.unlock?.(); } catch { /* Restore the page even if the browser refuses. */ }
  }
  rotationOwnsLock = false;
  if (rotationOwnsFullscreen && document.fullscreenElement === document.documentElement) {
    document.exitFullscreen().catch(() => {});
  }
  rotationOwnsFullscreen = false;
}

function rankInSentence(rank) {
  if (rank === 'A') return 'el as';
  return `${['J', 'Q', 'K'].includes(rank) ? 'la' : 'el'} ${rank}`;
}

function playLabelFor(move) {
  if (!move) return 'Jugar carta';
  const rank = impactCards.get(move.cardId).rank;
  if (!move.captureIds.length) return `Dejar ${rankInSentence(rank)}`;
  if (move.captureIds.length === 1) return move.clean || move.fall ? `Recoger ${rankInSentence(rank)}` : 'Recoger pareja';
  return 'Recoger las cartas';
}

function describePlay(move) {
  if (!move) return 'Elige una carta de tu mano.';
  if (move.rondaFall) return '¡Caída a la ronda! Con esta jugada ganas la partida.';
  if (move.winsGame) return 'Con esta jugada llegas a 40.';
  const rank = impactCards.get(move.cardId).rank;
  if (move.fall && move.clean) return `Igualas la última carta y dejas la mesa limpia. Sumas ${move.points} puntos.`;
  if (move.fall) return `Igualas la última carta. Es caída y sumas ${move.points} puntos.`;
  if (!move.captureIds.length) return 'Tu carta se queda sobre la mesa.';
  const bonus = move.clean && move.points ? `. Limpia, +${move.points}.` : '.';
  // The engine orders the base of a capture before any cards in the ladder.
  if (move.kind === 'sum') {
    const [first, second] = move.captureIds.slice(0, 2).map(id => impactCards.get(id).rank);
    const ladder = move.captureIds.length > 2 ? ' y la escalera' : '';
    return `Con tu ${rank} recoges ${first} + ${second}${ladder}${bonus}`;
  }
  if (move.captureIds.length > 1) return `Recoges ${move.captureIds.length + 1} cartas con tu ${rank}${bonus}`;
  if (!move.clean) {
    const courtPair = { A: 'los dos ases', J: 'las dos sotas', Q: 'las dos reinas', K: 'los dos reyes' };
    return courtPair[rank] ? `Junta ${courtPair[rank]}.` : `Junta tu ${rank} con el de la mesa.`;
  }
  return `Tu ${rank} recoge ${rankInSentence(rank)} de la mesa${bonus}`;
}

function turnPrompt(view) {
  const previous = view.lastPlay;
  const card = view.table.find(item => item.id === previous?.cardId);
  if (!card || previous.playerId === view.currentPlayerId) return describePlay(null);
  return `${view.players[previous.playerId].name} dejó ${rankInSentence(card.rank)}. Elige tu carta.`;
}

function cityFrontispiece() {
  return `<h2 class="city-frontispiece"><span class="sr-only">Mesa de <span data-table-city-name>${esc(cityNames[prefs.tableCity])}</span> · <span data-table-city-detail>${esc(cityDetails[prefs.tableCity])}</span></span></h2>`;
}

function tableHeading() {
  return '<div class="craft-table-heading"><p class="table-zone-label">Mesa</p><button type="button" class="table-scroll-step" data-action="scroll-table" hidden>Ver más ↓</button></div>';
}

function updateTableScrollButton(board) {
  const button = board.previousElementSibling?.querySelector('.table-scroll-step');
  if (!button) return;
  const limit = board.scrollHeight - board.clientHeight;
  button.hidden = limit <= 1;
  if (button.hidden) {
    board.removeAttribute('tabindex');
    return;
  }
  board.tabIndex = 0;
  const atEnd = board.scrollTop >= limit - 1;
  const label = atEnd ? 'Volver arriba ↑' : 'Ver más ↓';
  if (button.textContent !== label) button.textContent = label;
  button.setAttribute('aria-label', atEnd ? 'Volver a las primeras cartas de la mesa' : 'Ver más cartas de la mesa');
}

function lastRowScrollTop(board) {
  const limit = Math.max(0, board.scrollHeight - board.clientHeight);
  const label = board.lastElementChild?.querySelector('.last-card-label');
  if (!limit || !label) return limit;
  // A short viewport may only fit the top of a card. Keep its badge and index visible.
  const bounds = board.getBoundingClientRect();
  const badge = label.getBoundingClientRect();
  const start = document.documentElement.classList.contains('is-rotated-view')
    ? bounds.right - badge.right : badge.top - bounds.top;
  return Math.max(0, Math.min(limit, board.scrollTop + start - 2));
}

function fitTableScroll(board) {
  const position = tableScrollPositions.get(board);
  if (!position) return;
  // Showing the navigation button can itself change the height left for cards.
  updateTableScrollButton(board);
  const end = lastRowScrollTop(board);
  if (position.follow) board.scrollTop = end;
  position.follow = board.scrollTop >= end - 1;
  position.height = board.clientHeight;
  position.width = board.clientWidth;
  updateTableScrollButton(board);
}

function detachTableScroll(container) {
  const board = container.querySelector('.table-cards-many');
  if (!board) return null;
  tableSizeObserver?.unobserve(board);
  const follow = board.scrollTop >= lastRowScrollTop(board) - 1;
  return { key: board.dataset.tableKey, tail: board.dataset.tableTail, top: board.scrollTop,
    count: board.childElementCount, follow };
}

function restoreTableScroll(container, previous) {
  const board = container.querySelector('.table-cards-many');
  if (!board) return;
  const sameTable = previous?.key === board.dataset.tableKey;
  // Drops append to the table. On a selection or capture, keep the reader's place.
  const newDrop = !sameTable || (previous.tail !== board.dataset.tableTail &&
    (board.childElementCount > previous.count || board.lastElementChild.classList.contains('last-card')));
  const position = { follow: newDrop || previous.follow };
  tableScrollPositions.set(board, position);
  if (!newDrop) board.scrollTop = previous.top;
  fitTableScroll(board);
  board.addEventListener('scroll', () => {
    // A resize can also emit scroll events while the browser clamps its old offset.
    if (position.width !== board.clientWidth || position.height !== board.clientHeight) return;
    position.follow = board.scrollTop >= lastRowScrollTop(board) - 1;
    updateTableScrollButton(board);
  }, { passive: true });
  tableSizeObserver?.observe(board);
}

function tableCardsMarkup(view, captureIds = [], picking = false, suggested = []) {
  const count = view.table.length;
  const density = count > 22 ? 4 : count > 14 ? 3 : count > 8 ? 2 : 1;
  const cards = view.table.map(card => cardMarkup(card, {
    highlight: captureIds.includes(card.id),
    selected: picking && captureIds.includes(card.id),
    interactive: picking, action: 'practice-capture', coach: suggested.includes(card.id),
    last: view.lastPlay?.cardId === card.id,
  })).join('');
  const crowded = count >= 6;
  const metadata = crowded ? ` data-table-key="${esc(view.id)}/${view.round}" data-table-tail="${esc(view.table[count - 1].id)}"` : '';
  return `<div class="table-cards${crowded ? ' table-cards-many' : ''}" data-table-density="${density}"${metadata} style="--table-card-count:${count}" role="${crowded ? 'region' : 'group'}" aria-label="Cartas sobre la mesa">${cards || '<div class="empty-table">Mesa vacía</div>'}</div>`;
}

function handMarkup(player, { active, selected, suggested, action = 'select-card' }) {
  const cards = player.hand?.map(card => cardMarkup(card, {
    interactive: active, selected: card.id === selected, coach: card.id === suggested, action,
  })).join('');
  return `<div class="own-hand ${active ? '' : 'waiting-hand'}" style="--cards-in-hand:${player.hand?.length || 1}">${cards || '<span class="empty-table">Sin cartas</span>'}</div>`;
}

function scorePlayers(view, active) {
  return view.players.map(player => `<span class="score-player${active && player.id === view.turn ? ' is-current' : ''}">
    <span title="${esc(player.name)}">${esc(player.name)}</span><strong>${player.score}</strong>
  </span>`);
}

function renderGame(dealDelay) {
  const v = getView();
  if (!v) { screen = 'home'; renderHome(); return; }
  const me = v.players[viewer];
  const other = v.players[1 - viewer];
  const myTurn = v.turn === viewer && v.status === 'playing' && !locked &&
    (!privateGame || privateConnection === 'connected');
  const moves = myTurn ? legalMoves(v, viewer).filter(move => move.cardId === selectedId) : [];
  selectedMoveIndex = Math.min(selectedMoveIndex, Math.max(0, moves.length - 1));
  const chosen = moves[selectedMoveIndex];
  const captureIds = chosen?.captureIds || [];

  let turn = 'Tu turno';
  if (v.status === 'round-end') turn = 'Fin del ciclo';
  else if (v.status === 'finished') turn = 'Partida terminada';
  else if (locked) turn = 'Cambio de turno';
  else if (privateGame && privateConnection !== 'connected') turn = 'Reconectando a la mesa…';
  else if (!myTurn) turn = privateGame ? `Turno de ${other.name}` : `${other.name} está pensando…`;

  const ronda = locked ? null : v.rondas?.[viewer];
  const hasRonda = ronda && me.hand?.some(card => ronda.cardIds.includes(card.id));
  const score = scorePlayers(v, !locked && v.status === 'playing');
  const scoreLabel = v.players.map(player => `${player.name} ${player.score}`).join(', ');
  const instruction = myTurn ? (chosen ? describePlay(chosen) : turnPrompt(v)) : turn;
  const playButton = v.status === 'round-end' ? '<button class="button primary play-button" data-action="round-summary">Ver el conteo</button>'
    : v.status === 'finished' ? '<button class="button primary play-button" data-action="result">Ver resultado</button>'
      : `<button class="button primary play-button" data-action="play" ${chosen ? '' : 'disabled'}>${esc(playLabelFor(chosen))} ${icon('arrow')}</button>`;

  const tableScroll = detachTableScroll(app);
  app.innerHTML = shell(`
    <div class="game-layout">
      <section class="game-column${locked ? ' is-locked' : ''}" aria-label="Partida de Cuarenta">
        <div class="game-overview">
          ${cityFrontispiece()}
          <button type="button" class="compact-score" data-action="game-summary" aria-label="${esc(scoreLabel)}. Abrir marcador e historial" title="Marcador e historial">
            ${score[0]}<span class="score-target">Meta 40</span>${score[1]}
          </button>
          <p class="game-turn" data-current="${myTurn}" aria-live="polite">${esc(instruction)}</p>
        </div>
        <section class="game-table${locked ? ' table-locked' : ''}" aria-label="Mesa">
          ${tableArt(prefs.tableCity)}
          ${locked ? `<div class="privacy-curtain">
            <div class="privacy-icon">${icon('eye')}</div>
            <h2>${v.players[v.turn].name === 'Tú' ? 'Es tu turno' : 'Turno de ' + esc(v.players[v.turn].name)}</h2>
            <button class="button gold" data-action="reveal">Ver mi mano ${icon('arrow')}</button>
          </div>` : `<div class="table-center">
            ${tableHeading()}
            ${tableCardsMarkup(v, captureIds)}
          </div>`}
        </section>
        ${locked ? '' : `<section class="own-zone" aria-label="Tu mano">
          <p class="table-zone-label">Tu mano</p>
          ${hasRonda ? `<div class="ronda-notice">${icon('spark')} Tu ronda de ${esc(ronda.rank)} · +2 puntos</div>` : ''}
          ${handMarkup(me, { active: myTurn, selected: selectedId })}
        </section>
        <div class="action-panel">
          <div class="move-controls">
            ${moves.length > 1 ? `<button class="button outline option-button" data-action="next-capture">Otra captura · ${selectedMoveIndex + 1}/${moves.length}</button>` : ''}
            ${playButton}
          </div>
        </div>`}
      </section>
    </div>`);
  updateGameOrientation();
  restoreTableScroll(app, tableScroll);
  const column = app.querySelector('.game-column');
  const table = app.querySelector('.game-table');
  const dealKey = `${v.id}/${v.round}/${v.deal}`;
  // Deal the visible hand after the player unlocks it in pass-and-play.
  if (!locked && v.status === 'playing' && renderedDeal !== dealKey) {
    renderedDeal = dealKey;
    table.classList.add('is-dealing');
    column.classList.add('is-dealing');
    if (dealDelay && prefs.sound) {
      setTimeout(() => {
        if (screen === 'game' && renderedDeal === dealKey && !modal.open) playSound('deal');
      }, dealDelay);
    } else if (!dealDelay) {
      playSound('deal');
    }
  }
  const turnKey = `${v.id}/${v.revision}/${viewer}`;
  if (myTurn && renderedTurn !== turnKey) {
    renderedTurn = turnKey;
    column.classList.add('is-fresh-turn');
  }
  table.classList.toggle('is-fresh-play', pendingCardArrival);
  pendingCardArrival = false;
}

function render(dealDelay = 0) {
  document.documentElement.classList.toggle('reduce-motion', prefs.reducedMotion);
  applyFelt();
  if (screen === 'home') {
    renderHome();
    updateGameOrientation();
  } else {
    renderGame(dealDelay);
  }
}

function focusGame() {
  app.querySelector('#main').focus({ preventScroll: true });
  app.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function announce(text) { document.querySelector('#announcement').textContent = text; }
function toast(text) {
  const node = document.querySelector('#toast');
  clearTimeout(toastTimer); node.textContent = text; node.hidden = false;
  toastTimer = setTimeout(() => { node.hidden = true; }, 4500);
}

function getAudioContext() {
  if (!audioContext || audioContext.state === 'closed') {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    audioContext = new Context();
  }
  return audioContext;
}

function playSound(effect) {
  if (!prefs.sound || document.hidden) return;
  try {
    const context = getAudioContext();
    if (!context) return;
    if (context.state === 'running') {
      playCardSound(context, effect);
      return;
    }
    const requestedAt = performance.now();
    void context.resume().then(() => {
      // An interrupted browser may resume after the relevant play is over.
      if (prefs.sound && !document.hidden && context.state === 'running' && performance.now() - requestedAt < 350) {
        playCardSound(context, effect);
      }
    }).catch(() => {});
  } catch { /* Sound never interrupts the game. */ }
}

function playMoveSound(move, won) {
  let effect = 'place';
  if (won) effect = 'win';
  else if (move.fall) effect = 'fall';
  else if (move.captureIds.length) effect = 'capture';
  playSound(effect);
}

function musicIsActive() {
  return prefs.music && (tableMusic.isPlaying || Boolean(musicAttempt));
}

function startMusic(reportError = false) {
  const trackId = prefs.musicTrack;
  if (!prefs.music || document.hidden || musicAttempt?.trackId === trackId) return;
  if (!musicActivated && navigator.userActivation?.hasBeenActive === false) return;
  musicActivated = true;
  const attempt = { trackId };
  musicAttempt = attempt;
  const status = modal.querySelector('#music-status');
  if (status) { status.hidden = true; status.textContent = ''; }
  void tableMusic.start({ trackId, volume: prefs.musicVolume }).then(played => {
    if (musicAttempt !== attempt) return;
    musicAttempt = null;
    if (played || !reportError) return;
    toggleMusic(false);
    const message = 'No se pudo iniciar la música. Puedes volver a activarla en Preferencias.';
    const currentStatus = modal.open && modal.querySelector('#music-status');
    if (currentStatus) { currentStatus.textContent = message; currentStatus.hidden = false; }
    else toast(message);
  });
}

function pauseMusic() {
  musicAttempt = null;
  tableMusic.pause();
}

function toggleMusic(enabled) {
  prefs.music = enabled;
  if (!savePreferences(prefs)) toast('No se pudo guardar la preferencia de música.');
  const checkbox = modal.querySelector('#music-enabled');
  if (checkbox) checkbox.checked = enabled;
  if (enabled) startMusic(true);
  else pauseMusic();
}

function cancelBot() { clearTimeout(botTimer); botTimer = null; }
function scheduleBot(delay = 0) {
  cancelBot();
  if (privateGame) return;
  const v = session.view(0);
  if (screen !== 'game' || document.hidden || modal.open || !v || v.mode !== 'solo' || v.turn !== 1 || v.status !== 'playing') return;
  const revision = v.revision;
  botTimer = setTimeout(() => {
    if (privateGame || session.revision !== revision || screen !== 'game' || document.hidden || modal.open) return;
    try {
      const botView = session.view(1);
      const command = chooseBotMove(botView, {
        feedbackChallenge: prefs.feedbackMode ? prefs.feedbackChallenge : 0,
      });
      const move = command && legalMoves(botView, 1).find(candidate =>
        candidate.cardId === command.cardId && candidate.captureIds.length === command.captureIds.length &&
        candidate.captureIds.every(id => command.captureIds.includes(id)));
      if (!move) throw new Error('No se pudo resolver el turno de la máquina.');
      session.dispatch({ type: 'PLAY', move: command }); afterMove(move, 1);
    } catch (error) { toast(error.message); render(); }
  }, Math.max(delay, prefs.quickBot || prefs.reducedMotion ? 280 : 1000));
}

function showPlayImpact(view, move, actor) {
  const win = view.status === 'finished';
  const board = app.querySelector('.game-table');
  if (move?.captureIds.length) {
    return renderCaptureScene(board, move, impactCards, {
      own: actor === viewer, name: view.players[actor].name, animated: animateTable(),
      victory: win && ['victory', 'ronda-fall'].includes(view.lastEvent?.kind),
      rondaVictory: win && view.lastEvent?.kind === 'ronda-fall',
    });
  }
  if (!win) return 0;
  const roundWin = ['ronda-victory', 'ronda-fall'].includes(view.lastEvent?.kind);
  const caption = roundWin
    ? (view.lastEvent.kind === 'ronda-fall' ? '¡Caída a la ronda!' : '¡Ronda ganadora!')
    : '¡Partida ganada!';
  const cardId = view.lastEvent?.kind === 'ronda-victory'
    ? (locked ? undefined : view.rondas?.[view.winner]?.cardIds[0])
    : view.lastEvent?.kind === 'four-kind' ? undefined : move?.cardId;
  const card = impactCards.get(cardId);
  return renderImpact(board, roundWin ? 'ronda' : 'win', caption, card);
}

const animateTable = () => !document.hidden && !prefs.reducedMotion && !systemReducedMotion.matches;

function renderImpact(target, kind, caption, card) {
  if (!target || !animateTable()) return 0;
  const impact = document.createElement('div');
  impact.className = `play-impact play-impact--${kind}`;
  impact.setAttribute('aria-hidden', 'true');
  impact.innerHTML = `
    <span class="impact-rays"></span><span class="impact-ring"></span>
    <span class="impact-particles">${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>
    <span class="impact-hand">
      <svg viewBox="0 0 96 96" aria-hidden="true">
        <path d="M36 95 25 74C18 68 12 61 8 52c-2-5 3-10 8-7l13 9L20 22c-2-6 5-10 9-5l12 24L35 12c-1-7 7-9 10-3l9 27-1-25c0-6 8-7 10-1l6 27 5-16c2-6 10-5 10 2l-3 34c0 12-4 23-12 30l-5 8Z" fill="currentColor"/>
      </svg>
    </span>
    <span class="impact-card">${cardMarkup(card, { back: !card })}</span>
    <span class="impact-caption">${caption}</span>`;
  target.append(impact);
  setTimeout(() => impact.remove(), 1080);
  return 1080;
}

function presentGameStatus(move, actor) {
  const view = getView();
  if (!view || modal.open) return;
  if (!move && view.status === 'finished') playSound('win');
  const delay = showPlayImpact(view, move, actor);
  if (view.status === 'playing') {
    const dealing = app.querySelector('.game-table.is-dealing') && animateTable();
    scheduleBot(Math.max(delay, dealing ? 660 : 0));
    return;
  }
  const showStatus = (showDealWin = false) => {
    const current = getView();
    if (screen !== 'game' || modal.open || current?.id !== view.id || current.revision !== view.revision) return;
    if (showDealWin) {
      const winDelay = showPlayImpact(view);
      if (winDelay) { setTimeout(showStatus, winDelay); return; }
    }
    if (view.status === 'round-end') showRoundSummary();
    else if (view.status === 'finished') showResult();
  };
  const dealWinAfterCapture = move?.captureIds.length > 0 && ['ronda-victory', 'four-kind'].includes(view.lastEvent?.kind);
  if (delay) setTimeout(() => showStatus(dealWinAfterCapture), delay);
  else showStatus();
}

function afterMove(move, actor) {
  selectedId = null; selectedMoveIndex = 0;
  const v = getView();
  if (v.mode === 'pass' && v.status === 'playing') locked = true;
  pendingPassMove = locked ? { id: v.id, revision: v.revision, move, actor } : null;
  const message = locked && v.lastEvent?.kind === 'ronda' ? 'Nuevo reparto.' : v.lastEvent?.text;
  announce(message || 'Jugada realizada.');
  playMoveSound(move, v.status === 'finished');
  pendingCardArrival = !locked && move.captureIds.length === 0;
  render(260);
  presentGameStatus(locked ? undefined : move, actor);
}

function showDealerDraw(draw) {
  const { cards, dealer, options } = draw;
  const state = cards.length === 0 ? 'ready' : dealer === null ? 'tie' : 'winner';
  const seats = cards.map((card, i) => `<div class="dealer-draw-seat" data-winner="${dealer === i}">
    ${cardMarkup(card)}<span class="dealer-draw-name">${esc(options.names[i])}</span>
  </div>`).join('');
  const dealName = options.names[dealer];
  const firstName = dealer === null ? '' : options.names[1 - dealer];
  const result = state === 'tie' ? 'Empate. Saquen otra carta cada uno.' : state === 'winner'
    ? `${dealName === 'Tú' ? 'Tú repartes' : `${dealName} reparte`}. ${firstName === 'Tú' ? 'Tú juegas primero' : `${firstName} juega primero`}.` : '';
  showModal('dealer-draw', `<section class="dealer-draw" data-state="${state}">
    <button type="button" class="icon-button dealer-draw-close" data-action="close-modal" aria-label="Volver al inicio">${icon('close')}</button>
    <h2 class="dealer-draw-heading" id="modal-title">La carta mayor</h2>
    <p class="dealer-draw-intro">Quien saque la carta más alta reparte primero.</p>
    <div class="dealer-draw-felt">
      ${state === 'ready' ? `<button type="button" class="dealer-draw-pile" data-action="draw-cards" aria-label="Sacar una carta para cada jugador">
        <span class="playing-card card-back" aria-hidden="true">${cardBackSvg()}</span><span class="dealer-draw-pile-label">Toca el mazo</span>
      </button>` : `<div class="dealer-draw-pair">${seats}</div>`}
    </div>
    ${state === 'ready' ? '' : `<p id="dealer-draw-result" class="dealer-draw-status">${esc(result)}</p>
      <button type="button" class="dealer-draw-action button primary" data-action="${state === 'tie' ? 'draw-cards' : 'deal-after-draw'}" aria-describedby="dealer-draw-result">
        ${state === 'tie' ? 'Desempatar' : 'Repartir cartas'} ${icon('arrow')}
      </button>`}
  </section>`);
  modal.querySelector('.dealer-draw-pile, .dealer-draw-action').focus({ preventScroll: true });
}

function beginDealerDraw(options) {
  try {
    const draw = session.beginDealerDraw(options);
    stopPrivateTable();
    cancelBot();
    closeModal(false);
    screen = 'home';
    pendingPassMove = null;
    render();
    app.querySelector('[data-action="resume"]').focus({ preventScroll: true });
    showDealerDraw(draw);
    if (!musicIsActive()) startMusic();
    if (session.warning) toast(session.warning);
  } catch (error) { toast(error.message); }
}

function finishDealerDraw() {
  try {
    const view = session.finishDealerDraw();
    closeModal(false);
    screen = 'game'; viewer = 0; locked = view.mode === 'pass'; selectedId = null; selectedMoveIndex = 0;
    render(); focusGame(); announce('Partida iniciada.');
    if (!musicIsActive()) startMusic();
    presentGameStatus();
    if (session.warning) toast(session.warning);
  } catch (error) { toast(error.message); }
}

function newGameOptions(gameMode = 'solo', gameDifficulty = difficulty, points = comboPoints) {
  const clean = (value, fallback) => value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20) || fallback;
  const names = [clean(draftNames.player, gameMode === 'pass' ? 'Jugador 1' : 'Tú'), clean(draftNames[gameMode], gameMode === 'solo' ? DEFAULT_BOT_NAME : 'Jugador 2')];
  if (names[0] === names[1]) names[1] = names[1].slice(0, 17) + ' 2';
  return { mode: gameMode, names, comboPoints: points, difficulty: gameDifficulty };
}

function requestNewGame(options) {
  const prior = session.view(0);
  const draw = session.dealerDraw;
  if (!draw && (!prior || prior.status === 'finished')) {
    beginDealerDraw(options);
    return;
  }
  const names = draw ? draw.options.names : prior.players.map(player => player.name);
  const previous = draw ? 'el sorteo' : 'la partida';
  showModal('replace', `${modalHeader('¿Empezar otra partida?')}<p class="modal-intro">Al empezar el sorteo se reemplazará ${previous} de ${esc(names[0])} y ${esc(names[1])}.</p><button id="confirm-new" class="button primary full-width">Sí, empezar el sorteo ${icon('cards')}</button><button class="button text-button full-width" data-action="close-modal">Conservar ${previous}</button>`);
  modal.querySelector('#confirm-new').addEventListener('click', () => beginDealerDraw(options), { once: true });
  modal.querySelector('[data-action="close-modal"]').focus();
}

function showModal(kind, content) {
  cartonCount?.cancel();
  cartonCount = null;
  cancelBot();
  if (kind !== 'practice') cancelPracticeReply();
  if (!modal.open) lastFocus = document.activeElement;
  const tableScroll = modal.open ? detachTableScroll(modal) : null;
  modalKind = kind;
  modal.dataset.kind = kind;
  modal.innerHTML = content;
  if (!modal.open) modal.showModal();
  if (kind === 'practice') restoreTableScroll(modal, tableScroll);
}

function closeModal(resume = true) {
  detachTableScroll(modal);
  cartonCount?.cancel();
  cartonCount = null;
  if (!privateGame && (modalKind === 'private-wait' || modalKind === 'private-setup')) stopPrivateTable();
  cancelPracticeReply();
  if (modal.open) modal.close();
  modalKind = null;
  delete modal.dataset.kind;
  if (lastFocus?.isConnected) lastFocus.focus();
  if (resume) scheduleBot();
}

function modalHeader(title, eyebrow = '') {
  return `<div class="modal-top">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<button class="icon-button" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button></div><h2 id="modal-title">${title}</h2>`;
}

function rememberOpenTable(code) {
  try {
    if (code) sessionStorage.setItem(PRIVATE_RESTORE_KEY, code);
    else sessionStorage.removeItem(PRIVATE_RESTORE_KEY);
  } catch { /* Storage is optional. */ }
}

function shouldRestoreTable() {
  try {
    return privateTable.credential && sessionStorage.getItem(PRIVATE_RESTORE_KEY) === privateTable.credential.code;
  } catch { return false; }
}

function stopPrivateTable() {
  if (!privateOpen) return;
  privateOpen = false;
  privateGame = false;
  privateRoom = null;
  rememberOpenTable('');
  privateTable.disconnect();
  const entry = app.querySelector('.private-entry span');
  if (entry && privateTable.credential) entry.textContent = 'Volver a mi mesa privada';
}

function normalizePrivateCode(value) {
  return String(value ?? '').trim().toUpperCase();
}

function showPrivateSetup(code = '', message = '') {
  const invitation = /^[2-9A-HJ-NP-Z]{10}$/.test(code);
  const create = `<button id="private-create" type="submit" class="button ${invitation ? 'outline' : 'primary'}">Crear mesa ${icon('cards')}</button>`;
  const join = `<button id="private-join" type="submit" class="button ${invitation ? 'primary' : 'outline'}">Unirme ${icon('arrow')}</button>`;
  privateOpen = true;
  showModal('private-setup', `${modalHeader(invitation ? 'Únete a la mesa' : 'Mesa privada', 'DOS DISPOSITIVOS')}
    <form id="private-setup" class="private-form">
      <label for="private-name">Tu nombre</label>
      <input id="private-name" name="name" maxlength="20" autocomplete="nickname" placeholder="Tu nombre" required>
      <label for="private-code">Código de mesa</label>
      <input id="private-code" name="code" maxlength="10" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Código de invitación" value="${esc(code)}">
      <p class="private-message" role="status">${esc(message)}</p>
      <div class="private-actions">${invitation ? join + create : create + join}</div>
      ${privateTable.credential ? '<button type="button" class="button text-button full-width" data-action="private-resume">Volver a mi mesa</button>' : ''}
    </form>`);
  modal.querySelector('#private-name').value = draftNames.player;
}

async function openPrivateTable(code = '') {
  if (!privateAvailable) return;
  showPrivateSetup(code);
  if (privateTable.credential && (!code || privateTable.credential.code === code)) {
    await runPrivateSetup(() => privateTable.restore());
  }
}

async function runPrivateSetup(operation) {
  const form = modal.querySelector('#private-setup');
  if (!form || form.inert) return;
  const message = form.querySelector('.private-message');
  form.inert = true;
  message.textContent = 'Conectando…';
  try {
    await operation();
  } catch (error) {
    if (form.isConnected) message.textContent = error.message;
  } finally {
    form.inert = false;
    if (form.isConnected && message.textContent === 'Conectando…') message.textContent = '';
  }
}

function showPrivateWaiting(room) {
  const invitation = new URL(location.pathname, location.origin);
  invitation.searchParams.set('mesa', room.code);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(invitation.hostname);
  showModal('private-wait', `${modalHeader('Invita a la otra persona', 'MESA PRIVADA')}
    <p class="modal-intro">${loopback ? 'Para jugar desde otro dispositivo, usa el enlace de red que muestra el servidor. Después podrás compartir el código de esta mesa.' : 'Comparte el enlace o el código de la mesa.'}</p>
    <div class="private-invitation">
      <strong id="private-room-code">${esc(room.code)}</strong>
      <label for="private-invite">Enlace de invitación</label>
      <input id="private-invite" type="url" value="${esc(invitation.href)}" readonly>
      <div class="private-actions">
        <button type="button" class="button primary" data-action="private-copy">Copiar enlace</button>
        ${navigator.share ? '<button type="button" class="button outline" data-action="private-share">Compartir</button>' : ''}
      </div>
    </div>
    <p class="private-message" role="status">${privateConnection === 'reconnecting' ? 'Reconectando a la mesa…' : 'Esperando a la otra persona…'}</p>`);
}

async function copyPrivateInvitation(share = false) {
  const input = modal.querySelector('#private-invite');
  const message = modal.querySelector('.private-message');
  if (!input) return;
  try {
    if (share) {
      await navigator.share({ title: 'Cuarenta', text: 'Juega conmigo en mi mesa privada.', url: input.value });
      return;
    }
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(input.value);
    else {
      input.select();
      if (!document.execCommand('copy')) throw new Error('Copia manual');
    }
    if (message?.isConnected) message.textContent = 'Enlace copiado. La mesa sigue abierta.';
  } catch (error) {
    if (error.name === 'AbortError' || !input.isConnected) return;
    input.focus();
    input.select();
    if (message?.isConnected) message.textContent = 'Mantén pulsado el enlace y selecciona Copiar.';
  }
}

function receivePrivateRoom(room) {
  if (!privateOpen || !room) return;
  const prior = privateRoom;
  privateRoom = room;
  rememberOpenTable(room.code);
  if (!room.view) {
    if (modalKind !== 'private-wait') showPrivateWaiting(room);
    return;
  }
  const entering = !privateGame || room.view.id !== prior?.view?.id;
  if (entering) {
    privateGame = true;
    closeModal(false);
    screen = 'game';
    viewer = room.seat;
    locked = false;
    pendingPassMove = null;
    selectedId = null;
    selectedMoveIndex = 0;
    const locationWithoutInvite = new URL(location.href);
    locationWithoutInvite.searchParams.delete('mesa');
    history.replaceState(history.state, '', locationWithoutInvite);
    render();
    focusGame();
    startMusic();
    presentGameStatus();
    return;
  }
  if (room.view.revision === prior?.view?.revision) {
    if (modalKind === 'result') showResult();
    return;
  }
  if (modalKind === 'round' && room.view.status !== 'round-end') closeModal(false);
  selectedId = null;
  selectedMoveIndex = 0;
  pendingCardArrival = room.view.lastPlay?.cardId !== prior?.view?.lastPlay?.cardId &&
    room.view.table.some(card => card.id === room.view.lastPlay?.cardId);
  announce(room.view.lastEvent?.text || 'La mesa se actualizó.');
  render();
  presentGameStatus();
}

function updatePrivateConnection(status, error) {
  const previous = privateConnection;
  privateConnection = status;
  if (!privateOpen || previous === status) return;
  if (status === 'expired') {
    privateGame = false;
    privateRoom = null;
    rememberOpenTable('');
    screen = 'home';
    render();
    showPrivateSetup('', error?.message || 'Esta mesa se cerró. Puedes crear otra.');
  } else if (privateGame) {
    render();
  } else if (modalKind === 'private-wait') {
    const message = modal.querySelector('.private-message');
    if (message) message.textContent = status === 'connected' ? 'Esperando a la otra persona…' : 'Reconectando a la mesa…';
  }
}

async function sendPrivateMove(button, command, fields = {}) {
  const view = getView();
  if (!privateGame || privateConnection !== 'connected' || privatePending || !view) return;
  privatePending = true;
  button.disabled = true;
  try {
    await privateTable[command]({ ...fields, gameId: view.id, expectedRevision: view.revision });
  } catch (error) {
    if (privateGame) toast(error.message);
  } finally {
    if (button.isConnected) button.disabled = false;
    privatePending = false;
  }
}

function resumePrivateTableFromLocation() {
  if (!privateAvailable) return;
  const params = new URLSearchParams(location.search);
  const code = normalizePrivateCode(params.get('mesa'));
  if (code || shouldRestoreTable()) void openPrivateTable(code);
}

function showSoloLevels() {
  const strengths = {
    easy: 'Para cogerle el ritmo a las cartas.',
    medium: 'Busca parejas y aprovecha las sumas.',
    hard: 'Mira qué podrías recoger en tu turno.',
    expert: 'Piensa en la respuesta y en la siguiente jugada.',
  };
  const options = Object.entries(difficultyNames).map(([key, label], index) => `
    <button type="button" class="button level-option${key === difficulty ? ' is-selected' : ''}" data-action="start-solo" data-difficulty="${key}">
      <span class="level-suit" aria-hidden="true">${['♣', '♦', '♥', '♠'][index]}</span>
      <span><strong>${label}</strong><small>${strengths[key]}</small></span>
      ${icon('arrow')}
    </button>`).join('');
  showModal('solo-levels', `${modalHeader('Elige tu nivel', `Jugar con ${esc(newGameOptions().names[1])}`)}
    <div class="solo-levels" role="group" aria-label="Nivel de juego">${options}</div>`);
  const title = modal.querySelector('#modal-title');
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

function showSetupOptions(gameMode = 'solo') {
  const local = gameMode === 'pass';
  const opponentLabel = local ? 'Jugador 2' : 'Nombre del rival';
  const opponentDefault = local ? 'Jugador 2' : DEFAULT_BOT_NAME;
  showModal('setup-options', `${modalHeader(local ? 'Dos jugadores' : 'Tu partida')}
    ${local ? '<p class="modal-intro">Al terminar tu turno, pasa el dispositivo. Cada persona verá solo su mano.</p>' : ''}
    <div class="match-options">
      <div class="name-fields">
        <label>${local ? 'Jugador 1' : 'Tu nombre'}<input id="player-name" name="player" autocomplete="off" maxlength="20" placeholder="${local ? 'Jugador 1' : 'Tú'}" value="${esc(draftNames.player)}"></label>
        <label>${opponentLabel}<input id="opponent-name" name="opponent" data-opponent-mode="${gameMode}" autocomplete="off" maxlength="20" placeholder="${opponentDefault}" value="${esc(draftNames[gameMode])}"></label>
      </div>
      ${local ? '' : `<div class="difficulty-picker">
        <label for="bot-difficulty">Nivel del rival</label>
        <select id="bot-difficulty" name="difficulty" aria-describedby="difficulty-note">${Object.entries(difficultyNames).map(([key, label]) =>
          `<option value="${key}" ${difficulty === key ? 'selected' : ''}>${label}</option>`
        ).join('')}</select>
        <p class="difficulty-note" id="difficulty-note">${difficultyNotes[difficulty]}</p>
      </div>`}
      <div class="combo-choice"><span>Caída y limpia juntas</span>
        <div role="group" aria-label="Puntos de caída y limpia">
          ${[2, 4].map(points => `<button type="button" class="${comboPoints === points ? 'chosen' : ''}" data-action="combo" data-points="${points}" aria-pressed="${comboPoints === points}">${points} puntos</button>`).join('')}
        </div>
      </div>
      ${tableLayoutPicker()}
      ${local
        ? `<button class="button primary full-width" data-action="start-local">Sortear quién reparte ${icon('arrow')}</button>`
        : `<button class="button primary full-width" data-action="close-modal">Listo ${icon('check')}</button>`}
      <button class="button text-button full-width" data-action="rules">Ver reglas</button>
    </div>`);
  const title = modal.querySelector('#modal-title');
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

function showGameSummary() {
  const v = getView();
  if (!v) return;
  const history = locked ? v.history.filter(event => event.kind !== 'ronda') : v.history;
  const level = v.mode === 'solo' ? ` · ${difficultyNames[v.difficulty || 'medium']}` : '';
  showModal('game-summary', `${modalHeader('Resumen de partida')}
    <p class="modal-intro">${privateGame ? `Mesa privada ${esc(privateRoom.code)} · ` : ''}Ciclo ${v.round} · Reparto ${v.deal}/4 · ${v.deckCount} por repartir${level}</p>
    ${gameSidebar(v, history)}
    ${!privateGame && session.warning ? `<p class="modal-intro">${esc(session.warning)}</p>` : ''}`);
}

function showRules() {
  const v = screen === 'game' ? getView() : null;
  const old = legacyRules(v);
  const points = v?.rules.comboPoints ?? comboPoints;
  const rondaText = old ? 'Tres iguales al repartir dan 2 puntos solo si tienes menos de 30. Esta partida guardada mantiene el perfil anterior, sin victoria por caída a la ronda.' : 'Tres cartas del mismo valor al repartir forman una ronda y suman 2 puntos automáticamente, incluso desde 30 o 38. Si esos puntos llevan a 40, ganas. Cuatro iguales tienen prioridad y ganan directamente. Si ambos alcanzan 40 por ronda en el mismo reparto, gana el asiento que empieza.';
  showModal('rules', `${modalHeader('Las reglas, sobre la mesa.', old ? 'PERFIL LOCAL V1 · PARTIDA ANTERIOR' : 'PERFIL LOCAL V2 · RONDA GANADORA')}<p class="modal-intro">Una chica a 40 puntos, con 40 cartas y cinco cartas por reparto. Las reglas se fijan al comenzar.</p><div class="rule-scores"><div><strong>2</strong><span>Caída</span></div><div><strong>2</strong><span>Ronda</span></div><div><strong>${points}</strong><span>Caída y limpia</span></div></div>${old ? '' : '<p class="rule-callout">Caída a la ronda = victoria inmediata, sin necesitar 40 puntos.</p>'}<div class="rules-list"><details open><summary>Ronda: tres cartas iguales</summary><p>${rondaText} El valor de tu ronda solo se muestra en tu mano.</p></details>${old ? '' : '<details open><summary>Caída a la ronda: partida ganada</summary><p>Si tu rival juega una de las tres cartas originales de su ronda y tú la capturas por igualdad en el turno inmediato siguiente, ganas. Puede ser la primera, segunda o tercera carta de esa ronda. Debe ser el mismo reparto: recogerla por suma, incluirla en una escalera o capturarla más tarde no da esta victoria.</p></details>'}<details><summary>Capturas, caída y limpia</summary><p>Iguala una carta de la mesa o suma exactamente dos cartas numéricas para obtener el valor de la tuya. Por ejemplo, con un 6 recoges 2 + 4; A + 2 + 3 no es una suma válida. Elige una sola base de captura y completa su escalera: A, 2, 3, 4, 5, 6, 7, J, Q, K. Si falta un valor, termina. Las figuras no se suman. Caer a la carta del turno rival anterior da 2 puntos. La limpia deja la mesa vacía y da 2; juntas valen ${points}.</p></details><details><summary>Cartón y cartas que sobran</summary><p>20 cartas recogidas dan 6 puntos. Cada carta adicional suma uno, redondeando a par. El cartón solo suma hasta 30. En empate, 2 puntos al siguiente repartidor. Si ambos tienen menos de 20 sin empatar, nadie cobra. Las sobrantes se descartan.</p></details><details><summary>El cierre desde 38</summary><p>En las jugadas, desde 38 solo puntúa una caída, no una limpia. ${old ? '' : 'Una nueva ronda también suma sus 2 puntos y cierra la partida. La caída a una ronda gana con cualquier marcador.'} Cuatro iguales al repartir ganan automáticamente; si ambos los reciben, se repite ese reparto.</p></details><details><summary>Cuatro niveles, las mismas reglas</summary><p>Fácil elige jugadas legales al azar. Medio prioriza puntos y capturas. Difícil evalúa respuestas inmediatas y cuida sus cartas de ronda. Experto compara hasta 12 jugadas priorizadas y 8 respuestas probables del rival, y calcula una contra-jugada con las cartas que conserva. La retroalimentación local puede ampliar o reducir esta búsqueda. No recibe la mano rival ni el orden del mazo. Su búsqueda es heurística y no garantiza la victoria.</p></details><details><summary>Esta edición local</summary><p>Sin reloj ni penalizaciones por esperar. Juega contra la máquina o comparte el dispositivo, ocultando las manos entre turnos. El guardado pertenece a este navegador.</p></details></div><button class="button primary full-width" data-action="close-modal">Todo claro ${icon('check')}</button>`);
}

function applyFelt() {
  document.documentElement.dataset.felt = prefs.feltTheme;
  document.documentElement.dataset.city = prefs.tableCity;
}

function setTableAppearance({ city = prefs.tableCity, theme = prefs.cityFelts[city] }) {
  if (!FELT_THEMES.includes(theme) || !Object.hasOwn(cityNames, city)) return;
  if (city !== prefs.tableCity) {
    const artwork = tableArt(city);
    for (const svg of document.querySelectorAll('.table-city-art')) svg.outerHTML = artwork;
    for (const label of document.querySelectorAll('[data-table-city-name]')) label.textContent = cityNames[city];
    for (const label of document.querySelectorAll('[data-table-city-detail]')) label.textContent = cityDetails[city];
    for (const label of document.querySelectorAll('[data-follow-city]')) label.dataset.city = city;
  }
  prefs.feltTheme = theme;
  prefs.tableCity = city;
  prefs.cityFelts[city] = theme;
  applyFelt();
  for (const label of document.querySelectorAll('[data-table-felt-name], [data-studio-felt-name]')) label.textContent = feltNames[theme];
  for (const button of modal.querySelectorAll('.felt-option, .city-option')) {
    const selected = button.dataset.felt === theme || button.dataset.city === city;
    button.setAttribute('aria-pressed', String(selected));
    if (button.dataset.city === city) button.dataset.printFelt = theme;
  }
  if (!savePreferences(prefs)) toast('No se pudo guardar el diseño de mesa.');
}

function showTableAppearance() {
  const cities = TABLE_CITIES.map(({ id, name }) =>
    `<button type="button" class="city-option" data-action="table-city" data-city="${id}" data-art-city="${id}" data-print-felt="${prefs.cityFelts[id]}" aria-pressed="${id === prefs.tableCity}"><span class="city-option-print" aria-hidden="true"></span><span class="city-option-caption">${esc(name)}</span></button>`
  ).join('');
  const colors = FELT_THEMES.map(theme =>
    `<button type="button" class="felt-option" data-action="felt-theme" data-felt="${theme}" aria-pressed="${theme === prefs.feltTheme}"><span class="felt-swatch" data-felt-option="${theme}" aria-hidden="true"></span><span>${feltNames[theme]}</span></button>`
  ).join('');
  const backAction = modalKind === 'settings' ? 'settings' : 'close-modal';
  showModal('table-design', `${settingsHeader('Diseño de mesa', backAction)}
    <div class="settings-content felt-settings">
      <figure class="table-preview" aria-label="Vista previa de la mesa">
        <div class="felt-preview">${tableArt(prefs.tableCity)}
          <span class="taller-city-print" data-follow-city data-city="${prefs.tableCity}" aria-hidden="true"></span>
          <span class="sample-pair" aria-hidden="true">${COVER_CARDS}</span>
        </div>
        <figcaption aria-live="polite"><strong data-table-city-name>${cityNames[prefs.tableCity]}</strong><span class="sample-color">Paño <b data-table-felt-name>${feltNames[prefs.feltTheme]}</b></span></figcaption>
      </figure>
      <p id="table-city-label" class="table-choice-label">Elige una ciudad</p>
      <div class="city-options" role="group" aria-labelledby="table-city-label">${cities}</div>
      <p id="table-color-label" class="table-choice-label">Color del paño</p>
      <div class="felt-options" role="group" aria-labelledby="table-color-label">${colors}</div>
    </div>
    ${settingsFooter()}`);
  modal.scrollTop = 0;
  modal.querySelector('#modal-title').focus({ preventScroll: true });
}

function settingsHeader(title, backAction = 'close-modal') {
  return `<header class="settings-header">
    <button type="button" class="icon-button" data-action="${backAction}" aria-label="${backAction === 'settings' ? 'Volver a ajustes' : `Cerrar ${title.toLowerCase()}`}">${icon('back')}</button>
    <h2 id="modal-title" tabindex="-1">${title}</h2>
  </header>`;
}

function settingsFooter() {
  return `<footer class="settings-footer">
    <button type="button" class="button primary settings-done" data-action="close-modal">Listo ${icon('check')}</button>
  </footer>`;
}

function settingSwitch(label, input, description = '') {
  return `<label class="preference-row">
    <span><strong>${label}</strong>${description ? `<small>${description}</small>` : ''}</span>
    ${input}
    <span class="switch" aria-hidden="true"></span>
  </label>`;
}

function preferenceSwitch(key, label, description) {
  return settingSwitch(label, `<input type="checkbox" role="switch" data-preference="${key}"${prefs[key] ? ' checked' : ''}>`, description);
}

function audioSettings() {
  const volume = Math.round(prefs.musicVolume * 100);
  const tracks = MUSIC_TRACKS.map(({ id, title }) =>
    `<option value="${esc(id)}"${id === prefs.musicTrack ? ' selected' : ''}>${esc(title)}</option>`
  ).join('');
  return `<details class="settings-group settings-fold music-settings">
    <summary>${icon('music')} <span>Música y sonido<small>Instrumentales y sonidos de las cartas</small></span>${icon('arrow')}</summary>
    <div class="settings-controls">
      ${settingSwitch('Música de fondo', `<input type="checkbox" role="switch" id="music-enabled"${prefs.music ? ' checked' : ''}>`)}
      <div class="music-options">
        <label for="music-track">Instrumental<select id="music-track">${tracks}</select></label>
        <div class="music-volume">
          <label for="music-volume">Volumen</label><output id="music-level" for="music-volume">${volume}%</output>
          <input type="range" id="music-volume" min="0" max="100" value="${volume}">
        </div>
      </div>
      <p class="music-status" id="music-status" role="status" hidden></p>
      ${preferenceSwitch('sound', 'Sonidos de la mesa', 'Reparto, jugadas y capturas.')}
    </div>
  </details>`;
}

function showSettings() {
  const inGame = screen === 'game';
  const links = [];
  if (inGame) links.push(['tutorial', 'book', 'Aprender a jugar'], ['new', 'cards', 'Nueva partida']);
  else links.push(['setup-options', 'cards', 'Nombres y reglas de la mesa']);
  const shortcuts = links.map(([action, symbol, label]) =>
    `<button type="button" class="settings-link" data-action="${action}">${icon(symbol)} <span>${label}</span> ${icon('arrow')}</button>`
  ).join('');
  const adjustment = prefs.feedbackChallenge > 0 ? 'Más difícil' : prefs.feedbackChallenge < 0 ? 'Más accesible' : 'Estándar';
  showModal('settings', `
    ${settingsHeader('Ajustes')}
    <div class="settings-content">
      <button type="button" class="design-feature" data-action="felt-settings">
        <span class="design-miniature" aria-hidden="true">${tableArt(prefs.tableCity)}<span>40</span></span>
        <span class="design-label"><strong>Diseño de mesa</strong><small>${cityNames[prefs.tableCity]} · ${feltNames[prefs.feltTheme]}</small></span>
        ${icon('arrow')}
      </button>
      ${audioSettings()}
      <details class="settings-group settings-fold">
        <summary>${icon('settings')} <span>Ritmo de juego<small>Movimiento, turnos y nivel experto</small></span>${icon('arrow')}</summary>
        <div class="settings-controls">
          ${preferenceSwitch('reducedMotion', 'Reducir movimiento', systemReducedMotion.matches ? 'Tu dispositivo ya lo tiene activado.' : 'Suaviza las animaciones de las cartas.')}
          ${preferenceSwitch('quickBot', 'Turnos rápidos del rival', 'Acorta la pausa antes de que juegue su carta.')}
          ${preferenceSwitch('feedbackMode', 'Valoración del Experto', 'Al final de una partida en Experto.')}
          <div class="settings-calibration">
            <span>Ajuste del Experto <strong>${adjustment}</strong></span>
            ${prefs.feedbackChallenge ? '<button type="button" class="button text-button" data-action="reset-feedback">Restablecer</button>' : ''}
          </div>
        </div>
      </details>
      <div class="settings-other">
        ${inGame ? `<div class="settings-orientation">${tableLayoutPicker()}</div>` : ''}
        <nav class="settings-shortcuts" aria-label="Opciones de la partida">${shortcuts}</nav>
      </div>
    </div>
    ${settingsFooter()}`);
  modal.scrollTop = 0;
  modal.querySelector('#modal-title').focus({ preventScroll: true });
}

function shouldAskBotFeedback(v) {
  return Boolean(v && prefs.feedbackMode && v.mode === 'solo' && v.difficulty === 'expert' && feedbackCompletedMatchId !== v.id);
}

function completeBotFeedback(matchId) {
  if (!matchId) return;
  feedbackCompletedMatchId = matchId;
  try { globalThis.localStorage?.setItem(FEEDBACK_MATCH_KEY, matchId); }
  catch { /* Keep the choice for this open page even when storage is unavailable. */ }
}

function rateBot(rating) {
  if (rating === 'too-easy') prefs.feedbackChallenge = Math.min(3, prefs.feedbackChallenge + 1);
  else if (rating === 'too-hard') prefs.feedbackChallenge = Math.max(-3, prefs.feedbackChallenge - 1);
  const saved = savePreferences(prefs);
  completeBotFeedback(session.view(0)?.id);
  showResult();
  const adjustment = prefs.feedbackChallenge > 0 ? 'El Experto analizará más variantes.' : prefs.feedbackChallenge < 0 ? 'El Experto analizará menos variantes.' : 'El Experto mantiene su búsqueda estándar.';
  toast(saved ? `Gracias por tu valoración. ${adjustment}` : 'Gracias por tu valoración; no se pudieron guardar los ajustes en este navegador.');
}

function cancelPracticeReply() {
  clearTimeout(practiceReplyTimer);
  practiceReplyTimer = null;
}

function openPractice(restart = false) {
  const points = (screen === 'game' ? getView()?.rules.comboPoints : comboPoints) ?? 2;
  const dealing = restart || practice?.state.rules.comboPoints !== points;
  if (dealing) {
    const rematch = restart && practice ? practice.rematch + 1 : 0;
    const state = createPracticeGame(points, rematch);
    cancelPracticeReply();
    practice = { state, rematch, selected: null, captures: new Set(), hintLevel: 0, feedback: '', recap: '' };
    playSound('deal');
  }
  showPractice('#modal-title', dealing);
  schedulePracticeReply();
}

function practiceMoves(view = publicView(practice.state, 0)) {
  return legalMoves(view, 0).filter(move => move.cardId === practice.selected);
}

function selectedPracticeMove(moves) {
  return moves.find(move => move.captureIds.length === practice.captures.size && move.captureIds.every(id => practice.captures.has(id)));
}

function ruleClue(move) {
  if (!move) return 'Observa tu mano y el marcador antes de elegir.';
  if (move.kind === 'drop') return 'Si tu carta no recoge, déjala sobre la mesa.';
  if (move.fall) return 'Para una caída, iguala la carta que Don Julio acaba de dejar.';
  if (move.kind === 'sum') return 'Busca dos cartas de la mesa que juntas valgan lo mismo que tu carta.';
  if (move.captureIds.length > 1) return 'Encuentra una pareja y sigue con los valores consecutivos.';
  return 'Busca el mismo valor en tu mano y en la mesa. El palo puede ser distinto.';
}

function practiceCoach(view, chosen, hint) {
  if (view.turn === 1) return [practice.recap || 'Don Julio está pensando…', ''];
  if (practice.feedback) return [practice.feedback, 'Puedes tocar una carta otra vez para desmarcarla.'];
  if (chosen) {
    if (chosen.kind === 'drop') return [describePlay(chosen), 'Pulsa Dejar para terminar tu turno.'];
    return [describePlay(chosen), `${chosen.captureIds.length + 1} cartas para tu cartón.`];
  }
  if (hint) {
    if (practice.hintLevel === 1) return [ruleClue(hint), 'Puedes probar o pedir que se marquen las cartas.'];
    if (!practice.selected) return [`Toca ${cardLabel(impactCards.get(hint.cardId))} de tu mano.`, hint.captureIds.length ? 'Después elige qué recoger de la mesa.' : 'Esa carta se queda en la mesa.'];
    if ([...practice.captures].some(id => !hint.captureIds.includes(id))) {
      return ['Desmarca las cartas que sobran.', hint.captureIds.length ? 'Conserva solo las que indica la pista.' : 'Deja tu carta sin recoger ninguna.'];
    }
    return [hint.captureIds.length ? 'Busca las cartas señaladas en la mesa.' : 'Puedes dejar esta carta en la mesa.', ruleClue(hint)];
  }
  if (practice.selected) return ['¿Qué cartas recogerías?', 'Toca las cartas de la mesa y comprueba tu jugada.'];
  return [view.revision ? 'Elige una carta de tu mano.' : 'Abres tú. Elige una carta de tu mano.', practice.recap || 'En la mesa vacía, tu primera carta se queda.'];
}

function practiceFinish(view) {
  const summary = view.roundSummary;
  const tied = summary && summary.captured[0] === summary.captured[1];
  const explanation = summary
    ? tied ? `Empataron en cartas. ${view.dealer === 0 ? 'Don Julio recibe dos puntos porque le toca repartir' : 'Recibes dos puntos porque te toca repartir'} en el siguiente ciclo.`
      : 'Con 20 cartas recogidas se cobran 6 puntos de cartón. Si recoges más, sumas uno por carta adicional y redondeas al par superior. El cartón suma hasta 30.'
    : view.lastEvent?.text;
  const score = scorePlayers(view, false);
  return `<section class="practice-finish">
    <h3>${summary ? 'Completaste el ciclo' : 'Terminaste la partida'}</h3>
    <div class="compact-score" aria-label="Marcador de la práctica">${score[0]}<span class="score-target">Meta 40</span>${score[1]}</div>
    ${summary ? `<div class="practice-results">
      ${view.players.map((player, index) => `<div><strong>${esc(player.name)}</strong><span>${summary.captured[index]} cartas · +${summary.awarded[index]} por cartón</span></div>`).join('')}
    </div>` : ''}
    <p>${esc(explanation)}</p>
    ${summary ? '<p>En una partida normal se vuelve a repartir hasta que alguien gana.</p>' : ''}
    <p>En niveles más altos, Don Julio calcula más jugadas. En Dos jugadores, se pasan el dispositivo entre turnos. Las reglas son las mismas.</p>
    <div class="practice-finish-actions">
      <button type="button" class="button gold" data-action="tutorial-easy">Jugar en Fácil ${icon('arrow')}</button>
      <button type="button" class="button outline" data-action="tutorial-sums">Practicar otra suma</button>
      <button type="button" class="button outline" data-action="quick-play">Elegir nivel</button>
      <button type="button" class="button outline" data-action="local-game">Dos jugadores</button>
    </div>
  </section>`;
}

function showPractice(focus, dealing = false, showFinal = false) {
  const view = publicView(practice.state, 0);
  if (view.status === 'round-end' && !showFinal) {
    showRoundSummary(view, true);
    return;
  }
  const playing = view.status === 'playing';
  const myTurn = playing && view.turn === 0;
  const moves = practiceMoves(view);
  const chosen = selectedPracticeMove(moves);
  const hint = myTurn && practice.hintLevel ? practiceHint(practice.state, practice.selected, practice.captures) : null;
  const marked = practice.hintLevel === 2 ? hint : null;
  const [instruction, detail] = practiceCoach(view, chosen, hint);
  const score = scorePlayers(view, playing);
  const ronda = view.rondas[0];
  const hasRonda = ronda?.cardIds.some(id => view.players[0].hand.some(card => card.id === id));
  const scroll = modal.open && modalKind === 'practice' ? modal.scrollTop : 0;
  showModal('practice', `<header class="practice-header">
    <button type="button" data-action="close-modal" aria-label="Salir de la partida guiada">${icon('back')}</button>
    <h2 id="modal-title" tabindex="-1">Aprender a jugar</h2>
    <span class="practice-step">${playing ? `Reparto ${view.deal} de 4` : 'Fin de práctica'}</span>
  </header>
  <progress class="practice-meter" value="${playing ? view.revision : 40}" max="40" aria-label="Progreso de la partida guiada"></progress>
  <section class="practice-game" data-revision="${view.revision}" data-turn="${view.turn}" data-status="${view.status}" data-hint-level="${practice.hintLevel}" aria-label="Partida guiada en Fácil">
    ${playing ? `<div class="game-column${dealing ? ' is-dealing' : ''}">
      <div class="game-overview">
        ${cityFrontispiece()}
        <div class="compact-score" aria-label="Marcador de la práctica">${score[0]}<span class="score-target">Meta 40</span>${score[1]}</div>
        <p class="game-turn" data-current="${myTurn}">${myTurn ? 'Tu turno' : 'Juega Don Julio'}</p>
      </div>
      <section class="game-table" aria-label="Mesa">
        ${tableArt(prefs.tableCity)}
        <div class="table-center">${tableHeading()}${tableCardsMarkup(view, [...practice.captures], myTurn && Boolean(practice.selected), practice.selected ? marked?.captureIds : [])}</div>
      </section>
      <section class="own-zone" aria-label="Tu mano">
        <p class="table-zone-label">Tu mano</p>
        ${hasRonda ? `<div class="ronda-notice">${icon('spark')} Tu ronda de ${esc(ronda.rank)} · Tres iguales · +2 puntos</div>` : ''}
        ${handMarkup(view.players[0], {
          active: myTurn, selected: practice.selected, suggested: marked?.cardId, action: 'practice-card',
        })}
      </section>
      <div class="action-panel">
        <div class="practice-coach" tabindex="-1" aria-live="polite">
          <strong>${esc(instruction)}</strong><span>${esc(detail)}</span>
        </div>
        <div class="move-controls">
          <button type="button" class="button outline practice-hint" data-action="practice-hint" ${myTurn ? '' : 'disabled'}>${['Pista', 'Marcar cartas', 'Ocultar pista'][practice.hintLevel]}</button>
          <button type="button" class="button gold play-button" data-action="practice-play" ${myTurn && practice.selected ? '' : 'disabled'}>${chosen ? esc(playLabelFor(chosen)) : practice.selected ? 'Comprobar' : 'Jugar carta'} ${icon('arrow')}</button>
        </div>
      </div>
    </div>` : practiceFinish(view)}
  </section>
  <nav class="practice-links" aria-label="Opciones de la partida guiada">
    <button type="button" data-action="practice-lessons">Retos de reglas</button>
    ${playing ? '<button type="button" data-action="tutorial-sums">Practicar sumas</button>' : ''}
    <button type="button" data-action="practice-restart">Nuevo reparto</button>
  </nav>`);
  modal.scrollTop = playing ? scroll : 0;
  if (focus) modal.querySelector(playing ? focus : '#modal-title')?.focus({ preventScroll: true });
}

function playPracticeMove(move, playerId) {
  const focusedAction = document.activeElement?.dataset.action;
  const focus = playerId === 1 && ['close-modal', 'practice-lessons', 'practice-restart'].includes(focusedAction)
    ? `[data-action="${focusedAction}"]`
    : '.practice-coach';
  const previous = practice.state;
  const next = applyMove(previous, { ...move, playerId, expectedRevision: previous.revision });
  practice.state = next;
  practice.selected = null;
  practice.captures.clear();
  practice.hintLevel = 0;
  practice.feedback = '';
  const played = impactCards.get(move.cardId).rank;
  if (playerId === 0) {
    practice.recap = move.captureIds.length
      ? `Recogiste ${move.captureIds.length + 1} cartas para tu cartón${move.points ? ` y sumaste ${move.points} puntos` : ''}.`
      : `Dejaste ${rankInSentence(played)} en la mesa.`;
  }
  else {
    const action = move.captureIds.length ? `recogió ${move.captureIds.length + 1} cartas con un ${played}` : `dejó un ${played} en la mesa`;
    const points = move.points ? ` y ganó ${move.points} puntos` : '';
    practice.recap = next.deal !== previous.deal ? 'Tienes cinco cartas nuevas. La mesa sigue como quedó.' : `Don Julio ${action}${points}.`;
  }
  const dealing = next.deal !== previous.deal;
  if (dealing) playSound('deal');
  else playMoveSound(move, next.status === 'finished');
  const sceneOptions = {
    own: playerId === 0, name: next.players[playerId].name, animated: animateTable(),
    victory: next.status === 'finished' && ['victory', 'ronda-fall'].includes(next.lastEvent?.kind),
    rondaVictory: next.lastEvent?.kind === 'ronda-fall',
  };
  if (next.status !== 'playing' && move.captureIds.length) {
    const board = modal.querySelector('.practice-game .game-table');
    const delay = renderCaptureScene(board, move, impactCards, sceneOptions);
    if (delay) {
      for (const button of modal.querySelectorAll('.practice-game button')) button.disabled = true;
      setTimeout(() => {
        if (board.isConnected && modal.open && modalKind === 'practice' && practice.state === next) showPractice(focus);
      }, delay);
      return;
    }
  }
  showPractice(focus, dealing);
  const delay = next.status === 'playing' ? renderCaptureScene(modal.querySelector('.game-table'), move, impactCards, sceneOptions) : 0;
  schedulePracticeReply(delay);
}

function schedulePracticeReply(delay = 0) {
  cancelPracticeReply();
  if (!modal.open || modalKind !== 'practice' || document.hidden ||
      practice.state.status !== 'playing' || practice.state.turn !== 1) return;
  practiceReplyTimer = setTimeout(() => {
    practiceReplyTimer = null;
    if (!modal.open || modalKind !== 'practice' || document.hidden) return;
    const reply = choosePracticeReply(practice.state);
    if (reply) playPracticeMove(reply, 1);
  }, Math.max(delay, prefs.quickBot ? 250 : 500));
}

function resetTutorialAttempt() {
  tutorialCardId = null;
  tutorialCaptures.clear();
  tutorialFeedback = '';
  tutorialHint = 0;
}

function openTutorial(track = tutorialTrack, restart = false, completedSum = null) {
  const points = (screen === 'game' ? getView()?.rules.comboPoints : comboPoints) ?? 2;
  if (points !== tutorialComboPoints) {
    const all = createTutorialLessons(points);
    tutorialCourses = {
      starter: Object.keys(beginnerGuide).map(id => all.find(lesson => lesson.id === id)),
      extra: all.filter(lesson => !Object.hasOwn(beginnerGuide, lesson.id)),
      // Independent attempts let a player repeat the sums without resetting the main course.
      sums: ['suma-dos', 'suma'].map(id => ({ ...all.find(lesson => lesson.id === id) })),
    };
    tutorialComboPoints = points;
    tutorialSolved.clear();
    restart = true;
  }
  if (restart || track !== tutorialTrack) {
    const course = tutorialCourses[track];
    if (restart) course.forEach(lesson => tutorialSolved.delete(lesson));
    if (track === 'sums' && completedSum) tutorialSolved.set(course[0], completedSum);
    tutorialTrack = track;
    const firstUnsolved = course.findIndex(lesson => !tutorialSolved.has(lesson));
    tutorialStep = firstUnsolved === -1 ? course.length : firstUnsolved;
    resetTutorialAttempt();
  }
  showTutorial('#modal-title');
}

function tutorialLinks({ back = false, complete = false } = {}) {
  return `<nav class="tutorial-links" aria-label="Opciones de práctica">
    <button type="button" data-action="tutorial">Partida guiada</button>
    ${back ? '<button type="button" data-action="tutorial-prev">Anterior</button>' : ''}
    <button type="button" data-action="tutorial-restart">${complete ? 'Repetir práctica' : 'Reiniciar'}</button>
    ${tutorialTrack === 'starter'
      ? '<button type="button" data-action="tutorial-extra">Más retos</button>'
      : '<button type="button" data-action="tutorial-starter">Práctica fácil</button>'}
  </nav>`;
}

function tutorialHeader(title, { step, total, solved } = {}) {
  return `<header class="tutorial-header">
    <button type="button" data-action="close-modal" aria-label="Salir de la práctica">${icon('back')}</button>
    <span class="tutorial-header-label">${tutorialTrack === 'sums' ? 'Practicar sumas' : tutorialTrack === 'starter' ? 'Aprender a jugar' : 'Más retos'}</span>
    ${step ? `<span class="tutorial-step-count">${step} de ${total}</span>` : ''}
  </header>
  ${step ? `<progress class="tutorial-meter" value="${solved}" max="${total}" aria-label="Retos completados"></progress>` : ''}
  <h2 id="modal-title" class="tutorial-title">${esc(title)}</h2>`;
}

function tutorialBoard(lesson, answer, guidedChoice) {
  const play = lesson.type === 'play';
  const hand = answer?.after?.hand ?? lesson.hand;
  const table = answer?.after?.table ?? lesson.table;
  const handOnly = !play && table.length === 0;
  const lastCard = answer ? (answer.after?.move?.kind === 'drop' ? answer.after.move.cardId : null) : lesson.lastCardId;
  const suggestedCaptures = tutorialCardId === guidedChoice?.cardId ? guidedChoice?.captureIds : [];
  return `<div class="lesson-board tutorial-board${answer ? ' is-solved' : ''}" data-hand-only="${handOnly}" role="group" aria-label="Mesa de ${esc(cityNames[prefs.tableCity])}">
    ${tableArt(prefs.tableCity)}
    ${handOnly ? '' : `<p class="tutorial-zone-label tutorial-table-label">Mesa</p>
    <div class="tutorial-table">${table.map(card => cardMarkup(card, {
      selected: !answer && tutorialCaptures.has(card.id), last: card.id === lastCard,
      interactive: play && Boolean(tutorialCardId) && !answer,
      coach: suggestedCaptures?.includes(card.id) && !tutorialCaptures.has(card.id), action: 'tutorial-capture',
    })).join('') || '<span class="tutorial-empty">Mesa vacía</span>'}</div>`}
    <p class="tutorial-zone-label tutorial-hand-label">Tu mano</p>
    <div class="tutorial-hand">${hand.map(card => cardMarkup(card, {
      selected: !answer && card.id === tutorialCardId, interactive: play && !answer,
      coach: card.id === guidedChoice?.cardId && card.id !== tutorialCardId, action: 'tutorial-card',
    })).join('') || '<span class="tutorial-empty">Sin cartas</span>'}</div>
  </div>`;
}

function tutorialHintText(lesson, route) {
  if (lesson.type === 'quiz') return `Busca «${route.label}».`;
  if (tutorialCardId !== route.cardId) {
    const card = lesson.hand.find(item => item.id === route.cardId);
    return `Toca la carta marcada en tu mano: ${cardLabel(card)}.`;
  }
  if (!route.captureIds.length) return 'Deja la mesa tal como está y pulsa Jugar carta.';
  if ([...tutorialCaptures].some(id => !route.captureIds.includes(id))) return 'Desmarca las cartas que sobran y conserva las que indica la pista.';
  if (route.captureIds.every(id => tutorialCaptures.has(id))) return 'Ya están todas las cartas. Pulsa Recoger cartas.';
  return route.captureIds.length === 1 ? 'Toca la carta marcada en la mesa.' : 'Toca las cartas marcadas en la mesa.';
}

const quizClues = {
  'caida-limpia': 'Revisa el valor que elegiste para caída y limpia juntas al preparar la mesa.',
  'ronda-privada': 'Cuenta las cartas del mismo valor y fíjate en cuándo las recibiste.',
  carton: 'Calcula primero el cartón de 21 cartas. Luego comprueba hasta dónde puede subir el marcador por cartón.',
  'empate-carton': 'Las dos pilas tienen el mismo tamaño. Fíjate en quién va a repartir después.',
  'treinta-ocho': 'Con 38, importa cómo empezó la captura. ¿Igualaste la última carta del rival?',
  'ronda-cierre': 'Identifica la bonificación del reparto y cuánto te falta para llegar a 40.',
  'cuatro-iguales': 'Cuenta cuántos palos del mismo valor tienes. Compáralos con los tres de una ronda.',
};

function showTutorial(focus, keepScroll = false) {
  const scroll = modal.open && modalKind === 'tutorial' ? modal.scrollTop : 0;
  const lessons = tutorialCourses[tutorialTrack];
  const lesson = lessons[tutorialStep];
  const count = lessons.filter(item => tutorialSolved.has(item)).length;
  if (!lesson) {
    showModal('tutorial', `${tutorialHeader('¡Listo para jugar!')}
      <div class="tutorial-game tutorial-finish" data-track="${tutorialTrack}">
        <div class="winner-symbol">${icon('trophy')}</div>
        <p class="tutorial-feedback" data-tone="correct">${count} de ${lessons.length} retos completados. ${tutorialTrack === 'sums' ? 'Ya practicaste dos sumas distintas.' : 'En una partida, al elegir tu carta, la mesa marca lo que puedes recoger.'}</p>
        <div class="tutorial-actions">
          <button type="button" class="button primary" data-action="tutorial-easy">Jugar en Fácil ${icon('arrow')}</button>
          ${tutorialTrack !== 'sums' ? '<button type="button" class="button outline" data-action="tutorial-sums">Practicar otra suma</button>' : ''}
        </div>
        ${tutorialLinks({ complete: true })}
      </div>`);
  } else {
    const answer = tutorialSolved.get(lesson);
    const [title, prompt, explanation] = beginnerGuide[lesson.id] ?? [lesson.id === 'suma' ? 'Prueba otra suma' : lesson.title, lesson.prompt, lesson.explanation];
    const play = lesson.type === 'play';
    const hasBoard = Boolean(lesson.hand.length || lesson.table.length);
    const correct = lesson.choices.filter(choice => choice.correct);
    const route = correct.find(choice => choice.cardId === tutorialCardId) ?? correct[0];
    const guided = !answer && tutorialHint === 2;
    const scores = answer?.after?.scores ?? lesson.scores;
    const gained = scores[0] - lesson.scores[0];
    const score = scores.some(Boolean) ? `<p class="tutorial-scoreline">Tú <strong>${scores[0]}</strong>${gained > 0 ? ` <span class="tutorial-score-gain">+${gained}</span>` : ''} · Rival <strong>${scores[1]}</strong></p>` : '';
    const choices = !play && !answer ? `<div class="tutorial-capture-options">${lesson.choices.map(choice =>
      `<button type="button" class="button outline" data-action="tutorial-answer" data-answer="${esc(choice.id)}" ${guided && choice === route ? 'data-coach="true"' : ''}>${esc(choice.label)}</button>`
    ).join('')}</div>` : '';
    const tone = answer ? 'correct' : tutorialFeedback ? 'retry' : tutorialHint ? 'hint' : 'neutral';
    const feedback = answer ? explanation : tutorialFeedback ||
      (tutorialHint === 2 ? tutorialHintText(lesson, route) : tutorialHint ? (quizClues[lesson.id] ?? ruleClue(route.after?.move)) : '');
    const nextLabel = tutorialStep + 1 === lessons.length ? 'Terminar práctica' : 'Siguiente reto';
    const playLabel = tutorialCaptures.size ? 'Recoger cartas' : 'Jugar carta';
    showModal('tutorial', `${tutorialHeader(title, { step: tutorialStep + 1, total: lessons.length, solved: count })}
      <div class="tutorial-game" data-lesson="${esc(lesson.id)}" data-track="${tutorialTrack}" data-hint-level="${tutorialHint}">
        ${!answer || score ? `<div class="tutorial-prompt">${answer ? '' : `<p>${esc(prompt)}</p>`}${score}</div>` : ''}
        ${hasBoard ? tutorialBoard(lesson, answer, guided ? route : null) : ''}
        ${choices}
        ${feedback ? `<div class="tutorial-feedback" id="tutorial-feedback" data-tone="${tone}" role="status" tabindex="-1">${answer ? `<strong>${icon('check')} ¡Bien jugado!</strong> ` : ''}${esc(feedback)}</div>` : ''}
        <div class="lesson-navigation tutorial-actions">
          ${answer
            ? `<button type="button" class="button primary" data-action="tutorial-next">${nextLabel} ${icon('arrow')}</button>
              ${lesson.id === 'suma-dos' && tutorialTrack === 'starter' ? '<button type="button" class="button outline" data-action="tutorial-sums" data-after-sum>Probar otra suma</button>' : ''}`
            : `<button type="button" class="button outline" data-action="tutorial-hint">${['Pista', play ? 'Marcar cartas' : 'Ver pista', 'Ocultar pista'][tutorialHint]} ${icon('spark')}</button>${play && tutorialCardId
              ? `<button type="button" class="button primary" data-action="tutorial-play">${playLabel} ${icon('arrow')}</button>` : ''}`}
        </div>
        ${tutorialLinks({ back: tutorialStep > 0 })}
      </div>`);
  }
  if (focus === '#modal-title') modal.querySelector(focus).tabIndex = -1;
  modal.scrollTop = focus === '#modal-title' ? 0 : scroll;
  if (focus) modal.querySelector(focus)?.focus({ preventScroll: keepScroll || focus !== '#tutorial-feedback' });
}

function selectTutorialStep(step) {
  const course = tutorialCourses[tutorialTrack];
  if (step < 0 || step > course.length) return;
  tutorialStep = step;
  resetTutorialAttempt();
  showTutorial('#modal-title');
}

function selectTutorialCard(cardId, fromTable) {
  const lesson = tutorialCourses[tutorialTrack][tutorialStep];
  if (!lesson || lesson.type !== 'play' || tutorialSolved.has(lesson)) return;
  if (fromTable) {
    if (!tutorialCardId || !lesson.table.some(card => card.id === cardId)) return;
    if (tutorialCaptures.has(cardId)) tutorialCaptures.delete(cardId);
    else tutorialCaptures.add(cardId);
  } else {
    if (!lesson.hand.some(card => card.id === cardId)) return;
    if (tutorialCardId !== cardId) tutorialCaptures.clear();
    tutorialCardId = cardId;
  }
  tutorialFeedback = '';
  const action = fromTable ? 'tutorial-capture' : 'tutorial-card';
  showTutorial(`[data-action="${action}"][data-card="${CSS.escape(cardId)}"]`);
}

function checkTutorialAnswer(answerId) {
  const lesson = tutorialCourses[tutorialTrack][tutorialStep];
  if (!lesson || tutorialSolved.has(lesson)) return;
  if (lesson.type === 'play' && !tutorialCardId) return;
  const answer = lesson.type === 'play' ? lesson.choices.find(choice =>
    choice.cardId === tutorialCardId &&
    choice.captureIds.length === tutorialCaptures.size &&
    choice.captureIds.every(id => tutorialCaptures.has(id))
  ) : lesson.choices.find(choice => choice.id === answerId);
  if (!answer?.correct) {
    tutorialFeedback = answer?.feedback || 'Revisa las cartas marcadas. Puedes usar la pista e intentarlo otra vez.';
    showTutorial('#tutorial-feedback');
    return;
  }
  tutorialSolved.set(lesson, answer);
  const animated = animateTable() && (lesson.hand.length || lesson.table.length);
  showTutorial('#tutorial-feedback', animated);
  const event = answer.after?.event?.kind;
  const special = event === 'ronda-fall' || event === 'ronda-victory';
  const win = answer.after?.status === 'finished';
  const move = answer.after?.move;
  if (move) playMoveSound(move, win);
  else if (win) playSound('win');
  const board = modal.querySelector('.tutorial-board');
  let duration = 0;
  if (move?.captureIds.length) {
    duration = renderCaptureScene(board, move, impactCards, {
      own: true, name: 'Tú', animated: animateTable(), victory: win && ['victory', 'ronda-fall'].includes(event), rondaVictory: event === 'ronda-fall',
    });
  } else if (win) {
    duration = renderImpact(board, special ? 'ronda' : 'win', special ? '¡Ronda ganadora!' : '¡Cierre perfecto!', impactCards.get(move?.cardId));
  }
  if (duration && (board.offsetTop < modal.scrollTop || board.offsetTop + board.offsetHeight > modal.scrollTop + modal.clientHeight)) {
    modal.scrollTop = Math.max(0, board.offsetTop - 12);
  }
}

function advanceTutorial() {
  const lesson = tutorialCourses[tutorialTrack][tutorialStep];
  if (lesson && tutorialSolved.has(lesson)) selectTutorialStep(tutorialStep + 1);
}

function cartonExplanation(view) {
  const { captured, base, awarded } = view.roundSummary;
  const recipient = base.findIndex(points => points > 0);
  if (recipient < 0) return 'Ninguna pila llegó a 20 cartas.';
  const total = captured[recipient];
  let reason;
  if (captured[0] === captured[1]) {
    const dealerName = view.players[recipient].name;
    reason = dealerName === 'Tú' ? 'Dos por dar. Tú repartes el siguiente ciclo.'
      : `Dos por dar. ${esc(dealerName)} reparte el siguiente ciclo.`;
  } else if (total === 20) {
    reason = '20 cartas dan 6 puntos de cartón.';
  } else {
    const extra = total - 20;
    reason = `${total} cartas dan 6 + ${extra} = ${6 + extra} puntos.`;
    if (6 + extra !== base[recipient]) reason += ` Se redondea a ${base[recipient]}.`;
  }
  if (awarded[recipient] < base[recipient]) reason += ` Por el tope de 30 se suman ${awarded[recipient]}.`;
  return reason;
}

function showRoundSummary(view = getView(), inPractice = false) {
  if (view?.status !== 'round-end') return;
  const { awarded, leftover } = view.roundSummary;
  const players = view.players.map((player, seat) => `
    <div class="carton-player" data-seat="${seat}" data-active="false" data-finished="false">
      <h3 class="carton-name">${esc(player.name)}</h3>
      <div class="carton-stack" data-stacked="false"></div>
      <div class="carton-tally"><strong class="carton-count-value">0</strong> <small>cartas</small></div>
      <div class="carton-award" hidden>+${awarded[seat]} puntos · ${player.score}/40</div>
    </div>`).join('');
  showModal('round', `${modalHeader('Conteo del cartón', `Fin del ciclo ${view.round}`)}
    <section class="carton-count" data-mode="${inPractice ? 'practice' : 'game'}" data-complete="false" aria-label="Cartas recogidas por jugador">
      <div class="carton-stage">${players}</div>
      <p class="carton-status" role="status">Cartas recogidas</p>
      <div class="carton-receipt" hidden>
        <p>${cartonExplanation(view)}</p>
        ${leftover ? `<p>${leftover === 1 ? 'Se descarta 1 carta de la mesa.' : `Se descartan ${leftover} cartas de la mesa.`}</p>` : ''}
      </div>
      <div class="carton-actions">
        <button type="button" class="button outline" data-action="skip-carton">Omitir conteo</button>
        <button type="button" class="button primary carton-continue" hidden data-action="${inPractice ? 'carton-practice-finish' : 'next-round'}">${inPractice ? 'Ver mi práctica' : 'Barajar y seguir'} ${icon('arrow')}</button>
      </div>
    </section>`);
  const root = modal.querySelector('.carton-count');
  cartonCount = startCartonCount(root, view, animateTable(), () => playSound('place'));
  root.querySelector('.carton-actions button:not([hidden])').focus({ preventScroll: true });
}

function showResult() {
  const v = getView(); if (v.status !== 'finished') return;
  const feedback = shouldAskBotFeedback(v) ? `<section class="end-feedback" aria-label="Retroalimentación de la partida"><p class="eyebrow">CIERRE DE PARTIDA · EXPERTO</p><h3>¿Cómo estuvo el reto del Experto en esta partida?</h3><p class="modal-intro">Tu respuesta ajusta la dificultad de las próximas partidas en este navegador.</p><div class="feedback-options"><button class="button feedback-option" data-action="feedback-rating" data-rating="too-easy"><strong>Demasiado fácil</strong><small>Aumentar el reto</small></button><button class="button feedback-option" data-action="feedback-rating" data-rating="good"><strong>Buen reto</strong><small>Mantener el ajuste</small></button><button class="button feedback-option" data-action="feedback-rating" data-rating="too-hard"><strong>Demasiado difícil</strong><small>Hacerlo más accesible</small></button></div><button class="button text-button full-width" data-action="skip-feedback">Omitir valoración</button></section>` : '';
  const waiting = privateGame && privateRoom.rematch[viewer];
  const invited = privateGame && privateRoom.rematch[1 - viewer];
  const rematchLabel = waiting ? 'Esperando la respuesta…' : invited ? 'Aceptar revancha' : privateGame ? 'Pedir revancha' : 'Una revancha';
  const winner = esc(v.players[v.winner].name);
  const personalWin = (v.mode === 'solo' || privateGame) && v.winner === viewer;
  const headline = personalWin ? '¡Ganaste la chica!' : `Gana ${winner}`;
  const score = v.players.map((player, index) => `
    <div class="${index === v.winner ? 'winning-score' : ''}">
      <span>${esc(player.name)}</span><strong>${player.score}</strong>
    </div>`).join('<i class="score-divider" aria-hidden="true">·</i>');
  showModal('result', `${modalHeader(headline, 'Fin de la partida')}
    <p class="winner-subtitle">${esc(v.lastEvent?.text || '')}</p>
    <div class="final-score" role="group" aria-label="Marcador final">${score}</div>
    ${feedback}
    <button class="button primary full-width" data-action="rematch" ${waiting ? 'disabled' : ''}>${rematchLabel} ${icon('cards')}</button>
    <button class="button text-button full-width" data-action="home">Volver al inicio</button>`);
}

function handleAction(target) {
  const action = target.dataset.action;
  if (action === 'home') { stopPrivateTable(); cancelBot(); closeModal(false); screen = 'home'; selectedId = null; pendingPassMove = null; render(); }
  else if (action === 'quick-play') showSoloLevels();
  else if (action === 'start-solo' && Object.hasOwn(difficultyNames, target.dataset.difficulty)) {
    difficulty = target.dataset.difficulty;
    updateHomeMatchLabels();
    requestNewGame(newGameOptions());
  }
  else if (action === 'local-game') showSetupOptions('pass');
  else if (action === 'private-table') void openPrivateTable();
  else if (action === 'private-resume') void runPrivateSetup(() => privateTable.restore());
  else if (action === 'private-copy' || action === 'private-share') void copyPrivateInvitation(action === 'private-share');
  else if (action === 'start-local') requestNewGame(newGameOptions('pass'));
  else if (action === 'draw-cards' && modalKind === 'dealer-draw') {
    try {
      const draw = session.drawDealerCards();
      playSound('place');
      showDealerDraw(draw);
      if (session.warning) toast(session.warning);
    } catch (error) { toast(error.message); }
  }
  else if (action === 'deal-after-draw' && modalKind === 'dealer-draw') finishDealerDraw();
  else if (action === 'combo') {
    comboPoints = Number(target.dataset.points);
    for (const button of modal.querySelectorAll('[data-action="combo"]')) {
      const selected = Number(button.dataset.points) === comboPoints;
      button.classList.toggle('chosen', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
  else if (action === 'resume') {
    stopPrivateTable();
    if (session.dealerDraw) {
      showDealerDraw(session.dealerDraw);
      if (!musicIsActive()) startMusic();
      return;
    }
    screen = 'game';
    viewer = 0;
    locked = session.view(0).mode === 'pass';
    render(); focusGame();
    if (!musicIsActive()) startMusic();
    presentGameStatus();
  }
  else if (action === 'table-layout') changeTableLayout(target.dataset.layout);
  else if (action === 'scroll-table') {
    const board = target.closest('.table-center').querySelector('.table-cards-many');
    if (!board) return;
    const limit = board.scrollHeight - board.clientHeight;
    board.scrollTop = board.scrollTop >= limit - 1 ? 0 : board.scrollTop + Math.max(1, board.clientHeight - 16);
    updateTableScrollButton(board);
  }
  else if (action === 'reveal') {
    const v = getView();
    viewer = v.turn;
    const effect = pendingPassMove?.id === v.id && pendingPassMove.revision === v.revision ? pendingPassMove : null;
    pendingPassMove = null;
    locked = false;
    pendingCardArrival = Boolean(effect && !effect.move.captureIds.length);
    render();
    if (effect) presentGameStatus(effect.move, effect.actor);
    announce(`Turno de ${v.players[viewer].name}.`);
  }
  else if (action === 'select-card') {
    selectedId = target.dataset.card;
    selectedMoveIndex = 0;
    render();
    app.querySelector(`[data-card="${CSS.escape(selectedId)}"]`)?.focus({ preventScroll: true });
  }
  else if (action === 'next-capture') {
    selectedMoveIndex++;
    const moves = legalMoves(getView(), viewer).filter(move => move.cardId === selectedId);
    selectedMoveIndex %= moves.length;
    render();
    app.querySelector('[data-action="next-capture"]')?.focus({ preventScroll: true });
  }
  else if (action === 'play') {
    const v = getView(); const move = legalMoves(v, viewer).filter(m => m.cardId === selectedId)[selectedMoveIndex];
    if (!move || locked) return;
    if (privateGame) {
      void sendPrivateMove(target, 'play', { cardId: move.cardId, captureIds: move.captureIds });
      return;
    }
    try { session.dispatch({ type: 'PLAY', move: { ...move, playerId: viewer, expectedRevision: v.revision } }); afterMove(move, viewer); }
    catch (error) { toast(error.message); selectedId = null; render(); }
  }
  else if (action === 'skip-carton') cartonCount?.finish();
  else if (action === 'carton-practice-finish') showPractice('#modal-title', false, true);
  else if (action === 'next-round') {
    if (privateGame) { void sendPrivateMove(target, 'nextRound'); return; }
    closeModal(false);
    try { const next = session.dispatch({ type: 'NEXT_ROUND' }); locked = next.mode === 'pass'; selectedId = null; render(); presentGameStatus(); } catch (error) { toast(error.message); }
  }
  else if (action === 'rules') showRules();
  else if (action === 'setup-options') showSetupOptions();
  else if (action === 'game-summary') showGameSummary();
  else if (action === 'settings') showSettings();
  else if (action === 'felt-settings') showTableAppearance();
  else if (action === 'felt-theme') setTableAppearance({ theme: target.dataset.felt });
  else if (action === 'table-city') setTableAppearance({ city: target.dataset.city });
  else if (action === 'feedback-rating') rateBot(target.dataset.rating);
  else if (action === 'skip-feedback') { completeBotFeedback(getView()?.id); showResult(); }
  else if (action === 'reset-feedback') { prefs.feedbackChallenge = 0; savePreferences(prefs); showSettings(); }
  else if (action === 'tutorial') openPractice();
  else if (action === 'practice-restart') openPractice(true);
  else if (action === 'practice-lessons') openTutorial('starter');
  else if (action === 'practice-card') {
    if (practice.state.turn !== 0 || practice.state.status !== 'playing') return;
    if (practice.selected !== target.dataset.card) {
      practice.captures.clear();
      if (practice.selected) practice.hintLevel = 0;
    }
    practice.selected = target.dataset.card;
    practice.feedback = '';
    showPractice(`[data-action="practice-card"][data-card="${CSS.escape(practice.selected)}"]`);
  }
  else if (action === 'practice-capture') {
    const id = target.dataset.card;
    if (!practice.selected || practice.state.turn !== 0 || !practice.state.table.some(card => card.id === id)) return;
    if (practice.captures.has(id)) practice.captures.delete(id);
    else practice.captures.add(id);
    practice.feedback = '';
    showPractice(`[data-action="practice-capture"][data-card="${CSS.escape(id)}"]`);
  }
  else if (action === 'practice-hint') {
    if (practice.state.turn !== 0 || practice.state.status !== 'playing') return;
    practice.hintLevel = (practice.hintLevel + 1) % 3;
    practice.feedback = '';
    showPractice('[data-action="practice-hint"]');
  }
  else if (action === 'practice-play') {
    if (!practice.selected || practice.state.turn !== 0 || practice.state.status !== 'playing') return;
    const moves = practiceMoves();
    const move = selectedPracticeMove(moves);
    if (move) { playPracticeMove(move, 0); return; }
    const partial = moves.some(option => [...practice.captures].every(id => option.captureIds.includes(id)));
    practice.feedback = !practice.captures.size ? 'Esta carta puede recoger. Marca una o más cartas de la mesa.'
      : partial ? 'Vas bien. Todavía faltan cartas para completar la jugada.'
      : 'Esas cartas no forman una captura con la tuya. Prueba otra combinación.';
    showPractice('.practice-coach');
  }
  else if (action === 'tutorial-restart') openTutorial(tutorialTrack, true);
  else if (action === 'tutorial-sums') {
    const completed = target.hasAttribute('data-after-sum') ? tutorialSolved.get(tutorialCourses[tutorialTrack][tutorialStep]) : null;
    openTutorial('sums', true, completed);
  }
  else if (action === 'tutorial-extra') openTutorial('extra');
  else if (action === 'tutorial-starter') openTutorial('starter');
  else if (action === 'tutorial-hint') {
    tutorialHint = (tutorialHint + 1) % 3;
    tutorialFeedback = '';
    showTutorial('[data-action="tutorial-hint"]');
  }
  else if (action === 'tutorial-easy') requestNewGame(newGameOptions('solo', 'easy',
    modalKind === 'practice' ? practice.state.rules.comboPoints : tutorialComboPoints));
  else if (action === 'tutorial-prev') selectTutorialStep(tutorialStep - 1);
  else if (action === 'tutorial-next') advanceTutorial();
  else if (action === 'tutorial-card') selectTutorialCard(target.dataset.card, false);
  else if (action === 'tutorial-capture') selectTutorialCard(target.dataset.card, true);
  else if (action === 'tutorial-play' || action === 'tutorial-answer') checkTutorialAnswer(target.dataset.answer);
  else if (action === 'close-modal') closeModal();
  else if (action === 'sound') { prefs.sound = !prefs.sound; savePreferences(prefs); playSound('place'); render(); }
  else if (action === 'new') showModal('new', `${modalHeader('¿Volvemos a repartir?')}<p class="modal-intro">Volverás a elegir el modo de juego. Tu partida actual seguirá guardada hasta que inicies otra.</p><button class="button primary full-width" data-action="home">Ir al inicio ${icon('arrow')}</button><button class="button text-button full-width" data-action="close-modal">Seguir esta partida</button>`);
  else if (action === 'round-summary') showRoundSummary();
  else if (action === 'result') showResult();
  else if (action === 'rematch') {
    if (privateGame) { void sendPrivateMove(target, 'rematch'); return; }
    const v = getView();
    beginDealerDraw({ mode: v.mode, names: v.players.map(p => p.name), comboPoints: v.rules.comboPoints, difficulty: v.difficulty || 'medium' });
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button && !button.disabled) handleAction(button);
  // Another game interaction can recover playback after the browser pauses audio.
  if (event.isTrusted && screen === 'game' && !musicIsActive() &&
      !event.target.closest('label:has(#music-enabled), #music-track')) startMusic();
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'private-setup') return;
  event.preventDefault();
  const form = event.target;
  const name = form.elements.name.value.trim();
  const code = normalizePrivateCode(form.elements.code.value);
  const message = form.querySelector('.private-message');
  if (!name) {
    message.textContent = 'Escribe tu nombre.';
    form.elements.name.focus();
    return;
  }
  const join = event.submitter?.id === 'private-join' || (!event.submitter && Boolean(code));
  if (join && !/^[2-9A-HJ-NP-Z]{10}$/.test(code)) {
    message.textContent = 'Ingresa el código de 10 caracteres de la invitación.';
    form.elements.code.focus();
    return;
  }
  void runPrivateSetup(() => join ? privateTable.join(code, { name }) : privateTable.create({ name, comboPoints }));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && event.target.matches('#private-code')) {
    event.preventDefault();
    event.target.form.requestSubmit(modal.querySelector('#private-join'));
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'player-name' || event.target.id === 'opponent-name') {
    const key = event.target.id === 'player-name' ? 'player' : event.target.dataset.opponentMode;
    draftNames[key] = event.target.value;
    updateHomeMatchLabels();
  } else if (event.target.id === 'music-volume') {
    const volume = event.target.valueAsNumber;
    prefs.musicVolume = volume / 100;
    tableMusic.setVolume(prefs.musicVolume);
    modal.querySelector('#music-level').value = `${volume}%`;
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'music-enabled') {
    toggleMusic(event.target.checked);
    return;
  }
  if (event.target.id === 'music-track' || event.target.id === 'music-volume') {
    if (event.target.id === 'music-track') {
      if (!MUSIC_TRACKS.some(track => track.id === event.target.value)) return;
      prefs.musicTrack = event.target.value;
      if (prefs.music) startMusic(true);
    }
    if (!savePreferences(prefs)) toast('No se pudo guardar la configuración de música.');
    return;
  }
  if (event.target.id === 'bot-difficulty') {
    if (Object.hasOwn(difficultyNames, event.target.value)) difficulty = event.target.value;
    document.querySelector('#difficulty-note').textContent = difficultyNotes[difficulty];
    updateHomeMatchLabels();
    return;
  }
  const key = event.target.dataset.preference;
  if (!key || !Object.hasOwn(prefs, key)) return;
  prefs[key] = event.target.checked;
  if (!savePreferences(prefs)) toast('No se pudieron guardar las preferencias.');
  document.documentElement.classList.toggle('reduce-motion', prefs.reducedMotion);
  if (key === 'sound') playSound('place');
  render();
});
modal.addEventListener('cancel', event => { event.preventDefault(); closeModal(); });
landscapeGame.addEventListener('change', updateGameOrientation);
systemReducedMotion.addEventListener('change', event => {
  if (event.matches) cartonCount?.finish();
});
window.addEventListener('resize', updateGameOrientation);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) {
    rotationOwnsFullscreen = false;
    rotationOwnsLock = false;
  }
  updateGameOrientation();
});
function resumeMusic() {
  if (musicActivated && prefs.music && (!audioContext || audioContext.state === 'running')) startMusic();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelBot(); cancelPracticeReply(); pauseMusic(); }
  else { scheduleBot(); schedulePracticeReply(); resumeMusic(); }
});
window.addEventListener('pagehide', () => { cancelBot(); cancelPracticeReply(); pauseMusic(); });
window.addEventListener('pageshow', event => {
  if (event.persisted) { schedulePracticeReply(); resumeMusic(); }
});
render();
resumePrivateTableFromLocation();
if (session.warning) toast(session.warning);
