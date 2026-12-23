import {
  BOARD_TILES,
  RAILROAD_TILES,
  UTILITY_TILES,
  isOwnableTile,
} from '../data/board';
import { ALL_CARDS_MAP, CHANCE_CARDS, COMMUNITY_CARDS } from '../data/cards';
import {
  BANK_TOTAL_HOTELS,
  BANK_TOTAL_HOUSES,
  GO_SALARY,
  JAIL_BAIL,
  JAIL_POSITION,
  STARTING_MONEY,
  type Card,
  type CardDeckType,
  type GameAction,
  type GameLogEntry,
  type GameOptions,
  type GameState,
  type Player,
  type PropertyState,
} from '../types/game';
import { createSeededRng, formatMoney, shuffle } from '../utils/format';
import {
  calculateRent,
  calculateRepairsCost,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getActivePlayers,
  getCurrentPlayer,
  getNearestTileFrom,
  getPlayerById,
  getPlayerProperties,
  getUnmortgageCost,
  validateTradeOffer,
} from './rules';

export function createInitialProperties(): Record<number, PropertyState> {
  const props: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (isOwnableTile(tile)) {
      props[tile.index] = { ownerId: null, houses: 0, mortgaged: false };
    }
  }
  return props;
}

export function createInitialGameState(): GameState {
  return {
    phase: 'SETUP',
    turnNumber: 1,
    players: [],
    currentPlayerIndex: 0,
    properties: createInitialProperties(),
    bankHouses: BANK_TOTAL_HOUSES,
    bankHotels: BANK_TOTAL_HOTELS,
    freeParkingPool: 0,
    dice: [1, 1],
    diceRolled: false,
    lastMoveDoubles: false,
    pendingSteps: 0,
    chanceDeck: [],
    communityDeck: [],
    chanceDiscard: [],
    communityDiscard: [],
    pendingTileIndex: null,
    pendingCard: null,
    auction: null,
    debt: null,
    pendingTrade: null,
    logs: [],
    nextLogId: 1,
    winnerId: null,
    options: { freeParkingJackpot: false, quickStart: false },
    lastToast: null,
  };
}

function addLog(
  state: GameState,
  text: string,
  kind: GameLogEntry['kind'] = 'info',
  playerColor?: string
): GameState {
  const id = state.nextLogId;
  const entry: GameLogEntry = { id, turn: state.turnNumber, text, kind, playerColor };
  return {
    ...state,
    nextLogId: id + 1,
    logs: [entry, ...state.logs].slice(0, 120),
    lastToast: { id, text, kind },
  };
}

function updatePlayer(
  state: GameState,
  playerId: string,
  updater: (p: Player) => Player
): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? updater(p) : p)),
  };
}

function sendToJail(state: GameState, playerId: string, reason: string): GameState {
  const player = getPlayerById(state, playerId);
  if (!player) return state;
  let next = updatePlayer(state, playerId, (p) => ({
    ...p,
    position: JAIL_POSITION,
    inJail: true,
    jailTurns: 0,
    doublesStreak: 0,
  }));
  next = {
    ...next,
    lastMoveDoubles: false,
    pendingSteps: 0,
    pendingTileIndex: null,
    phase: 'END_TURN',
  };
  return addLog(next, `${player.name} vào Tù (${reason}).`, 'jail', player.token.color);
}

function chargePlayer(
  state: GameState,
  debtorId: string,
  amount: number,
  creditorId: string | null,
  reason: string,
  returnPhase: 'END_TURN' | 'ROLL' = 'END_TURN'
): GameState {
  if (amount <= 0) return { ...state, phase: returnPhase };
  const debtor = getPlayerById(state, debtorId);
  if (!debtor) return state;

  if (debtor.money >= amount) {
    let next = updatePlayer(state, debtorId, (p) => ({ ...p, money: p.money - amount }));
    if (creditorId) {
      next = updatePlayer(next, creditorId, (p) => ({ ...p, money: p.money + amount }));
    } else if (next.options.freeParkingJackpot && reason.toLowerCase().includes('thuế')) {
      next = { ...next, freeParkingPool: next.freeParkingPool + amount };
    }
    return { ...next, phase: returnPhase };
  }

  // Player cannot afford: enter DEBT phase
  let next: GameState = {
    ...state,
    debt: { debtorId, creditorId, amount, reason, returnPhase },
    phase: 'DEBT',
  };
  return addLog(
    next,
    `${debtor.name} thiếu tiền trả ${formatMoney(amount)} (${reason}). Cần bán nhà, thế chấp hoặc phá sản.`,
    'rent',
    debtor.token.color
  );
}

function drawCard(state: GameState, deckType: CardDeckType): { state: GameState; card: Card } {
  let deck = deckType === 'chance' ? [...state.chanceDeck] : [...state.communityDeck];
  let discard = deckType === 'chance' ? [...state.chanceDiscard] : [...state.communityDiscard];

  if (deck.length === 0) {
    deck = shuffle(
      discard.length > 0
        ? discard
        : (deckType === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS).map((c) => c.id)
    );
    discard = [];
  }

  const cardId = deck.shift()!;
  const card = ALL_CARDS_MAP[cardId];
  // Keep Get Out of Jail Free out of discard until used
  if (card.effect.kind !== 'jailFree') {
    discard.push(cardId);
  }

  const nextState: GameState =
    deckType === 'chance'
      ? { ...state, chanceDeck: deck, chanceDiscard: discard }
      : { ...state, communityDeck: deck, communityDiscard: discard };

  return { state: nextState, card };
}

function resolveLanding(
  state: GameState,
  doubleRailroad = false
): GameState {
  const player = getCurrentPlayer(state);
  const tile = BOARD_TILES[player.position];
  const returnPhase: 'END_TURN' | 'ROLL' =
    state.lastMoveDoubles && !player.inJail ? 'ROLL' : 'END_TURN';

  if (tile.type === 'go') {
    return addLog({ ...state, phase: returnPhase }, `${player.name} dừng tại ô BẮT ĐẦU.`, 'info', player.token.color);
  }

  if (tile.type === 'jail') {
    return addLog({ ...state, phase: returnPhase }, `${player.name} ghé thăm Nhà Tù.`, 'info', player.token.color);
  }

  if (tile.type === 'freeParking') {
    if (state.options.freeParkingJackpot && state.freeParkingPool > 0) {
      const prize = state.freeParkingPool;
      let next = updatePlayer(state, player.id, (p) => ({ ...p, money: p.money + prize }));
      next = { ...next, freeParkingPool: 0, phase: returnPhase };
      return addLog(
        next,
        `${player.name} nhận trọn quỹ Bãi Đỗ Xe ${formatMoney(prize)}!`,
        'money',
        player.token.color
      );
    }
    return addLog({ ...state, phase: returnPhase }, `${player.name} nghỉ ngơi tại Bãi Đỗ Xe Miễn Phí.`, 'info', player.token.color);
  }

  if (tile.type === 'goToJail') {
    return sendToJail(state, player.id, 'dừng vào ô Đi Vào Tù');
  }

  if (tile.type === 'tax') {
    let next = addLog(
      state,
      `${player.name} nộp ${tile.name}: ${formatMoney(tile.amount)}.`,
      'money',
      player.token.color
    );
    return chargePlayer(next, player.id, tile.amount, null, tile.name, returnPhase);
  }

  if (tile.type === 'chance' || tile.type === 'community') {
    const drawn = drawCard(state, tile.type);
    const label = tile.type === 'chance' ? 'Cơ Hội' : 'Khí Vận';
    let next: GameState = {
      ...drawn.state,
      pendingCard: { card: drawn.card, playerId: player.id },
      phase: 'CARD',
    };
    return addLog(
      next,
      `${player.name} rút thẻ ${label}: "${drawn.card.title}".`,
      'card',
      player.token.color
    );
  }

  if (isOwnableTile(tile)) {
    const prop = state.properties[tile.index];
    if (!prop.ownerId) {
      return {
        ...state,
        pendingTileIndex: tile.index,
        phase: 'RESOLVE_TILE',
      };
    }

    if (prop.ownerId === player.id) {
      return addLog(
        { ...state, phase: returnPhase },
        `${player.name} ghé thăm tài sản của chính mình (${tile.name}).`,
        'info',
        player.token.color
      );
    }

    if (prop.mortgaged) {
      return addLog(
        { ...state, phase: returnPhase },
        `${tile.name} đang thế chấp — ${player.name} không phải trả tiền thuê.`,
        'info',
        player.token.color
      );
    }

    const owner = getPlayerById(state, prop.ownerId);
    if (!owner) return { ...state, phase: returnPhase };
    const diceSum = state.dice[0] + state.dice[1];
    const rent = calculateRent(state, tile.index, diceSum, doubleRailroad);
    let next = addLog(
      state,
      `${player.name} trả tiền thuê ${formatMoney(rent)} cho ${owner.name} tại ${tile.name}.`,
      'rent',
      player.token.color
    );
    return chargePlayer(next, player.id, rent, owner.id, `tiền thuê ${tile.name}`, returnPhase);
  }

  return { ...state, phase: returnPhase };
}

function startAuction(state: GameState, tileIndex: number): GameState {
  const tile = BOARD_TILES[tileIndex];
  const participants = getActivePlayers(state).map((p) => p.id);
  if (participants.length === 0) return { ...state, phase: 'END_TURN' };
  const next: GameState = {
    ...state,
    pendingTileIndex: null,
    auction: {
      tileIndex,
      currentBid: 0,
      highestBidderId: null,
      activeParticipantIds: participants,
      currentBidderIndex: 0,
      roundCount: 0,
    },
    phase: 'AUCTION',
  };
  return addLog(next, `Bắt đầu đấu giá ${tile.name}!`, 'auction');
}

function advanceTurn(state: GameState): GameState {
  const active = getActivePlayers(state);
  if (active.length <= 1) {
    const winner = active[0] ?? null;
    let next: GameState = {
      ...state,
      phase: 'GAME_OVER',
      winnerId: winner?.id ?? null,
    };
    return winner
      ? addLog(next, `🎉 ${winner.name} chiến thắng ván Cờ Tỷ Phú Việt Nam!`, 'system', winner.token.color)
      : next;
  }

  const total = state.players.length;
  let idx = (state.currentPlayerIndex + 1) % total;
  let wrapped = idx <= state.currentPlayerIndex;
  while (state.players[idx].bankrupt) {
    idx = (idx + 1) % total;
    if (idx === 0) wrapped = true;
  }

  return {
    ...state,
    currentPlayerIndex: idx,
    turnNumber: wrapped ? state.turnNumber + 1 : state.turnNumber,
    diceRolled: false,
    lastMoveDoubles: false,
    pendingTileIndex: null,
    pendingCard: null,
    pendingSteps: 0,
    phase: 'ROLL',
  };
}

function applyQuickStart(state: GameState, options: GameOptions, rng: () => number): GameState {
  if (!options.quickStart) return state;
  const ownablePool = shuffle(
    BOARD_TILES.filter((t) => t.type === 'property' || t.type === 'railroad').map((t) => t.index),
    rng
  );
  const nextProps = { ...state.properties };
  let cursor = 0;
  for (const p of state.players) {
    for (let i = 0; i < 2; i++) {
      if (cursor >= ownablePool.length) break;
      const idx = ownablePool[cursor++];
      nextProps[idx] = { ownerId: p.id, houses: 0, mortgaged: false };
    }
  }
  return addLog(
    { ...state, properties: nextProps },
    'Chế độ chơi nhanh: mỗi người được chia sẵn 2 bất động sản ngẫu nhiên!',
    'system'
  );
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'LOAD_GAME':
      return action.state;

    case 'RESET_GAME':
      return createInitialGameState();

    case 'START_GAME': {
      const rng = action.seed !== undefined ? createSeededRng(action.seed) : Math.random;
      const players: Player[] = action.players.map((cfg, i) => ({
        id: `p_${i + 1}`,
        name: cfg.name.trim() || `Người chơi ${i + 1}`,
        isAI: cfg.isAI,
        aiDifficulty: cfg.aiDifficulty,
        token: cfg.token,
        money: STARTING_MONEY,
        position: 0,
        inJail: false,
        jailTurns: 0,
        jailFreeCards: 0,
        bankrupt: false,
        doublesStreak: 0,
      }));

      let next: GameState = {
        ...createInitialGameState(),
        phase: 'ROLL',
        players,
        options: action.options,
        chanceDeck: shuffle(CHANCE_CARDS.map((c) => c.id), rng),
        communityDeck: shuffle(COMMUNITY_CARDS.map((c) => c.id), rng),
      };
      next = addLog(next, `Ván mới bắt đầu với ${players.length} người chơi!`, 'system');
      next = applyQuickStart(next, action.options, rng);
      return next;
    }

    case 'ROLL_DICE': {
      if (state.phase !== 'ROLL') return state;
      const player = getCurrentPlayer(state);
      if (player.bankrupt) return advanceTurn(state);

      const d1 = action.forcedDice ? action.forcedDice[0] : 1 + Math.floor(Math.random() * 6);
      const d2 = action.forcedDice ? action.forcedDice[1] : 1 + Math.floor(Math.random() * 6);
      const isDoubles = d1 === d2;
      const total = d1 + d2;

      let next: GameState = {
        ...state,
        dice: [d1, d2],
        diceRolled: true,
        lastMoveDoubles: isDoubles,
      };
      next = addLog(
        next,
        `${player.name} tung được ${d1} + ${d2} = ${total}${isDoubles ? ' (Số đôi!)' : ''}.`,
        'info',
        player.token.color
      );

      // Handle jail turn
      if (player.inJail) {
        if (isDoubles) {
          next = updatePlayer(next, player.id, (p) => ({
            ...p,
            inJail: false,
            jailTurns: 0,
            doublesStreak: 0,
          }));
          next = addLog(next, `${player.name} tung được số đôi và được ra Tù!`, 'jail', player.token.color);
          return {
            ...next,
            lastMoveDoubles: false, // rolling doubles to exit jail does not grant extra roll
            pendingSteps: total,
            phase: 'MOVING',
          };
        }

        const nextJailTurns = player.jailTurns + 1;
        if (nextJailTurns >= 3) {
          next = updatePlayer(next, player.id, (p) => ({
            ...p,
            inJail: false,
            jailTurns: 0,
          }));
          next = addLog(
            next,
            `${player.name} đã hết 3 lượt trong Tù, phải nộp phạt ${formatMoney(JAIL_BAIL)} và di chuyển.`,
            'jail',
            player.token.color
          );
          if (next.players[next.currentPlayerIndex].money < JAIL_BAIL) {
            return chargePlayer(next, player.id, JAIL_BAIL, null, 'tiền bảo lãnh ra Tù', 'END_TURN');
          }
          next = updatePlayer(next, player.id, (p) => ({ ...p, money: p.money - JAIL_BAIL }));
          return {
            ...next,
            pendingSteps: total,
            phase: 'MOVING',
          };
        }

        next = updatePlayer(next, player.id, (p) => ({ ...p, jailTurns: nextJailTurns }));
        next = addLog(next, `${player.name} chưa ra được Tù (lượt ${nextJailTurns}/3).`, 'jail', player.token.color);
        return { ...next, lastMoveDoubles: false, phase: 'END_TURN' };
      }

      // Check 3 consecutive doubles -> Jail
      const streak = isDoubles ? player.doublesStreak + 1 : 0;
      next = updatePlayer(next, player.id, (p) => ({ ...p, doublesStreak: streak }));
      if (streak >= 3) {
        return sendToJail(next, player.id, 'tung số đôi 3 lần liên tiếp');
      }

      return {
        ...next,
        pendingSteps: total,
        phase: 'MOVING',
      };
    }

    case 'STEP_MOVE': {
      if (state.phase !== 'MOVING' || state.pendingSteps <= 0) return state;
      const player = getCurrentPlayer(state);
      const nextPos = (player.position + 1) % 40;
      const passedGo = nextPos === 0;

      let next = updatePlayer(state, player.id, (p) => ({
        ...p,
        position: nextPos,
        money: passedGo ? p.money + GO_SALARY : p.money,
      }));
      next = { ...next, pendingSteps: state.pendingSteps - 1 };

      if (passedGo) {
        next = addLog(
          next,
          `${player.name} đi qua ô BẮT ĐẦU, nhận +${formatMoney(GO_SALARY)}!`,
          'money',
          player.token.color
        );
      }
      return next;
    }

    case 'FINISH_MOVE': {
      if (state.phase !== 'MOVING') return state;
      let next = state;
      // If any steps remain (e.g. instant move in tests), apply them cleanly
      if (next.pendingSteps > 0) {
        const player = getCurrentPlayer(next);
        const raw = player.position + next.pendingSteps;
        const passedGo = raw >= 40;
        const nextPos = raw % 40;
        next = updatePlayer(next, player.id, (p) => ({
          ...p,
          position: nextPos,
          money: passedGo ? p.money + GO_SALARY : p.money,
        }));
        if (passedGo) {
          next = addLog(
            next,
            `${player.name} đi qua ô BẮT ĐẦU, nhận +${formatMoney(GO_SALARY)}!`,
            'money',
            player.token.color
          );
        }
        next = { ...next, pendingSteps: 0 };
      }
      return resolveLanding(next);
    }

    case 'PAY_JAIL_BAIL': {
      if (state.phase !== 'ROLL') return state;
      const player = getCurrentPlayer(state);
      if (!player.inJail || player.money < JAIL_BAIL) return state;
      let next = updatePlayer(state, player.id, (p) => ({
        ...p,
        money: p.money - JAIL_BAIL,
        inJail: false,
        jailTurns: 0,
      }));
      return addLog(
        next,
        `${player.name} nộp phạt ${formatMoney(JAIL_BAIL)} để ra Tù.`,
        'jail',
        player.token.color
      );
    }

    case 'USE_JAIL_CARD': {
      if (state.phase !== 'ROLL') return state;
      const player = getCurrentPlayer(state);
      if (!player.inJail || player.jailFreeCards <= 0) return state;
      let next = updatePlayer(state, player.id, (p) => ({
        ...p,
        jailFreeCards: p.jailFreeCards - 1,
        inJail: false,
        jailTurns: 0,
      }));
      // Return card to chance discard pool
      next = { ...next, chanceDiscard: [...next.chanceDiscard, 'ch_jail_free'] };
      return addLog(next, `${player.name} dùng Thẻ Thoát Tù Miễn Phí.`, 'jail', player.token.color);
    }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'RESOLVE_TILE' || state.pendingTileIndex === null) return state;
      const player = getCurrentPlayer(state);
      const tile = BOARD_TILES[state.pendingTileIndex];
      if (!isOwnableTile(tile) || state.properties[tile.index].ownerId) return state;
      if (player.money < tile.price) return state;

      const returnPhase: 'END_TURN' | 'ROLL' =
        state.lastMoveDoubles && !player.inJail ? 'ROLL' : 'END_TURN';

      let next = updatePlayer(state, player.id, (p) => ({
        ...p,
        money: p.money - tile.price,
      }));
      next = {
        ...next,
        properties: {
          ...next.properties,
          [tile.index]: { ...next.properties[tile.index], ownerId: player.id },
        },
        pendingTileIndex: null,
        phase: returnPhase,
      };
      return addLog(
        next,
        `${player.name} mua ${tile.name} với giá ${formatMoney(tile.price)}.`,
        'buy',
        player.token.color
      );
    }

    case 'DECLINE_PROPERTY': {
      if (state.phase !== 'RESOLVE_TILE' || state.pendingTileIndex === null) return state;
      const player = getCurrentPlayer(state);
      const tile = BOARD_TILES[state.pendingTileIndex];
      let next = addLog(
        state,
        `${player.name} từ chối mua ${tile.name} — chuyển sang đấu giá!`,
        'auction',
        player.token.color
      );
      return startAuction(next, state.pendingTileIndex);
    }

    case 'AUCTION_BID': {
      if (state.phase !== 'AUCTION' || !state.auction) return state;
      const { auction } = state;
      const bidderId = auction.activeParticipantIds[auction.currentBidderIndex];
      if (action.playerId !== bidderId) return state;
      const bidder = getPlayerById(state, bidderId);
      if (!bidder || bidder.bankrupt) return state;
      if (action.amount <= auction.currentBid || action.amount > bidder.money) return state;

      const nextIdx = (auction.currentBidderIndex + 1) % auction.activeParticipantIds.length;
      let next: GameState = {
        ...state,
        auction: {
          ...auction,
          currentBid: action.amount,
          highestBidderId: bidderId,
          currentBidderIndex: nextIdx,
          roundCount: auction.roundCount + 1,
        },
      };
      return addLog(
        next,
        `${bidder.name} trả giá ${formatMoney(action.amount)} cho ${BOARD_TILES[auction.tileIndex].name}.`,
        'auction',
        bidder.token.color
      );
    }

    case 'AUCTION_PASS': {
      if (state.phase !== 'AUCTION' || !state.auction) return state;
      const { auction } = state;
      const bidderId = auction.activeParticipantIds[auction.currentBidderIndex];
      if (action.playerId !== bidderId) return state;
      const bidder = getPlayerById(state, bidderId);
      const tile = BOARD_TILES[auction.tileIndex];

      const remaining = auction.activeParticipantIds.filter((id) => id !== bidderId);
      let next = addLog(
        state,
        `${bidder?.name ?? 'Người chơi'} rút khỏi đấu giá ${tile.name}.`,
        'auction',
        bidder?.token.color
      );

      const curPlayer = getCurrentPlayer(next);
      const returnPhase: 'END_TURN' | 'ROLL' =
        next.lastMoveDoubles && !curPlayer.inJail ? 'ROLL' : 'END_TURN';

      // Everyone passed with no bid
      if (remaining.length === 0) {
        next = { ...next, auction: null, phase: returnPhase };
        return addLog(next, `Không ai mua ${tile.name}. Tài sản vẫn thuộc ngân hàng.`, 'auction');
      }

      // Only highest bidder left -> wins immediately
      if (remaining.length === 1 && auction.highestBidderId === remaining[0]) {
        const winner = getPlayerById(next, auction.highestBidderId)!;
        next = updatePlayer(next, winner.id, (p) => ({
          ...p,
          money: p.money - auction.currentBid,
        }));
        next = {
          ...next,
          properties: {
            ...next.properties,
            [auction.tileIndex]: { ...next.properties[auction.tileIndex], ownerId: winner.id },
          },
          auction: null,
          phase: returnPhase,
        };
        return addLog(
          next,
          `${winner.name} thắng đấu giá ${tile.name} với giá ${formatMoney(auction.currentBid)}!`,
          'buy',
          winner.token.color
        );
      }

      const nextIdx = auction.currentBidderIndex % remaining.length;
      return {
        ...next,
        auction: {
          ...auction,
          activeParticipantIds: remaining,
          currentBidderIndex: nextIdx,
          roundCount: auction.roundCount + 1,
        },
      };
    }

    case 'ACK_CARD': {
      if (state.phase !== 'CARD' || !state.pendingCard) return state;
      const { card, playerId } = state.pendingCard;
      const player = getPlayerById(state, playerId);
      if (!player) return state;

      let next: GameState = { ...state, pendingCard: null };
      const returnPhase: 'END_TURN' | 'ROLL' =
        next.lastMoveDoubles && !player.inJail ? 'ROLL' : 'END_TURN';

      switch (card.effect.kind) {
        case 'money': {
          const amount = card.effect.amount;
          if (amount >= 0) {
            next = updatePlayer(next, playerId, (p) => ({
              ...p,
              money: p.money + amount,
            }));
            return addLog(
              { ...next, phase: returnPhase },
              `${player.name} nhận ${formatMoney(amount)}.`,
              'money',
              player.token.color
            );
          }
          return chargePlayer(next, playerId, -amount, null, card.title, returnPhase);
        }

        case 'jailFree': {
          next = updatePlayer(next, playerId, (p) => ({
            ...p,
            jailFreeCards: p.jailFreeCards + 1,
          }));
          return addLog(
            { ...next, phase: returnPhase },
            `${player.name} giữ lại Thẻ Thoát Tù Miễn Phí.`,
            'card',
            player.token.color
          );
        }

        case 'goToJail':
          return sendToJail(next, playerId, card.title);

        case 'moveTo': {
          const target = card.effect.position;
          const passedGo =
            card.effect.collectGo !== false && target < player.position && target !== player.position;
          next = updatePlayer(next, playerId, (p) => ({
            ...p,
            position: target,
            money: passedGo ? p.money + GO_SALARY : p.money,
          }));
          if (passedGo) {
            next = addLog(
              next,
              `${player.name} qua ô BẮT ĐẦU, nhận +${formatMoney(GO_SALARY)}!`,
              'money',
              player.token.color
            );
          }
          return resolveLanding(next);
        }

        case 'moveRelative': {
          const target = (player.position + card.effect.delta + 40) % 40;
          next = updatePlayer(next, playerId, (p) => ({ ...p, position: target }));
          return resolveLanding(next);
        }

        case 'nearestRailroad': {
          const target = getNearestTileFrom(player.position, RAILROAD_TILES);
          const passedGo = target < player.position;
          next = updatePlayer(next, playerId, (p) => ({
            ...p,
            position: target,
            money: passedGo ? p.money + GO_SALARY : p.money,
          }));
          if (passedGo) {
            next = addLog(
              next,
              `${player.name} qua ô BẮT ĐẦU, nhận +${formatMoney(GO_SALARY)}!`,
              'money',
              player.token.color
            );
          }
          return resolveLanding(next, !!card.effect.doubleRent);
        }

        case 'nearestUtility': {
          const target = getNearestTileFrom(player.position, UTILITY_TILES);
          const passedGo = target < player.position;
          next = updatePlayer(next, playerId, (p) => ({
            ...p,
            position: target,
            money: passedGo ? p.money + GO_SALARY : p.money,
          }));
          if (passedGo) {
            next = addLog(
              next,
              `${player.name} qua ô BẮT ĐẦU, nhận +${formatMoney(GO_SALARY)}!`,
              'money',
              player.token.color
            );
          }
          return resolveLanding(next);
        }

        case 'repairs': {
          const cost = calculateRepairsCost(next, playerId, card.effect.perHouse, card.effect.perHotel);
          if (cost === 0) {
            return addLog(
              { ...next, phase: returnPhase },
              `${player.name} chưa có nhà/khách sạn nên không tốn phí bảo trì.`,
              'info',
              player.token.color
            );
          }
          return chargePlayer(next, playerId, cost, null, card.title, returnPhase);
        }

        case 'payEachPlayer': {
          const amount = card.effect.amount;
          const others = getActivePlayers(next).filter((p) => p.id !== playerId);
          const total = others.length * amount;
          if (player.money < total) {
            return chargePlayer(next, playerId, total, null, card.title, returnPhase);
          }
          next = updatePlayer(next, playerId, (p) => ({ ...p, money: p.money - total }));
          for (const other of others) {
            next = updatePlayer(next, other.id, (p) => ({
              ...p,
              money: p.money + amount,
            }));
          }
          return addLog(
            { ...next, phase: returnPhase },
            `${player.name} chi trả ${formatMoney(amount)} cho mỗi người chơi khác.`,
            'money',
            player.token.color
          );
        }

        case 'collectFromEachPlayer': {
          const others = getActivePlayers(next).filter((p) => p.id !== playerId);
          let collected = 0;
          for (const other of others) {
            const pay = Math.min(other.money, card.effect.amount);
            next = updatePlayer(next, other.id, (p) => ({ ...p, money: p.money - pay }));
            collected += pay;
          }
          next = updatePlayer(next, playerId, (p) => ({ ...p, money: p.money + collected }));
          return addLog(
            { ...next, phase: returnPhase },
            `${player.name} nhận tổng cộng ${formatMoney(collected)} từ các người chơi khác.`,
            'money',
            player.token.color
          );
        }
      }
    }

    case 'BUILD_HOUSE': {
      const playerId = action.playerId ?? getCurrentPlayer(state).id;
      const check = canBuildHouse(state, playerId, action.tileIndex);
      if (!check.ok) return state;

      const tile = BOARD_TILES[action.tileIndex];
      if (tile.type !== 'property') return state;
      const prop = state.properties[action.tileIndex];
      const player = getPlayerById(state, playerId)!;
      const upgradingToHotel = prop.houses === 4;

      let next = updatePlayer(state, playerId, (p) => ({ ...p, money: p.money - tile.houseCost }));
      next = {
        ...next,
        properties: {
          ...next.properties,
          [action.tileIndex]: { ...prop, houses: prop.houses + 1 },
        },
        bankHouses: upgradingToHotel ? next.bankHouses + 4 : next.bankHouses - 1,
        bankHotels: upgradingToHotel ? next.bankHotels - 1 : next.bankHotels,
      };
      return addLog(
        next,
        `${player.name} xây ${upgradingToHotel ? 'Khách sạn' : `nhà #${prop.houses + 1}`} tại ${tile.name} (${formatMoney(tile.houseCost)}).`,
        'build',
        player.token.color
      );
    }

    case 'SELL_HOUSE': {
      const playerId = action.playerId ?? getCurrentPlayer(state).id;
      const check = canSellHouse(state, playerId, action.tileIndex);
      if (!check.ok) return state;

      const tile = BOARD_TILES[action.tileIndex];
      if (tile.type !== 'property') return state;
      const prop = state.properties[action.tileIndex];
      const player = getPlayerById(state, playerId)!;
      const refund = Math.floor(tile.houseCost / 2);
      const downgradingHotel = prop.houses === 5;

      let next = updatePlayer(state, playerId, (p) => ({ ...p, money: p.money + refund }));
      next = {
        ...next,
        properties: {
          ...next.properties,
          [action.tileIndex]: { ...prop, houses: prop.houses - 1 },
        },
        bankHouses: downgradingHotel ? next.bankHouses - 4 : next.bankHouses + 1,
        bankHotels: downgradingHotel ? next.bankHotels + 1 : next.bankHotels,
      };
      return addLog(
        next,
        `${player.name} bán ${downgradingHotel ? 'Khách sạn' : '1 nhà'} tại ${tile.name} (+${formatMoney(refund)}).`,
        'build',
        player.token.color
      );
    }

    case 'MORTGAGE_PROPERTY': {
      const playerId = action.playerId ?? getCurrentPlayer(state).id;
      const check = canMortgage(state, playerId, action.tileIndex);
      if (!check.ok) return state;

      const tile = BOARD_TILES[action.tileIndex];
      if (!isOwnableTile(tile)) return state;
      const player = getPlayerById(state, playerId)!;

      let next = updatePlayer(state, playerId, (p) => ({ ...p, money: p.money + tile.mortgage }));
      next = {
        ...next,
        properties: {
          ...next.properties,
          [action.tileIndex]: { ...next.properties[action.tileIndex], mortgaged: true },
        },
      };
      return addLog(
        next,
        `${player.name} thế chấp ${tile.name} (+${formatMoney(tile.mortgage)}).`,
        'money',
        player.token.color
      );
    }

    case 'UNMORTGAGE_PROPERTY': {
      const playerId = action.playerId ?? getCurrentPlayer(state).id;
      const check = canUnmortgage(state, playerId, action.tileIndex);
      if (!check.ok) return state;

      const tile = BOARD_TILES[action.tileIndex];
      const cost = getUnmortgageCost(action.tileIndex);
      const player = getPlayerById(state, playerId)!;

      let next = updatePlayer(state, playerId, (p) => ({ ...p, money: p.money - cost }));
      next = {
        ...next,
        properties: {
          ...next.properties,
          [action.tileIndex]: { ...next.properties[action.tileIndex], mortgaged: false },
        },
      };
      return addLog(
        next,
        `${player.name} chuộc lại ${tile.name} (-${formatMoney(cost)}).`,
        'money',
        player.token.color
      );
    }

    case 'PROPOSE_TRADE': {
      const valid = validateTradeOffer(state, action.offer);
      if (!valid.ok) return state;
      const from = getPlayerById(state, action.offer.fromPlayerId)!;
      const to = getPlayerById(state, action.offer.toPlayerId)!;
      const offer = {
        ...action.offer,
        id: `trade_${state.nextLogId}`,
        status: 'pending' as const,
      };
      let next: GameState = { ...state, pendingTrade: offer };
      return addLog(next, `${from.name} gửi đề xuất giao dịch cho ${to.name}.`, 'trade', from.token.color);
    }

    case 'ACCEPT_TRADE': {
      const offer = state.pendingTrade;
      if (!offer) return state;
      const valid = validateTradeOffer(state, offer);
      if (!valid.ok) return { ...state, pendingTrade: null };

      const from = getPlayerById(state, offer.fromPlayerId)!;
      const to = getPlayerById(state, offer.toPlayerId)!;

      let next = updatePlayer(state, from.id, (p) => ({
        ...p,
        money: p.money - offer.give.cash + offer.receive.cash,
        jailFreeCards: p.jailFreeCards - offer.give.jailCards + offer.receive.jailCards,
      }));
      next = updatePlayer(next, to.id, (p) => ({
        ...p,
        money: p.money - offer.receive.cash + offer.give.cash,
        jailFreeCards: p.jailFreeCards - offer.receive.jailCards + offer.give.jailCards,
      }));

      const nextProps = { ...next.properties };
      for (const idx of offer.give.properties) {
        nextProps[idx] = { ...nextProps[idx], ownerId: to.id };
      }
      for (const idx of offer.receive.properties) {
        nextProps[idx] = { ...nextProps[idx], ownerId: from.id };
      }

      next = { ...next, properties: nextProps, pendingTrade: null };
      return addLog(next, `${to.name} chấp nhận giao dịch với ${from.name}!`, 'trade', to.token.color);
    }

    case 'REJECT_TRADE': {
      const offer = state.pendingTrade;
      if (!offer) return state;
      const to = getPlayerById(state, offer.toPlayerId);
      let next: GameState = { ...state, pendingTrade: null };
      return addLog(next, `${to?.name ?? 'Đối phương'} từ chối đề xuất giao dịch.`, 'trade', to?.token.color);
    }

    case 'CANCEL_TRADE': {
      return { ...state, pendingTrade: null };
    }

    case 'PAY_DEBT': {
      if (state.phase !== 'DEBT' || !state.debt) return state;
      const { debtorId, creditorId, amount, reason, returnPhase } = state.debt;
      const debtor = getPlayerById(state, debtorId);
      if (!debtor || debtor.money < amount) return state;

      let next = updatePlayer(state, debtorId, (p) => ({ ...p, money: p.money - amount }));
      if (creditorId) {
        next = updatePlayer(next, creditorId, (p) => ({ ...p, money: p.money + amount }));
      } else if (next.options.freeParkingJackpot && reason.toLowerCase().includes('thuế')) {
        next = { ...next, freeParkingPool: next.freeParkingPool + amount };
      }
      next = { ...next, debt: null, phase: returnPhase };
      return addLog(
        next,
        `${debtor.name} đã thanh toán xong khoản nợ ${formatMoney(amount)} (${reason}).`,
        'money',
        debtor.token.color
      );
    }

    case 'DECLARE_BANKRUPTCY': {
      if (state.phase !== 'DEBT' || !state.debt) return state;
      const { debtorId, creditorId } = state.debt;
      const debtor = getPlayerById(state, debtorId);
      if (!debtor) return state;

      const owned = getPlayerProperties(state, debtorId);
      let nextProps = { ...state.properties };
      let bankHouses = state.bankHouses;
      let bankHotels = state.bankHotels;

      if (creditorId) {
        // Liquidate houses first and pay creditor remaining cash + all properties
        let houseProceeds = 0;
        for (const idx of owned) {
          const tile = BOARD_TILES[idx];
          const prop = nextProps[idx];
          if (tile.type === 'property' && prop.houses > 0) {
            houseProceeds += prop.houses * Math.floor(tile.houseCost / 2);
            if (prop.houses === 5) bankHotels += 1;
            else bankHouses += prop.houses;
          }
          nextProps[idx] = { ...prop, ownerId: creditorId, houses: 0 };
        }
        const totalCash = Math.max(0, debtor.money) + houseProceeds;
        let next = updatePlayer(state, creditorId, (p) => ({
          ...p,
          money: p.money + totalCash,
          jailFreeCards: p.jailFreeCards + debtor.jailFreeCards,
        }));
        next = updatePlayer(next, debtorId, (p) => ({
          ...p,
          money: 0,
          jailFreeCards: 0,
          bankrupt: true,
        }));
        next = { ...next, properties: nextProps, bankHouses, bankHotels, debt: null };
        const creditor = getPlayerById(next, creditorId);
        next = addLog(
          next,
          `💥 ${debtor.name} phá sản! Toàn bộ tài sản chuyển cho ${creditor?.name ?? 'chủ nợ'}.`,
          'bankrupt',
          debtor.token.color
        );
        return advanceTurn(next);
      }

      // Bankrupt to bank: properties return to bank unmortgaged
      for (const idx of owned) {
        const prop = nextProps[idx];
        if (prop.houses === 5) bankHotels += 1;
        else bankHouses += prop.houses;
        nextProps[idx] = { ownerId: null, houses: 0, mortgaged: false };
      }
      let next = updatePlayer(state, debtorId, (p) => ({
        ...p,
        money: 0,
        jailFreeCards: 0,
        bankrupt: true,
      }));
      next = { ...next, properties: nextProps, bankHouses, bankHotels, debt: null };
      next = addLog(
        next,
        `💥 ${debtor.name} phá sản trước Ngân hàng! Tài sản được thu hồi.`,
        'bankrupt',
        debtor.token.color
      );
      return advanceTurn(next);
    }

    case 'END_TURN': {
      if (state.phase !== 'END_TURN') return state;
      return advanceTurn(state);
    }

    default:
      return state;
  }
}
