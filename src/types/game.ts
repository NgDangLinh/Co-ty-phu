export type ColorGroup =
  | 'brown'
  | 'lightBlue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkBlue';

export type TileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'community'
  | 'jail'
  | 'freeParking'
  | 'goToJail';

export interface BaseTile {
  index: number;
  name: string;
  shortName?: string;
  type: TileType;
}

export interface PropertyTile extends BaseTile {
  type: 'property';
  color: ColorGroup;
  price: number;
  houseCost: number;
  /** Rent array: [base, 1 house, 2 houses, 3 houses, 4 houses, hotel] */
  rent: [number, number, number, number, number, number];
  mortgage: number;
}

export interface RailroadTile extends BaseTile {
  type: 'railroad';
  price: number;
  mortgage: number;
  /** Rent by count owned: [1, 2, 3, 4] */
  rent: [number, number, number, number];
}

export interface UtilityTile extends BaseTile {
  type: 'utility';
  price: number;
  mortgage: number;
}

export interface TaxTile extends BaseTile {
  type: 'tax';
  amount: number;
}

export interface SpecialTile extends BaseTile {
  type: 'go' | 'chance' | 'community' | 'jail' | 'freeParking' | 'goToJail';
}

export type Tile = PropertyTile | RailroadTile | UtilityTile | TaxTile | SpecialTile;

export type OwnableTile = PropertyTile | RailroadTile | UtilityTile;

export interface PropertyState {
  ownerId: string | null;
  /** 0-4 houses, 5 = hotel */
  houses: number;
  mortgaged: boolean;
}

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export interface PlayerToken {
  id: string;
  emoji: string;
  label: string;
  color: string;
}

export interface Player {
  id: string;
  name: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  token: PlayerToken;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
  doublesStreak: number;
}

export type CardDeckType = 'chance' | 'community';

export type CardEffect =
  | { kind: 'money'; amount: number }
  | { kind: 'moveTo'; position: number; collectGo?: boolean }
  | { kind: 'moveRelative'; delta: number }
  | { kind: 'nearestRailroad'; doubleRent?: boolean }
  | { kind: 'nearestUtility' }
  | { kind: 'goToJail' }
  | { kind: 'jailFree' }
  | { kind: 'repairs'; perHouse: number; perHotel: number }
  | { kind: 'payEachPlayer'; amount: number }
  | { kind: 'collectFromEachPlayer'; amount: number };

export interface Card {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  effect: CardEffect;
}

export type TurnPhase =
  | 'SETUP'
  | 'ROLL'
  | 'MOVING'
  | 'RESOLVE_TILE'
  | 'CARD'
  | 'AUCTION'
  | 'DEBT'
  | 'END_TURN'
  | 'GAME_OVER';

export interface AuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  activeParticipantIds: string[];
  currentBidderIndex: number;
  roundCount: number;
}

export interface TradeSide {
  cash: number;
  properties: number[];
  jailCards: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  give: TradeSide;
  receive: TradeSide;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
}

export interface DebtState {
  debtorId: string;
  creditorId: string | null; // null = bank
  amount: number;
  reason: string;
  /** Where to go after paying off the debt */
  returnPhase: 'END_TURN' | 'ROLL';
}

export interface PendingCardState {
  card: Card;
  playerId: string;
}

export interface GameLogEntry {
  id: number;
  turn: number;
  text: string;
  kind: 'info' | 'money' | 'buy' | 'rent' | 'card' | 'jail' | 'auction' | 'trade' | 'build' | 'bankrupt' | 'system';
  playerColor?: string;
}

export interface GameOptions {
  freeParkingJackpot: boolean;
  quickStart: boolean;
}

export interface GameState {
  phase: TurnPhase;
  turnNumber: number;
  players: Player[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  bankHouses: number;
  bankHotels: number;
  freeParkingPool: number;
  dice: [number, number];
  diceRolled: boolean;
  lastMoveDoubles: boolean;
  pendingSteps: number;
  chanceDeck: string[];
  communityDeck: string[];
  chanceDiscard: string[];
  communityDiscard: string[];
  pendingTileIndex: number | null;
  pendingCard: PendingCardState | null;
  auction: AuctionState | null;
  debt: DebtState | null;
  pendingTrade: TradeOffer | null;
  logs: GameLogEntry[];
  nextLogId: number;
  winnerId: string | null;
  options: GameOptions;
  lastToast: { id: number; text: string; kind: GameLogEntry['kind'] } | null;
}

export interface PlayerSetupConfig {
  name: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  token: PlayerToken;
}

export type GameAction =
  | { type: 'START_GAME'; players: PlayerSetupConfig[]; options: GameOptions; seed?: number }
  | { type: 'ROLL_DICE'; forcedDice?: [number, number] }
  | { type: 'STEP_MOVE' }
  | { type: 'FINISH_MOVE' }
  | { type: 'PAY_JAIL_BAIL' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'BUY_PROPERTY' }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'AUCTION_BID'; playerId: string; amount: number }
  | { type: 'AUCTION_PASS'; playerId: string }
  | { type: 'ACK_CARD' }
  | { type: 'BUILD_HOUSE'; tileIndex: number; playerId?: string }
  | { type: 'SELL_HOUSE'; tileIndex: number; playerId?: string }
  | { type: 'MORTGAGE_PROPERTY'; tileIndex: number; playerId?: string }
  | { type: 'UNMORTGAGE_PROPERTY'; tileIndex: number; playerId?: string }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'status'> }
  | { type: 'ACCEPT_TRADE' }
  | { type: 'REJECT_TRADE' }
  | { type: 'CANCEL_TRADE' }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' }
  | { type: 'LOAD_GAME'; state: GameState }
  | { type: 'RESET_GAME' };

export const GROUP_LABELS: Record<ColorGroup, string> = {
  brown: 'Nâu',
  lightBlue: 'Xanh nhạt',
  pink: 'Hồng',
  orange: 'Cam',
  red: 'Đỏ',
  yellow: 'Vàng',
  green: 'Xanh lá',
  darkBlue: 'Xanh đậm',
};

export const GROUP_COLORS: Record<ColorGroup, string> = {
  brown: '#8D5524',
  lightBlue: '#56B4E9',
  pink: '#D9468F',
  orange: '#F28522',
  red: '#DC3545',
  yellow: '#EAB308',
  green: '#1F9D55',
  darkBlue: '#1D4ED8',
};

export const PLAYER_TOKENS: PlayerToken[] = [
  { id: 'nonla', emoji: '👒', label: 'Nón lá', color: '#E11D48' },
  { id: 'car', emoji: '🚗', label: 'Xe hơi', color: '#2563EB' },
  { id: 'ship', emoji: '⛵', label: 'Thuyền', color: '#059669' },
  { id: 'train', emoji: '🚄', label: 'Tàu hỏa', color: '#D97706' },
  { id: 'plane', emoji: '✈️', label: 'Máy bay', color: '#7C3AED' },
  { id: 'trophy', emoji: '🏆', label: 'Cúp vàng', color: '#0891B2' },
];

export const BANK_TOTAL_HOUSES = 32;
export const BANK_TOTAL_HOTELS = 12;
export const STARTING_MONEY = 1500;
export const GO_SALARY = 200;
export const JAIL_BAIL = 50;
export const JAIL_POSITION = 10;
