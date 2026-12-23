import { describe, expect, it } from 'vitest';
import { evaluateTradeOffer } from '../../ai/botEngine';
import {
  BANK_TOTAL_HOTELS,
  BANK_TOTAL_HOUSES,
  GO_SALARY,
  JAIL_BAIL,
  JAIL_POSITION,
  PLAYER_TOKENS,
  STARTING_MONEY,
  type GameState,
} from '../../types/game';
import { createInitialGameState, gameReducer } from '../reducer';
import {
  calculateRent,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  getUnmortgageCost,
} from '../rules';

function makeTestGame(): GameState {
  return gameReducer(createInitialGameState(), {
    type: 'START_GAME',
    players: [
      { name: 'Bạn', isAI: false, aiDifficulty: 'medium', token: PLAYER_TOKENS[0] },
      { name: 'Bot 1', isAI: true, aiDifficulty: 'medium', token: PLAYER_TOKENS[1] },
      { name: 'Bot 2', isAI: true, aiDifficulty: 'hard', token: PLAYER_TOKENS[2] },
    ],
    options: { freeParkingJackpot: true, quickStart: false },
    seed: 42,
  });
}

describe('Monopoly VN Game Engine', () => {
  it('initializes players with starting cash and bank supply', () => {
    const s = makeTestGame();
    expect(s.phase).toBe('ROLL');
    expect(s.players).toHaveLength(3);
    expect(s.players[0].money).toBe(STARTING_MONEY);
    expect(s.bankHouses).toBe(BANK_TOTAL_HOUSES);
    expect(s.bankHotels).toBe(BANK_TOTAL_HOTELS);
  });

  it('collects GO salary when passing tile 0', () => {
    let s = makeTestGame();
    s = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, position: 38 } : p)),
    };
    s = gameReducer(s, { type: 'ROLL_DICE', forcedDice: [2, 3] });
    s = gameReducer(s, { type: 'FINISH_MOVE' });
    // 38 + 5 = 43 -> tile 3 (Bạc Liêu), passed GO
    expect(s.players[0].position).toBe(3);
    expect(s.players[0].money).toBe(STARTING_MONEY + GO_SALARY);
  });

  it('sends player to jail on 3 consecutive doubles', () => {
    let s = makeTestGame();
    s = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, doublesStreak: 2 } : p)),
    };
    s = gameReducer(s, { type: 'ROLL_DICE', forcedDice: [4, 4] });
    expect(s.players[0].inJail).toBe(true);
    expect(s.players[0].position).toBe(JAIL_POSITION);
    expect(s.phase).toBe('END_TURN');
  });

  it('supports paying bail to leave jail', () => {
    let s = makeTestGame();
    s = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, inJail: true, position: JAIL_POSITION } : p)),
    };
    s = gameReducer(s, { type: 'PAY_JAIL_BAIL' });
    expect(s.players[0].inJail).toBe(false);
    expect(s.players[0].money).toBe(STARTING_MONEY - JAIL_BAIL);
  });

  it('calculates rent accurately for monopoly, houses, railroads, and utilities', () => {
    let s = makeTestGame();
    // Player 1 owns both brown tiles (1: Cà Mau, 3: Bạc Liêu)
    s = {
      ...s,
      properties: {
        ...s.properties,
        1: { ownerId: 'p_2', houses: 0, mortgaged: false },
        3: { ownerId: 'p_2', houses: 0, mortgaged: false },
        5: { ownerId: 'p_2', houses: 0, mortgaged: false },
        15: { ownerId: 'p_2', houses: 0, mortgaged: false },
        12: { ownerId: 'p_2', houses: 0, mortgaged: false },
        28: { ownerId: 'p_2', houses: 0, mortgaged: false },
      },
    };
    // Monopoly doubles base rent (2 -> 4)
    expect(calculateRent(s, 1, 7)).toBe(4);
    // 2 railroads -> 50
    expect(calculateRent(s, 5, 7)).toBe(50);
    // Double railroad rent card -> 100
    expect(calculateRent(s, 5, 7, true)).toBe(100);
    // 2 utilities -> 10 * diceSum
    expect(calculateRent(s, 12, 8)).toBe(80);
  });

  it('enforces even-building and even-selling rules', () => {
    let s = makeTestGame();
    s = {
      ...s,
      properties: {
        ...s.properties,
        1: { ownerId: 'p_1', houses: 0, mortgaged: false },
        3: { ownerId: 'p_1', houses: 0, mortgaged: false },
      },
    };
    expect(canBuildHouse(s, 'p_1', 1).ok).toBe(true);
    s = gameReducer(s, { type: 'BUILD_HOUSE', tileIndex: 1, playerId: 'p_1' });
    expect(s.properties[1].houses).toBe(1);
    expect(s.bankHouses).toBe(BANK_TOTAL_HOUSES - 1);

    // Cannot build 2nd house on tile 1 before tile 3 has 1 house
    expect(canBuildHouse(s, 'p_1', 1).ok).toBe(false);
    expect(canBuildHouse(s, 'p_1', 3).ok).toBe(true);

    s = gameReducer(s, { type: 'BUILD_HOUSE', tileIndex: 3, playerId: 'p_1' });
    expect(canBuildHouse(s, 'p_1', 1).ok).toBe(true);

    // Selling works symmetrically
    expect(canSellHouse(s, 'p_1', 1).ok).toBe(true);
    s = gameReducer(s, { type: 'SELL_HOUSE', tileIndex: 1, playerId: 'p_1' });
    expect(s.properties[1].houses).toBe(0);
    expect(canSellHouse(s, 'p_1', 1).ok).toBe(false);
    expect(canSellHouse(s, 'p_1', 3).ok).toBe(true);
  });

  it('handles mortgage and unmortgage with 10% interest and blocks when built', () => {
    let s = makeTestGame();
    s = {
      ...s,
      properties: {
        ...s.properties,
        1: { ownerId: 'p_1', houses: 1, mortgaged: false },
        3: { ownerId: 'p_1', houses: 1, mortgaged: false },
      },
    };
    expect(canMortgage(s, 'p_1', 1).ok).toBe(false);

    s = gameReducer(s, { type: 'SELL_HOUSE', tileIndex: 1, playerId: 'p_1' });
    s = gameReducer(s, { type: 'SELL_HOUSE', tileIndex: 3, playerId: 'p_1' });
    const moneyBefore = s.players[0].money;
    s = gameReducer(s, { type: 'MORTGAGE_PROPERTY', tileIndex: 1, playerId: 'p_1' });
    expect(s.properties[1].mortgaged).toBe(true);
    expect(s.players[0].money).toBe(moneyBefore + 30);

    const unmortCost = getUnmortgageCost(1);
    expect(unmortCost).toBe(33);
    s = gameReducer(s, { type: 'UNMORTGAGE_PROPERTY', tileIndex: 1, playerId: 'p_1' });
    expect(s.properties[1].mortgaged).toBe(false);
    expect(s.players[0].money).toBe(moneyBefore + 30 - unmortCost);
  });

  it('runs a full auction round when declining to buy', () => {
    let s = makeTestGame();
    s = gameReducer(s, { type: 'ROLL_DICE', forcedDice: [1, 2] });
    s = gameReducer(s, { type: 'FINISH_MOVE' });
    // Landed on Bạc Liêu (3)
    expect(s.phase).toBe('RESOLVE_TILE');
    s = gameReducer(s, { type: 'DECLINE_PROPERTY' });
    expect(s.phase).toBe('AUCTION');

    s = gameReducer(s, { type: 'AUCTION_BID', playerId: 'p_1', amount: 40 });
    s = gameReducer(s, { type: 'AUCTION_PASS', playerId: 'p_2' });
    s = gameReducer(s, { type: 'AUCTION_PASS', playerId: 'p_3' });

    expect(s.phase).toBe('END_TURN');
    expect(s.properties[3].ownerId).toBe('p_1');
    expect(s.players[0].money).toBe(STARTING_MONEY - 40);
  });

  it('evaluates AI trade fairness correctly', () => {
    let s = makeTestGame();
    s = {
      ...s,
      properties: {
        ...s.properties,
        1: { ownerId: 'p_1', houses: 0, mortgaged: false }, // Cà Mau (60)
        3: { ownerId: 'p_2', houses: 0, mortgaged: false }, // Bạc Liêu (60)
      },
    };
    // Unfair trade: offering 10 cash for Bạc Liêu (60)
    expect(
      evaluateTradeOffer(s, {
        id: 't1',
        fromPlayerId: 'p_1',
        toPlayerId: 'p_2',
        give: { cash: 10, properties: [], jailCards: 0 },
        receive: { cash: 0, properties: [3], jailCards: 0 },
        status: 'pending',
      })
    ).toBe(false);

    // Generous trade: offering 300 cash for Bạc Liêu (60)
    expect(
      evaluateTradeOffer(s, {
        id: 't2',
        fromPlayerId: 'p_1',
        toPlayerId: 'p_2',
        give: { cash: 300, properties: [], jailCards: 0 },
        receive: { cash: 0, properties: [3], jailCards: 0 },
        status: 'pending',
      })
    ).toBe(true);
  });

  it('transfers assets to creditor on bankruptcy', () => {
    let s = makeTestGame();
    s = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, money: 5 } : p)),
      properties: {
        ...s.properties,
        39: { ownerId: 'p_2', houses: 0, mortgaged: false }, // Quận 1
        1: { ownerId: 'p_1', houses: 0, mortgaged: false },
      },
    };
    s = {
      ...s,
      debt: {
        debtorId: 'p_1',
        creditorId: 'p_2',
        amount: 50,
        reason: 'tiền thuê Quận 1',
        returnPhase: 'END_TURN',
      },
      phase: 'DEBT',
    };
    s = gameReducer(s, { type: 'DECLARE_BANKRUPTCY' });
    expect(s.players[0].bankrupt).toBe(true);
    expect(s.properties[1].ownerId).toBe('p_2');
    expect(s.players[1].money).toBe(STARTING_MONEY + 5);
  });
});
