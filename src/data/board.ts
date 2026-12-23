import type { ColorGroup, OwnableTile, Tile } from '../types/game';

/**
 * 40 tiles representing Vietnam edition of Monopoly.
 * Internal money units match classic Monopoly (starting 1500, GO 200, prices 60-400).
 * Display multiplier is ×100,000₫ (1500 -> 150Tr, 60 -> 6Tr, 400 -> 40Tr).
 */
export const BOARD_TILES: Tile[] = [
  { index: 0, name: 'BẮT ĐẦU', shortName: 'GO', type: 'go' },
  {
    index: 1,
    name: 'Cà Mau',
    type: 'property',
    color: 'brown',
    price: 60,
    houseCost: 50,
    rent: [2, 10, 30, 90, 160, 250],
    mortgage: 30,
  },
  { index: 2, name: 'Khí Vận', type: 'community' },
  {
    index: 3,
    name: 'Bạc Liêu',
    type: 'property',
    color: 'brown',
    price: 60,
    houseCost: 50,
    rent: [4, 20, 60, 180, 320, 450],
    mortgage: 30,
  },
  { index: 4, name: 'Thuế Thu Nhập', shortName: 'Thuế TN', type: 'tax', amount: 200 },
  {
    index: 5,
    name: 'Ga Hà Nội',
    type: 'railroad',
    price: 200,
    mortgage: 100,
    rent: [25, 50, 100, 200],
  },
  {
    index: 6,
    name: 'Cần Thơ',
    type: 'property',
    color: 'lightBlue',
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
    mortgage: 50,
  },
  { index: 7, name: 'Cơ Hội', type: 'chance' },
  {
    index: 8,
    name: 'Buôn Ma Thuột',
    shortName: 'B.Ma Thuột',
    type: 'property',
    color: 'lightBlue',
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
    mortgage: 50,
  },
  {
    index: 9,
    name: 'Vinh',
    type: 'property',
    color: 'lightBlue',
    price: 120,
    houseCost: 50,
    rent: [8, 40, 100, 300, 450, 600],
    mortgage: 60,
  },
  { index: 10, name: 'Thăm Tù / Trong Tù', shortName: 'NHÀ TÙ', type: 'jail' },
  {
    index: 11,
    name: 'Phan Thiết',
    type: 'property',
    color: 'pink',
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
    mortgage: 70,
  },
  {
    index: 12,
    name: 'Điện Lực (EVN)',
    shortName: 'EVN',
    type: 'utility',
    price: 150,
    mortgage: 75,
  },
  {
    index: 13,
    name: 'Vũng Tàu',
    type: 'property',
    color: 'pink',
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
    mortgage: 70,
  },
  {
    index: 14,
    name: 'Huế',
    type: 'property',
    color: 'pink',
    price: 160,
    houseCost: 100,
    rent: [12, 60, 180, 500, 700, 900],
    mortgage: 80,
  },
  {
    index: 15,
    name: 'Ga Đà Nẵng',
    type: 'railroad',
    price: 200,
    mortgage: 100,
    rent: [25, 50, 100, 200],
  },
  {
    index: 16,
    name: 'Quy Nhơn',
    type: 'property',
    color: 'orange',
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
    mortgage: 90,
  },
  { index: 17, name: 'Khí Vận', type: 'community' },
  {
    index: 18,
    name: 'Nha Trang',
    type: 'property',
    color: 'orange',
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
    mortgage: 90,
  },
  {
    index: 19,
    name: 'Đà Lạt',
    type: 'property',
    color: 'orange',
    price: 200,
    houseCost: 100,
    rent: [16, 80, 220, 600, 800, 1000],
    mortgage: 100,
  },
  { index: 20, name: 'Bãi Đỗ Xe Miễn Phí', shortName: 'ĐỖ XE', type: 'freeParking' },
  {
    index: 21,
    name: 'Hội An',
    type: 'property',
    color: 'red',
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
    mortgage: 110,
  },
  { index: 22, name: 'Cơ Hội', type: 'chance' },
  {
    index: 23,
    name: 'Đà Nẵng',
    type: 'property',
    color: 'red',
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
    mortgage: 110,
  },
  {
    index: 24,
    name: 'Vịnh Hạ Long',
    shortName: 'Hạ Long',
    type: 'property',
    color: 'red',
    price: 240,
    houseCost: 150,
    rent: [20, 100, 300, 750, 925, 1100],
    mortgage: 120,
  },
  {
    index: 25,
    name: 'Ga Sài Gòn',
    type: 'railroad',
    price: 200,
    mortgage: 100,
    rent: [25, 50, 100, 200],
  },
  {
    index: 26,
    name: 'Hải Phòng',
    type: 'property',
    color: 'yellow',
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
    mortgage: 130,
  },
  {
    index: 27,
    name: 'Ninh Bình',
    type: 'property',
    color: 'yellow',
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
    mortgage: 130,
  },
  {
    index: 28,
    name: 'Cấp Nước',
    type: 'utility',
    price: 150,
    mortgage: 75,
  },
  {
    index: 29,
    name: 'Phú Quốc',
    type: 'property',
    color: 'yellow',
    price: 280,
    houseCost: 150,
    rent: [24, 120, 360, 850, 1025, 1200],
    mortgage: 140,
  },
  { index: 30, name: 'Đi Vào Tù', shortName: 'VÀO TÙ', type: 'goToJail' },
  {
    index: 31,
    name: 'Ba Đình',
    type: 'property',
    color: 'green',
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
    mortgage: 150,
  },
  {
    index: 32,
    name: 'Tây Hồ',
    type: 'property',
    color: 'green',
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
    mortgage: 150,
  },
  { index: 33, name: 'Khí Vận', type: 'community' },
  {
    index: 34,
    name: 'Thủ Thiêm',
    type: 'property',
    color: 'green',
    price: 320,
    houseCost: 200,
    rent: [28, 150, 450, 1000, 1200, 1400],
    mortgage: 160,
  },
  {
    index: 35,
    name: 'Cảng Hải Phòng',
    shortName: 'Cảng HP',
    type: 'railroad',
    price: 200,
    mortgage: 100,
    rent: [25, 50, 100, 200],
  },
  { index: 36, name: 'Cơ Hội', type: 'chance' },
  {
    index: 37,
    name: 'Hồ Hoàn Kiếm',
    shortName: 'Hoàn Kiếm',
    type: 'property',
    color: 'darkBlue',
    price: 350,
    houseCost: 200,
    rent: [35, 175, 500, 1100, 1300, 1500],
    mortgage: 175,
  },
  { index: 38, name: 'Thuế Xa Xỉ', shortName: 'Thuế XX', type: 'tax', amount: 100 },
  {
    index: 39,
    name: 'Quận 1',
    type: 'property',
    color: 'darkBlue',
    price: 400,
    houseCost: 200,
    rent: [50, 200, 600, 1400, 1700, 2000],
    mortgage: 200,
  },
];

export const GROUP_TILES: Record<ColorGroup, number[]> = {
  brown: [1, 3],
  lightBlue: [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  darkBlue: [37, 39],
};

export const RAILROAD_TILES = [5, 15, 25, 35];
export const UTILITY_TILES = [12, 28];

export function isOwnableTile(tile: Tile): tile is OwnableTile {
  return tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility';
}

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';

export interface GridCoord {
  /** 1-indexed CSS Grid row (1..11) */
  row: number;
  /** 1-indexed CSS Grid column (1..11) */
  col: number;
  side: TileSide;
}

/** Map board index 0..39 to CSS Grid 11x11 coordinates (clockwise from bottom-right GO). */
export function getTileGridCoord(index: number): GridCoord {
  if (index === 0) return { row: 11, col: 11, side: 'corner' };
  if (index > 0 && index < 10) return { row: 11, col: 11 - index, side: 'bottom' };
  if (index === 10) return { row: 11, col: 1, side: 'corner' };
  if (index > 10 && index < 20) return { row: 11 - (index - 10), col: 1, side: 'left' };
  if (index === 20) return { row: 1, col: 1, side: 'corner' };
  if (index > 20 && index < 30) return { row: 1, col: 1 + (index - 20), side: 'top' };
  if (index === 30) return { row: 1, col: 11, side: 'corner' };
  return { row: 1 + (index - 30), col: 11, side: 'right' };
}
