import { createDeck, localGameOptions, randomInt, RANKS } from './engine.js';

// Only the exposed cards are saved. The playing deck is dealt separately.
const deck = createDeck();
const cardsById = new Map(deck.map(card => [card.id, card]));

export function newDealerDraw(options) {
  return { options: localGameOptions(options), drawn: [] };
}

export function restoreDealerDraw(saved) {
  const invalid = () => { throw new Error('Sorteo guardado incoherente.'); };
  if (!saved?.options || !Array.isArray(saved.drawn)) invalid();
  if (!['mode', 'names', 'difficulty', 'comboPoints'].every(key => Object.hasOwn(saved.options, key))) invalid();
  const ids = saved.drawn;
  if (ids.length > deck.length || ids.length % 2 !== 0 || new Set(ids).size !== ids.length) invalid();
  if (ids.some(id => !cardsById.has(id))) invalid();
  // Every pair before the one on display must have been a tie.
  for (let i = 0; i < ids.length - 2; i += 2) {
    if (cardsById.get(ids[i]).rank !== cardsById.get(ids[i + 1]).rank) invalid();
  }
  return { options: localGameOptions(saved.options), drawn: ids.slice() };
}

function dealerOf(draw) {
  if (!draw.drawn.length) return null;
  const [left, right] = draw.drawn.slice(-2).map(id => RANKS.indexOf(cardsById.get(id).rank));
  if (left === right) return null;
  return left > right ? 0 : 1;
}

export function dealerDrawView(draw) {
  if (!draw) return null;
  return {
    options: structuredClone(draw.options),
    cards: draw.drawn.slice(-2).map(id => ({ ...cardsById.get(id) })),
    dealer: dealerOf(draw),
  };
}

export function takeDealerPair(draw, random) {
  if (dealerOf(draw) !== null) throw new Error('El sorteo ya tiene un repartidor.');
  // Twenty successive ties can exhaust the pack. Return all cards before retrying.
  const previous = draw.drawn.length === deck.length ? [] : draw.drawn;
  const available = deck.filter(card => !previous.includes(card.id));
  const [first] = available.splice(randomInt(available.length, random), 1);
  const second = available[randomInt(available.length, random)];
  return { options: draw.options, drawn: [...previous, first.id, second.id] };
}
