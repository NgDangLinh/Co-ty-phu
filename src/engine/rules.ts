import {
  BOARD_TILES,
  GROUP_TILES,
  RAILROAD_TILES,
  UTILITY_TILES,
  isOwnableTile,
} from '../data/board';
import type {
  ColorGroup,
  GameState,
  Player,
  PropertyTile,
  TradeOffer,
} from '../types/game';

export function getPlayerById(state: GameState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function getActivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getCurrentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

export function ownsFullGroup(
  state: GameState,
  playerId: string,
  color: ColorGroup
): boolean {
  const indices = GROUP_TILES[color];
  return indices.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function groupHasMortgage(state: GameState, color: ColorGroup): boolean {
  return GROUP_TILES[color].some((idx) => state.properties[idx]?.mortgaged);
}

export function groupHasHouses(state: GameState, color: ColorGroup): boolean {
  return GROUP_TILES[color].some((idx) => (state.properties[idx]?.houses ?? 0) > 0);
}

export function getOwnedRailroadCount(state: GameState, playerId: string): number {
  return RAILROAD_TILES.filter(
    (idx) => state.properties[idx]?.ownerId === playerId && !state.properties[idx]?.mortgaged
  ).length;
}

export function getOwnedUtilityCount(state: GameState, playerId: string): number {
  return UTILITY_TILES.filter(
    (idx) => state.properties[idx]?.ownerId === playerId && !state.properties[idx]?.mortgaged
  ).length;
}

export function getUnmortgageCost(tileIndex: number): number {
  const tile = BOARD_TILES[tileIndex];
  if (!isOwnableTile(tile)) return 0;
  return Math.ceil(tile.mortgage * 1.1);
}

export function calculateRent(
  state: GameState,
  tileIndex: number,
  diceSum: number,
  doubleRailroad = false
): number {
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  if (!prop || !prop.ownerId || prop.mortgaged) return 0;

  if (tile.type === 'property') {
    if (prop.houses > 0) {
      return tile.rent[prop.houses];
    }
    const base = tile.rent[0];
    return ownsFullGroup(state, prop.ownerId, tile.color) && !groupHasMortgage(state, tile.color)
      ? base * 2
      : base;
  }

  if (tile.type === 'railroad') {
    const count = RAILROAD_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId
    ).length;
    const base = tile.rent[Math.max(0, Math.min(3, count - 1))];
    return doubleRailroad ? base * 2 : base;
  }

  if (tile.type === 'utility') {
    const count = UTILITY_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId
    ).length;
    const multiplier = count >= 2 ? 10 : 4;
    return Math.max(1, diceSum) * multiplier;
  }

  return 0;
}

export function canBuildHouse(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== 'property') return { ok: false, reason: 'Không phải đất ở' };

  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: 'Bạn không sở hữu ô này' };
  if (prop.mortgaged) return { ok: false, reason: 'Đất đang thế chấp' };
  if (!ownsFullGroup(state, playerId, tile.color)) {
    return { ok: false, reason: 'Cần sở hữu đủ bộ màu' };
  }
  if (groupHasMortgage(state, tile.color)) {
    return { ok: false, reason: 'Có ô trong nhóm đang thế chấp' };
  }
  if (prop.houses >= 5) return { ok: false, reason: 'Đã có khách sạn tối đa' };

  const groupIndices = GROUP_TILES[tile.color];
  const minHouses = Math.min(...groupIndices.map((idx) => state.properties[idx]?.houses ?? 0));
  if (prop.houses > minHouses) {
    return { ok: false, reason: 'Luật xây đều: hãy xây ở ô ít nhà hơn trong nhóm' };
  }

  const player = getPlayerById(state, playerId);
  if (!player || player.money < tile.houseCost) {
    return { ok: false, reason: 'Không đủ tiền mặt' };
  }

  if (prop.houses === 4) {
    if (state.bankHotels <= 0) return { ok: false, reason: 'Ngân hàng đã hết khách sạn' };
  } else {
    if (state.bankHouses <= 0) return { ok: false, reason: 'Ngân hàng đã hết nhà' };
  }

  return { ok: true };
}

export function canSellHouse(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== 'property') return { ok: false, reason: 'Không phải đất ở' };

  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: 'Bạn không sở hữu ô này' };
  if (prop.houses <= 0) return { ok: false, reason: 'Không có nhà để bán' };

  const groupIndices = GROUP_TILES[tile.color];
  const maxHouses = Math.max(...groupIndices.map((idx) => state.properties[idx]?.houses ?? 0));
  if (prop.houses < maxHouses) {
    return { ok: false, reason: 'Luật bán đều: hãy bán ở ô nhiều nhà hơn trong nhóm' };
  }

  if (prop.houses === 5 && state.bankHouses < 4) {
    return { ok: false, reason: 'Ngân hàng không đủ 4 nhà để hạ từ khách sạn' };
  }

  return { ok: true };
}

export function canMortgage(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!isOwnableTile(tile)) return { ok: false, reason: 'Không thể thế chấp ô này' };

  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: 'Bạn không sở hữu ô này' };
  if (prop.mortgaged) return { ok: false, reason: 'Đã thế chấp' };
  if (tile.type === 'property' && groupHasHouses(state, tile.color)) {
    return { ok: false, reason: 'Phải bán hết nhà trong nhóm màu trước khi thế chấp' };
  }

  return { ok: true };
}

export function canUnmortgage(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!isOwnableTile(tile)) return { ok: false, reason: 'Không hợp lệ' };

  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: 'Bạn không sở hữu ô này' };
  if (!prop.mortgaged) return { ok: false, reason: 'Ô này chưa thế chấp' };

  const cost = getUnmortgageCost(tileIndex);
  const player = getPlayerById(state, playerId);
  if (!player || player.money < cost) {
    return { ok: false, reason: 'Không đủ tiền để chuộc lại' };
  }
  return { ok: true };
}

export function getPlayerProperties(state: GameState, playerId: string): number[] {
  return Object.entries(state.properties)
    .filter(([, prop]) => prop.ownerId === playerId)
    .map(([idx]) => Number(idx))
    .sort((a, b) => a - b);
}

export function calculateLiquidationValue(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player) return 0;
  let total = Math.max(0, player.money);

  for (const idx of getPlayerProperties(state, playerId)) {
    const tile = BOARD_TILES[idx];
    const prop = state.properties[idx];
    if (!isOwnableTile(tile) || !prop) continue;
    if (!prop.mortgaged) total += tile.mortgage;
    if (tile.type === 'property' && prop.houses > 0) {
      total += prop.houses * Math.floor(tile.houseCost / 2);
    }
  }
  return total;
}

export function calculateNetWorth(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.money;
  for (const idx of getPlayerProperties(state, playerId)) {
    const tile = BOARD_TILES[idx];
    const prop = state.properties[idx];
    if (!isOwnableTile(tile) || !prop) continue;
    total += prop.mortgaged ? tile.mortgage : tile.price;
    if (tile.type === 'property' && prop.houses > 0) {
      total += prop.houses * tile.houseCost;
    }
  }
  return total;
}

export function calculateRepairsCost(
  state: GameState,
  playerId: string,
  perHouse: number,
  perHotel: number
): number {
  let cost = 0;
  for (const idx of getPlayerProperties(state, playerId)) {
    const prop = state.properties[idx];
    if (!prop) continue;
    if (prop.houses === 5) cost += perHotel;
    else if (prop.houses > 0) cost += prop.houses * perHouse;
  }
  return cost;
}

export function getNearestTileFrom(position: number, targets: number[]): number {
  for (const t of targets) {
    if (t > position) return t;
  }
  return targets[0];
}

export function isPropertyTradeable(state: GameState, tileIndex: number): boolean {
  const tile = BOARD_TILES[tileIndex];
  if (!isOwnableTile(tile)) return false;
  if (tile.type === 'property' && groupHasHouses(state, tile.color)) return false;
  return true;
}

export function validateTradeOffer(
  state: GameState,
  offer: Omit<TradeOffer, 'id' | 'status'>
): { ok: boolean; reason?: string } {
  const from = getPlayerById(state, offer.fromPlayerId);
  const to = getPlayerById(state, offer.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt || from.id === to.id) {
    return { ok: false, reason: 'Người giao dịch không hợp lệ' };
  }
  if (offer.give.cash < 0 || offer.receive.cash < 0) {
    return { ok: false, reason: 'Số tiền không hợp lệ' };
  }
  if (offer.give.cash > from.money) {
    return { ok: false, reason: `${from.name} không đủ tiền mặt` };
  }
  if (offer.receive.cash > to.money) {
    return { ok: false, reason: `${to.name} không đủ tiền mặt` };
  }
  if (offer.give.jailCards > from.jailFreeCards || offer.receive.jailCards > to.jailFreeCards) {
    return { ok: false, reason: 'Số thẻ Thoát Tù không đủ' };
  }
  const hasAnything =
    offer.give.cash > 0 ||
    offer.receive.cash > 0 ||
    offer.give.properties.length > 0 ||
    offer.receive.properties.length > 0 ||
    offer.give.jailCards > 0 ||
    offer.receive.jailCards > 0;
  if (!hasAnything) {
    return { ok: false, reason: 'Hãy chọn ít nhất 1 tài sản hoặc số tiền để trao đổi' };
  }

  for (const idx of offer.give.properties) {
    if (state.properties[idx]?.ownerId !== from.id) {
      return { ok: false, reason: 'Tài sản trao đổi không thuộc quyền sở hữu' };
    }
    if (!isPropertyTradeable(state, idx)) {
      return { ok: false, reason: 'Phải bán hết nhà trên nhóm màu trước khi giao dịch' };
    }
  }
  for (const idx of offer.receive.properties) {
    if (state.properties[idx]?.ownerId !== to.id) {
      return { ok: false, reason: 'Tài sản yêu cầu không thuộc quyền sở hữu đối phương' };
    }
    if (!isPropertyTradeable(state, idx)) {
      return { ok: false, reason: 'Đối phương cần bán hết nhà trên nhóm màu trước' };
    }
  }

  return { ok: true };
}

export function getPropertyTilesInGroup(color: ColorGroup): PropertyTile[] {
  return GROUP_TILES[color].map((idx) => BOARD_TILES[idx] as PropertyTile);
}
