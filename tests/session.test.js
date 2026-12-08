import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalSession, loadPreferences, savePreferences } from '../dist/js/session.js';
import { chooseBotMove } from '../dist/js/bot.js';
import { createDeck } from '../dist/js/engine.js';

const SAVE = 'cuarenta.local.game.v1';
const originalCityCloths = {
  quito: 'borgona', guayaquil: 'quito', cuenca: 'azul',
  loja: 'cobre', manta: 'oceano', ambato: 'violeta',
};
const memoryStorage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
function start(storage) {
  const session = new LocalSession(storage);
  session.dispatch({ type: 'NEW_GAME', options: { dealer: 1, mode: 'pass', names: ['Joel', 'Invitado'], random: () => .99 } });
  return session;
}

// Supply indices in the same shrinking pack that is sampled without replacement.
function drawPair(session, first, second, used = []) {
  const remaining = createDeck().map(card => card.id).filter(id => !used.includes(id));
  const draws = [first, second].map(id => {
    const index = remaining.indexOf(id);
    assert.notEqual(index, -1);
    const sample = (index + .5) / remaining.length;
    remaining.splice(index, 1);
    return sample;
  });
  return session.drawDealerCards(() => draws.shift());
}

test('dealer draw restores all match settings, retains ties, and deals all forty fresh cards', () => {
  const modes = [['pass', 'medium'], ...['easy', 'medium', 'hard', 'expert'].map(level => ['solo', level])];
  for (const [mode, difficulty] of modes) {
    const storage = memoryStorage();
    let session = new LocalSession(storage);
    const options = { mode, names: ['Joel', 'Julio'], comboPoints: 4, difficulty };
    const initial = session.beginDealerDraw(options);
    assert.deepEqual(initial, { options, cards: [], dealer: null });
    assert.deepEqual(new LocalSession(storage).dealerDraw, initial);
    assert.equal(session.view(), null);
    assert.throws(() => session.finishDealerDraw(), /carta mayor/);
    const tiedIds = ['spades-K', 'hearts-K'];
    const tie = drawPair(session, ...tiedIds);
    assert.deepEqual(tie.cards.map(c => c.id), tiedIds);
    assert.equal(tie.dealer, null);
    session = new LocalSession(storage);
    assert.deepEqual(session.dealerDraw, tie);
    assert.throws(() => session.finishDealerDraw(), /carta mayor/);
    const winner = drawPair(session, 'hearts-A', 'spades-2', tiedIds);
    assert.equal(winner.dealer, 1);
    winner.options.names[1] = 'Otro';
    winner.cards[0].rank = 'K';
    session = new LocalSession(storage);
    assert.deepEqual(session.dealerDraw.options, options);
    assert.equal(session.dealerDraw.cards[0].rank, 'A');
    assert.throws(() => session.drawDealerCards(), /ya tiene un repartidor/);
    assert.throws(() => session.finishDealerDraw(() => NaN), /azar/);
    assert.equal(session.dealerDraw.dealer, 1);
    const game = session.finishDealerDraw(() => .99);
    assert.equal(game.dealer, 1);
    assert.equal(game.turn, 0);
    assert.equal(game.mode, mode);
    assert.equal(game.difficulty, difficulty);
    assert.equal(game.rules.comboPoints, 4);
    assert.deepEqual(game.players.map(p => p.name), options.names);
    assert.equal(session.dealerDraw, null);
    assert.throws(() => session.finishDealerDraw(), /iniciar el sorteo/);
    const { format, state } = JSON.parse(storage.getItem(SAVE));
    assert.equal(format, 1);
    assert.equal(state.players[0].hand.length, 5);
    assert.equal(state.players[1].hand.length, 5);
    assert.equal(state.deck.length, 30);
    assert.deepEqual(new Set([...state.deck,...state.players.flatMap(p => p.hand)].map(c => c.id)), new Set(createDeck().map(c => c.id)));
    assert.deepEqual(new LocalSession(storage).view(), game);
  }
});

test('twenty consecutive dealer ties exhaust the drawing pack and a new pair can still win', () => {
  const storage = memoryStorage();
  const session = new LocalSession(storage);
  session.beginDealerDraw();
  const used = [];
  for (const rank of ['A', '2', '3', '4', '5', '6', '7', 'J', 'Q', 'K']) {
    for (const suits of [['hearts', 'diamonds'], ['clubs', 'spades']]) {
      const ids = suits.map(suit => suit + '-' + rank);
      assert.equal(drawPair(session, ...ids, used).dealer, null);
      used.push(...ids);
    }
  }
  const restored = new LocalSession(storage);
  const win = drawPair(restored, 'hearts-J', 'spades-7');
  assert.equal(win.dealer, 0);
  const game = restored.finishDealerDraw(() => .99);
  assert.equal(game.dealer, 0);
  assert.equal(game.turn, 1);
});

test('invalid draws and stale retries do not overwrite the last valid dealer or game', () => {
  const storage = memoryStorage();
  const session = start(storage);
  const original = session.view();
  assert.throws(() => session.beginDealerDraw({ mode: 'other' }), /Modalidad/);
  assert.deepEqual(session.view(), original);
  session.beginDealerDraw();
  const otherTab = new LocalSession(storage);
  drawPair(session, 'hearts-Q', 'hearts-J');
  const unchanged = storage.getItem(SAVE);
  assert.throws(() => otherTab.drawDealerCards(), /otra pestaña/);
  assert.equal(storage.getItem(SAVE), unchanged);
  const staleResult = new LocalSession(storage);
  session.finishDealerDraw(() => .99);
  assert.throws(() => staleResult.finishDealerDraw(), /otra pestaña/);
  assert.deepEqual(new LocalSession(storage).view(), session.view());
  for (const drawn of [['hearts-Q'], ['spades-1','hearts-A'], ['hearts-Q','hearts-Q'],
    ['hearts-Q','hearts-J','spades-2','hearts-2']]) {
    const saved = JSON.parse(unchanged);
    saved.draw.drawn = drawn;
    storage.setItem(SAVE, JSON.stringify(saved));
    const bad = new LocalSession(storage);
    assert.equal(bad.dealerDraw, null);
    assert.match(bad.warning, /no se pudo recuperar/);
  }
  const unavailable = { getItem() { return null; }, setItem() { throw Error('quota'); } };
  const memory = new LocalSession(unavailable);
  memory.beginDealerDraw();
  drawPair(memory, 'hearts-K', 'hearts-A');
  assert.equal(memory.finishDealerDraw(() => .99).dealer, 0);
  assert.match(memory.warning, /no se pudo guardar/);
});

test('a saved session restores every accepted move, a complete cycle and the next deal', () => {
  const storage = memoryStorage();
  let session = start(storage);
  let actions = 0;
  while (session.view().status === 'playing') {
    const id = session.view().turn;
    session.dispatch({ type: 'PLAY', move: chooseBotMove(session.view(id)) });
    const expected = session.view(id);
    session = new LocalSession(storage);
    assert.deepEqual(session.view(id), expected);
    assert.equal(session.warning, '');
    assert(++actions <= 40);
  }
  assert.equal(actions, 40);
  assert.equal(session.view().status, 'round-end');
  session.dispatch({ type: 'NEXT_ROUND' });
  const restored = new LocalSession(storage);
  assert.deepEqual(restored.view(), session.view());
  assert.equal(restored.view().round, 2);
});

test('stale duplicate commands do not change the game or its persisted revision', () => {
  const storage = memoryStorage();
  const session = start(storage);
  const command = { type: 'PLAY', move: chooseBotMove(session.view(0)) };
  session.dispatch(command);
  const saved = storage.getItem(SAVE);
  assert.throws(() => session.dispatch(command), /estado cambió/);
  assert.equal(session.revision, 1);
  assert.equal(storage.getItem(SAVE), saved);
});

test('damaged, unsupported and internally inconsistent saves are rejected safely', () => {
  const storage = memoryStorage();
  start(storage);
  const original = storage.getItem(SAVE);
  const alterations = [
    () => '{broken',
    e => { e.format = 99; },
    e => { e.state.players[0].hand[0] = e.state.players[1].hand[0]; },
    e => { e.state.deal = 2; },
    e => { e.state.players[0].name = 'x'.repeat(21); },
    e => { e.state.history[0].text = {}; },
    e => { e.state.lastEvent = { kind: 'deal', text: {} }; },
    e => { e.state.rules.comboPoints = 10; },
  ];
  for (const alter of alterations) {
    const envelope = JSON.parse(original);
    const value = alter(envelope);
    storage.setItem(SAVE, value ?? JSON.stringify(envelope));
    const recovered = new LocalSession(storage);
    assert.equal(recovered.hasGame, false);
    assert.match(recovered.warning, /no se pudo recuperar/);
  }
});

test('storage failure does not interrupt a match and private projections stay detached', () => {
  const blocked = { getItem() { throw Error('denied'); }, setItem() { throw Error('quota'); } };
  const session = start(blocked);
  assert.equal(session.hasGame, true);
  assert.match(session.warning, /no se pudo guardar/);
  const view = session.view(0);
  assert.equal(view.players[1].hand, null);
  assert.equal(view.deck, undefined);
  view.players[0].score = 40;
  assert.equal(session.view(0).players[0].score, 0);
  session.dispatch({ type: 'PLAY', move: chooseBotMove(session.view(0)) });
  assert.equal(session.revision, 1);
});

test('preferences accept booleans only, clamp local bot feedback, and tolerate unavailable storage', () => {
  const storage = memoryStorage();
  assert.equal(savePreferences({ sound: true, reducedMotion: true, quickBot: 'true', feedbackMode: 'false', feedbackChallenge: '3', tableLayout: 'diagonal' }, storage), true);
  assert.deepEqual(loadPreferences(storage), {
    sound: true, reducedMotion: true, quickBot: false, feedbackMode: false,
    feedbackChallenge: 0, tableLayout: 'horizontal', feltTheme: 'borgona', tableCity: 'quito', cityFelts: originalCityCloths,
    music: true, musicVolume: .32, musicTrack: 'reminiscencias',
  });
  assert.equal(savePreferences({ feedbackMode: true, feedbackChallenge: 9, tableLayout: 'vertical' }, storage), true);
  assert.deepEqual(loadPreferences(storage), {
    sound: true, reducedMotion: false, quickBot: false, feedbackMode: true,
    feedbackChallenge: 3, tableLayout: 'vertical', feltTheme: 'borgona', tableCity: 'quito', cityFelts: originalCityCloths,
    music: true, musicVolume: .32, musicTrack: 'reminiscencias',
  });
  assert.equal(savePreferences({}, { setItem() { throw Error('blocked'); } }), false);
  assert.deepEqual(loadPreferences({ getItem() { throw Error('blocked'); } }), {
    sound: true, reducedMotion: false, quickBot: false, feedbackMode: true,
    feedbackChallenge: 0, tableLayout: 'vertical', feltTheme: 'borgona', tableCity: 'quito', cityFelts: originalCityCloths,
    music: true, musicVolume: .32, musicTrack: 'reminiscencias',
  });
});

test('music preferences restore an enabled track independently of sound effects and validate volume', () => {
  const storage = memoryStorage();
  assert.equal(loadPreferences(storage).music, true);
  assert.equal(loadPreferences(storage).musicTrack, 'reminiscencias');
  assert.equal(savePreferences({ music: false, musicTrack: 'juramento' }, storage), true);
  assert.equal(loadPreferences(storage).music, false);
  assert.equal(loadPreferences(storage).musicTrack, 'juramento');
  assert.equal(savePreferences({ sound: false, music: true, musicVolume: 0, musicTrack: 'reminiscencias' }, storage), true);
  const quietMusic = loadPreferences(storage);
  assert.equal(quietMusic.sound, false);
  assert.equal(quietMusic.music, true);
  assert.equal(quietMusic.musicVolume, 0);
  assert.equal(quietMusic.musicTrack, 'reminiscencias');
  assert.equal(savePreferences({ ...quietMusic, musicTrack: 'patio' }, storage), true);
  assert.equal(loadPreferences(storage).musicTrack, 'reminiscencias');
  assert.equal(savePreferences({ ...quietMusic, musicTrack: 'faroles' }, storage), true);
  assert.equal(loadPreferences(storage).musicTrack, 'reminiscencias');

  assert.equal(savePreferences({ ...quietMusic, musicVolume: 1.5 }, storage), true);
  assert.equal(loadPreferences(storage).musicVolume, 1);
  assert.equal(savePreferences({ ...quietMusic, musicVolume: -.2 }, storage), true);
  assert.equal(loadPreferences(storage).musicVolume, 0);

  assert.equal(savePreferences({ music: 'true', musicVolume: '.8', musicTrack: 'unknown' }, storage), true);
  const invalid = loadPreferences(storage);
  assert.equal(invalid.music, false);
  assert.equal(invalid.musicVolume, .32);
  assert.equal(invalid.musicTrack, 'reminiscencias');
});

test('city and palette choices are restored independently, and a legacy custom color becomes a preset', () => {
  const storage = memoryStorage();
  assert.equal(savePreferences({ feltTheme: 'custom', feltColor: '#B06AEF', tableCity: 'cuenca' }, storage), true);
  const custom = loadPreferences(storage);
  assert.equal(custom.feltTheme, 'violeta');
  assert.equal(custom.tableCity, 'cuenca');
  assert.equal(Object.hasOwn(custom, 'feltColor'), false);

  assert.equal(savePreferences({ ...custom, feltTheme: 'cobre' }, storage), true);
  const preset = loadPreferences(storage);
  assert.equal(preset.feltTheme, 'cobre');
  assert.equal(preset.tableCity, 'cuenca');

  assert.equal(savePreferences({ feltTheme: 'custom', feltColor: 'var(--custom)', tableCity: 'unknown' }, storage), true);
  const invalid = loadPreferences(storage);
  assert.equal(invalid.feltTheme, 'borgona');
  assert.equal(invalid.tableCity, 'quito');
});

test('the city collection restores earlier production preferences and remembers each cloth separately', () => {
  const storage = memoryStorage();
  const fresh = loadPreferences(storage);
  assert.equal(fresh.tableLayout, 'vertical');
  assert.deepEqual(fresh.cityFelts, originalCityCloths);

  storage.setItem('cuarenta.local.preferences.v1', JSON.stringify({
    tableCity: 'guayaquil', feltTheme: 'oliva', feedbackChallenge: 2, music: false,
  }));
  const previous = loadPreferences(storage);
  assert.equal(previous.tableLayout, 'horizontal');
  assert.equal(previous.music, false);
  assert.equal(previous.feedbackChallenge, 2);
  assert.deepEqual(previous.cityFelts, { ...originalCityCloths, guayaquil: 'oliva' });

  savePreferences({ ...previous, tableCity: 'cuenca', feltTheme: 'carbon' }, storage);
  const changed = loadPreferences(storage);
  assert.equal(changed.tableCity, 'cuenca');
  assert.equal(changed.feltTheme, 'carbon');
  assert.deepEqual(changed.cityFelts, { ...originalCityCloths, guayaquil: 'oliva', cuenca: 'carbon' });

  const invalidCityCloths = { ...changed.cityFelts, loja: 'sepia', unknownCity: 'cobre' };
  savePreferences({ ...changed, cityFelts: invalidCityCloths }, storage);
  assert.deepEqual(loadPreferences(storage).cityFelts, changed.cityFelts);
});

function roundRandom() {
  const first = ['hearts-5', 'clubs-5', 'diamonds-5', 'hearts-7', 'hearts-Q', 'spades-5', 'hearts-2', 'hearts-3', 'hearts-4', 'hearts-6'];
  const deck = createDeck().map(c => c.id);
  const desired = [...first, ...deck.filter(id => !first.includes(id))];
  const draws = [];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = deck.indexOf(desired[i]);
    draws.push((j + 0.1) / (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return () => draws.length ? draws.shift() : .99;
}

test('ronda and immediate-victory provenance survive closing and restoring a session', () => {
  const storage = memoryStorage();
  let session = new LocalSession(storage);
  session.dispatch({ type: 'NEW_GAME', options: { dealer: 1, mode: 'pass', names: ['Ana', 'Beto'], random: roundRandom(), difficulty: 'hard' } });
  assert.equal(session.view(0).players[0].score, 2);
  assert.equal(session.view(0).rondas[0].cardIds.length, 3);
  session.dispatch({ type: 'PLAY', move: { playerId: 0, cardId: 'hearts-5', captureIds: [], expectedRevision: 0 } });
  session = new LocalSession(storage);
  assert.equal(session.view(1).difficulty, 'hard');
  assert.equal(session.view(0).lastPlay.fromRonda, true);
  assert.equal(session.view(1).lastPlay.fromRonda, undefined);
  assert.equal(session.view(1).rondas[0], null);
  session.dispatch({ type: 'PLAY', move: { playerId: 1, cardId: 'spades-5', captureIds: ['hearts-5'], expectedRevision: 1 } });
  const restored = new LocalSession(storage);
  assert.equal(restored.view().status, 'finished');
  assert.equal(restored.view().winner, 1);
  assert.equal(restored.view().lastEvent.kind, 'ronda-fall');
  assert(restored.view().players[1].score < 40);
});

test('old saves keep the v1 rule profile and receive the default medium difficulty', () => {
  const storage = memoryStorage();
  const session = start(storage);
  const saved = JSON.parse(storage.getItem(SAVE));
  saved.state.rules.id = 'cuarenta-local-v1-combo-2';
  delete saved.state.rondas;
  delete saved.state.difficulty;
  storage.setItem(SAVE, JSON.stringify(saved));
  const restored = new LocalSession(storage);
  assert(restored.hasGame);
  assert.equal(restored.view().rules.id, 'cuarenta-local-v1-combo-2');
  assert.equal(restored.view().difficulty, 'medium');
  restored.dispatch({ type: 'PLAY', move: chooseBotMove(restored.view(restored.view().turn)) });
  assert.equal(restored.revision, session.revision + 1);
  assert.equal(restored.view().rules.id, 'cuarenta-local-v1-combo-2');
});

test('difficulty is persisted and unrecognized saved levels are rejected', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const storage = memoryStorage();
    const session = new LocalSession(storage);
    session.dispatch({ type: 'NEW_GAME', options: { difficulty } });
    assert.equal(new LocalSession(storage).view().difficulty, difficulty);
    const saved = JSON.parse(storage.getItem(SAVE));
    saved.state.difficulty = 'superpower';
    storage.setItem(SAVE, JSON.stringify(saved));
    assert.equal(new LocalSession(storage).hasGame, false);
  }
});
