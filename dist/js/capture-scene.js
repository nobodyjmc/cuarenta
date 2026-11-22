import { cardSvg } from './cards.js';

const durations = { fall: 1050, clean: 1180, combo: 1550 };
const captions = { fall: '¡Caída!', clean: '¡Limpia!', combo: '¡Caída y limpia!' };

/** Replay the accepted move using only its played card and its captured table cards. */
export function renderCaptureScene(board, move, deck, { own, name, animated, victory = false, rondaVictory = false }) {
  if (!board || document.hidden || (!move?.fall && !move?.clean)) return 0;
  const kind = move.fall && move.clean ? 'combo' : move.fall ? 'fall' : 'clean';
  const played = deck.get(move.cardId);
  const captured = move.captureIds.map(id => deck.get(id));
  if (!played || !captured.length || captured.some(card => !card)) return 0;

  const scene = document.createElement('div');
  scene.className = 'capture-scene';
  scene.dataset.kind = kind;
  scene.dataset.side = own ? 'own' : 'rival';
  scene.dataset.static = String(!animated);
  // The table and lesson already announce the move. The replay is decorative.
  scene.setAttribute('aria-hidden', 'true');
  if (animated) {
    const pair = move.fall ? `<div class="capture-pair">
      <span class="capture-target" data-card="${captured[0].id}">${cardSvg(captured[0])}</span>
      <span class="capture-strike" data-card="${played.id}">${cardSvg(played)}</span>
    </div>` : '';
    let sweep = '';
    if (move.clean) {
      const cards = [...captured, played];
      const slips = cards.map((card, i) => {
        const position = i / (cards.length - 1);
        return `<span class="capture-slip" data-card="${card.id}" style="--i:${i};--spread:${(position * 2 - 1).toFixed(3)};--delay:${Math.round(position * 100)}ms">${cardSvg(card)}</span>`;
      }).join('');
      sweep = `<div class="capture-sweep">${slips}</div>`;
    }
    scene.innerHTML = `<div class="capture-vignette"></div><div class="capture-art">${pair}${sweep}</div>`;
  }
  const caption = document.createElement('div');
  caption.className = 'capture-caption';
  const title = document.createElement('strong');
  title.textContent = rondaVictory ? '¡Caída a la ronda!' : captions[kind];
  const details = document.createElement('span');
  const points = move.points ? `+${move.points} puntos` : '0 puntos · Regla de 38';
  details.textContent = victory ? `${name} · ${points} · Victoria` : `${name} · ${points}`;
  caption.append(title, details);
  scene.append(caption);
  board.querySelector('.capture-scene')?.remove();
  board.append(scene);
  const duration = animated ? durations[kind] : 700;
  setTimeout(() => scene.remove(), duration);
  return duration;
}
