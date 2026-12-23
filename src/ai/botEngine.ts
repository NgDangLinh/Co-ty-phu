import { BOARD_TILES, GROUP_TILES, isOwnableTile } from '../data/board';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getActivePlayers,
  getPlayerById,
  getPlayerProperties,
  getUnmortgageCost,
  ownsFullGroup,
} from '../engine/rules';
import {
  JAIL_BAIL,
  type AIDifficulty,
  type ColorGroup,
  type GameAction,
  type GameState,
  type Player,
  type TradeOffer,
} from '../types/game';

/** Priority weights for Monopoly color groups based on landing frequency & ROI */
const GROUP_WEIGHT: Record<ColorGroup, number> = {
  orange: 1.35,
  red: 1.3,
  lightBlue: 1.2,
  yellow: 1.15,
  green: 1.1,
  pink: 1.1,
  darkBlue: 1.05,
  brown: 0.9,
};

function getSafetyReserve(player: Player, difficulty: AIDifficulty): number {
  if (difficulty === 'easy') return 80;
  if (difficulty === 'medium') return 180;
  return 240;
}

function wouldCompleteMonopoly(state: GameState, playerId: string, tileIndex: number): boolean {
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== 'property') return false;
  return GROUP_TILES[tile.color].every(
    (idx) => idx === tileIndex || state.properties[idx]?.ownerId === playerId
  );
}

function wouldBlockOpponentMonopoly(state: GameState, playerId: string, tileIndex: number): boolean {
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== 'property') return false;
  const group = GROUP_TILES[tile.color];
  for (const p of getActivePlayers(state)) {
    if (p.id === playerId) continue;
    const owned = group.filter((idx) => state.properties[idx]?.ownerId === p.id).length;
    if (owned === group.length - 1) return true;
  }
  return false;
}

export function decideJailAction(state: GameState, player: Player): GameAction {
  if (!player.inJail) return { type: 'ROLL_DICE' };

  const ownedProps = getPlayerProperties(state, player.id);
  const lateGame = ownedProps.length >= 6;

  if (player.jailFreeCards > 0) {
    if (player.aiDifficulty === 'easy' || !lateGame) {
      return { type: 'USE_JAIL_CARD' };
    }
  }

  // On hard difficulty, stay in jail longer late game when opponents own monopolies
  const opponentsHaveMonopolies = getActivePlayers(state).some(
    (p) =>
      p.id !== player.id &&
      (Object.keys(GROUP_TILES) as ColorGroup[]).some((c) => ownsFullGroup(state, p.id, c))
  );

  if (
    player.aiDifficulty !== 'easy' &&
    opponentsHaveMonopolies &&
    player.jailTurns < 2
  ) {
    return { type: 'ROLL_DICE' };
  }

  if (player.money >= JAIL_BAIL + getSafetyReserve(player, player.aiDifficulty)) {
    return { type: 'PAY_JAIL_BAIL' };
  }

  return { type: 'ROLL_DICE' };
}

export function decideBuyOrAuction(state: GameState, player: Player): GameAction {
  if (state.pendingTileIndex === null) return { type: 'DECLINE_PROPERTY' };
  const tile = BOARD_TILES[state.pendingTileIndex];
  if (!isOwnableTile(tile)) return { type: 'DECLINE_PROPERTY' };
  if (player.money < tile.price) return { type: 'DECLINE_PROPERTY' };

  const completes = wouldCompleteMonopoly(state, player.id, tile.index);
  const blocks = wouldBlockOpponentMonopoly(state, player.id, tile.index);
  const reserve = getSafetyReserve(player, player.aiDifficulty);

  if (player.aiDifficulty === 'easy') {
    // Easy buys if it can afford, keeping tiny buffer
    return player.money - tile.price >= 30 || Math.random() < 0.7
      ? { type: 'BUY_PROPERTY' }
      : { type: 'DECLINE_PROPERTY' };
  }

  if (completes || blocks) {
    return player.money - tile.price >= 40
      ? { type: 'BUY_PROPERTY' }
      : { type: 'DECLINE_PROPERTY' };
  }

  if (player.money - tile.price >= reserve) {
    return { type: 'BUY_PROPERTY' };
  }

  // Medium/Hard still buys cheap properties early game
  if (tile.price <= 160 && player.money - tile.price >= 80) {
    return { type: 'BUY_PROPERTY' };
  }

  return { type: 'DECLINE_PROPERTY' };
}

export function decideAuctionBid(state: GameState, player: Player): GameAction {
  const auction = state.auction;
  if (!auction) return { type: 'AUCTION_PASS', playerId: player.id };

  const tile = BOARD_TILES[auction.tileIndex];
  if (!isOwnableTile(tile)) return { type: 'AUCTION_PASS', playerId: player.id };

  const completes = wouldCompleteMonopoly(state, player.id, tile.index);
  const blocks = wouldBlockOpponentMonopoly(state, player.id, tile.index);
  const weight = tile.type === 'property' ? GROUP_WEIGHT[tile.color] : 1.05;

  let maxBid = tile.price * weight;
  if (player.aiDifficulty === 'easy') {
    maxBid = tile.price * 0.75;
  } else if (player.aiDifficulty === 'medium') {
    maxBid = tile.price * (completes ? 1.25 : blocks ? 1.1 : 0.95);
  } else {
    maxBid = tile.price * (completes ? 1.45 : blocks ? 1.2 : 1.0);
  }

  const reserve = getSafetyReserve(player, player.aiDifficulty);
  const affordable = Math.max(0, player.money - (completes ? 40 : reserve * 0.5));
  maxBid = Math.min(Math.floor(maxBid), affordable);

  const minNext = auction.currentBid === 0 ? 10 : auction.currentBid + 10;
  if (minNext > maxBid || minNext > player.money) {
    return { type: 'AUCTION_PASS', playerId: player.id };
  }

  const step = maxBid - auction.currentBid >= 100 && player.aiDifficulty !== 'easy' ? 20 : 10;
  const bid = Math.min(maxBid, auction.currentBid + step);
  return { type: 'AUCTION_BID', playerId: player.id, amount: Math.max(minNext, bid) };
}

export function decideBuildOrUnmortgage(state: GameState, player: Player): GameAction | null {
  const reserve = getSafetyReserve(player, player.aiDifficulty);
  const owned = getPlayerProperties(state, player.id);

  // 1. Unmortgage high-value properties first if flush with cash
  for (const idx of owned) {
    if (!state.properties[idx]?.mortgaged) continue;
    const cost = getUnmortgageCost(idx);
    if (player.money - cost >= reserve + 100 && canUnmortgage(state, player.id, idx).ok) {
      return { type: 'UNMORTGAGE_PROPERTY', tileIndex: idx, playerId: player.id };
    }
  }

  // 2. Build houses on completed monopolies
  const candidates = owned
    .filter((idx) => canBuildHouse(state, player.id, idx).ok)
    .map((idx) => {
      const tile = BOARD_TILES[idx];
      if (tile.type !== 'property') return null;
      const houses = state.properties[idx]?.houses ?? 0;
      // Sweet spot is 3 houses for ROI
      const roiBonus = houses < 3 ? 0.4 : 0;
      const score = GROUP_WEIGHT[tile.color] + roiBonus - tile.houseCost / 1000;
      return { idx, cost: tile.houseCost, score };
    })
    .filter((x): x is { idx: number; cost: number; score: number } => x !== null)
    .sort((a, b) => b.score - a.score);

  if (candidates.length === 0) return null;

  const best = candidates[0];
  const minReserveAfterBuild = player.aiDifficulty === 'hard' ? 160 : reserve;
  if (player.aiDifficulty === 'easy' && Math.random() < 0.35) return null;

  if (player.money - best.cost >= minReserveAfterBuild) {
    return { type: 'BUILD_HOUSE', tileIndex: best.idx, playerId: player.id };
  }

  return null;
}

export function decideDebtLiquidation(state: GameState, player: Player): GameAction {
  const debt = state.debt;
  if (!debt) return { type: 'END_TURN' };

  if (player.money >= debt.amount) {
    return { type: 'PAY_DEBT' };
  }

  const owned = getPlayerProperties(state, player.id);

  // 1. Mortgage unimproved non-monopoly properties first
  const mortgageCandidates = owned
    .filter((idx) => canMortgage(state, player.id, idx).ok)
    .map((idx) => {
      const tile = BOARD_TILES[idx];
      const isMono = tile.type === 'property' && ownsFullGroup(state, player.id, tile.color);
      const priority = isMono ? 2 : tile.type === 'utility' ? 0 : tile.type === 'railroad' ? 1 : 0.5;
      return { idx, priority };
    })
    .sort((a, b) => a.priority - b.priority);

  if (mortgageCandidates.length > 0) {
    return { type: 'MORTGAGE_PROPERTY', tileIndex: mortgageCandidates[0].idx, playerId: player.id };
  }

  // 2. Sell houses evenly
  const sellCandidates = owned
    .filter((idx) => canSellHouse(state, player.id, idx).ok)
    .sort((a, b) => (state.properties[b]?.houses ?? 0) - (state.properties[a]?.houses ?? 0));

  if (sellCandidates.length > 0) {
    return { type: 'SELL_HOUSE', tileIndex: sellCandidates[0], playerId: player.id };
  }

  // 3. Cannot raise enough money -> bankrupt
  return { type: 'DECLARE_BANKRUPTCY' };
}

function scorePropertyForPlayer(state: GameState, playerId: string, tileIndex: number): number {
  const tile = BOARD_TILES[tileIndex];
  if (!isOwnableTile(tile)) return 0;
  const prop = state.properties[tileIndex];
  const base = prop?.mortgaged ? tile.mortgage : tile.price;

  if (tile.type === 'property') {
    const group = GROUP_TILES[tile.color];
    const ownedCount = group.filter(
      (idx) => idx !== tileIndex && state.properties[idx]?.ownerId === playerId
    ).length;
    const w = GROUP_WEIGHT[tile.color];
    if (ownedCount === group.length - 1) return base * 1.9 * w;
    if (ownedCount > 0) return base * 1.25 * w;
    return base * w;
  }

  if (tile.type === 'railroad') {
    return base * 1.15;
  }
  return base * 0.9;
}

export function evaluateTradeOffer(state: GameState, offer: TradeOffer): boolean {
  const ai = getPlayerById(state, offer.toPlayerId);
  if (!ai) return false;

  // Value received by AI = offer.give; value given by AI = offer.receive
  let incoming = offer.give.cash + offer.give.jailCards * 45;
  let outgoing = offer.receive.cash + offer.receive.jailCards * 45;

  for (const idx of offer.give.properties) {
    incoming += scorePropertyForPlayer(state, ai.id, idx);
  }
  for (const idx of offer.receive.properties) {
    outgoing += scorePropertyForPlayer(state, ai.id, idx);
    // Extra penalty if giving this completes the proposer's monopoly
    if (wouldCompleteMonopoly(state, offer.fromPlayerId, idx)) {
      outgoing += 120;
    }
  }

  const ratio = ai.aiDifficulty === 'easy' ? 0.85 : ai.aiDifficulty === 'medium' ? 1.05 : 1.18;
  return incoming >= outgoing * ratio;
}
