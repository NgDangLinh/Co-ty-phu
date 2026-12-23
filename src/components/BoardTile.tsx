import { getTileGridCoord, isOwnableTile } from '../data/board';
import { GROUP_COLORS, type Player, type PropertyState, type Tile } from '../types/game';
import { formatMoney } from '../utils/format';

interface BoardTileProps {
  tile: Tile;
  propertyState?: PropertyState;
  owner?: Player;
  playersHere: Player[];
  currentPlayerId?: string;
  isMoving?: boolean;
  showRipple?: boolean;
  isHighlighted?: boolean;
  onClick: () => void;
  onHover?: () => void;
  onLeave?: () => void;
}

function getTileIcon(tile: Tile): string {
  switch (tile.type) {
    case 'go':
      return '🏁';
    case 'jail':
      return '⛓️';
    case 'freeParking':
      return '🅿️';
    case 'goToJail':
      return '🚓';
    case 'chance':
      return '❓';
    case 'community':
      return '🎁';
    case 'railroad':
      return tile.name.includes('Cảng') ? '🚢' : '🚄';
    case 'utility':
      return tile.name.includes('Điện') ? '⚡' : '💧';
    case 'tax':
      return '💸';
    default:
      return '';
  }
}

export function BoardTile({
  tile,
  propertyState,
  owner,
  playersHere,
  currentPlayerId,
  isMoving,
  showRipple,
  isHighlighted,
  onClick,
  onHover,
  onLeave,
}: BoardTileProps) {
  const { row, col, side } = getTileGridCoord(tile.index);
  const icon = getTileIcon(tile);
  const isCorner = side === 'corner';
  const bandColor = tile.type === 'property' ? GROUP_COLORS[tile.color] : undefined;
  const houses = propertyState?.houses ?? 0;
  const ownedStyle =
    owner && !propertyState?.mortgaged
      ? ({
          '--owner-color': owner.token.color,
          '--owner-tint': `${owner.token.color}16`,
        } as React.CSSProperties)
      : undefined;

  return (
    <div
      className={`tile tile-${side} ${isCorner ? 'tile-corner' : ''} ${
        isHighlighted ? 'active-target' : ''
      } ${propertyState?.mortgaged ? 'mortgaged' : ''} ${
        owner && !propertyState?.mortgaged ? 'bt-owned' : ''
      }`}
      style={{ gridRow: row, gridColumn: col, ...ownedStyle }}
      onClick={onClick}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      title={`${tile.name}${isOwnableTile(tile) ? ` — ${formatMoney(tile.price)}` : ''}`}
    >
      {!isCorner && bandColor && (
        <div className="tile-band" style={{ background: bandColor }}>
          {houses === 5 ? (
            <span className="hotel-pip" title="Khách sạn" />
          ) : (
            Array.from({ length: houses }).map((_, i) => (
              <span key={i} className="house-pip" title={`Nhà ${i + 1}`} />
            ))
          )}
        </div>
      )}

      <div className="tile-body">
        {isCorner ? (
          <>
            <span className="tile-icon">{icon}</span>
            <span className="tile-name">{tile.shortName ?? tile.name}</span>
            {tile.type === 'go' && (
              <span className="tile-price" style={{ color: '#b91c1c' }}>
                +20Tr
              </span>
            )}
          </>
        ) : (
          <>
            <span className="tile-name">{tile.shortName ?? tile.name}</span>
            {icon && <span className="tile-icon">{icon}</span>}
            {isOwnableTile(tile) && <span className="tile-price">{formatMoney(tile.price)}</span>}
            {tile.type === 'tax' && <span className="tile-price">-{formatMoney(tile.amount)}</span>}
          </>
        )}
      </div>

      {owner && !propertyState?.mortgaged && (
        <span
          className="bt-owner-ribbon"
          style={{ background: owner.token.color }}
          title={`Chủ sở hữu: ${owner.name}`}
        />
      )}

      {propertyState?.mortgaged && <span className="mortgage-flag">THẾ CHẤP</span>}

      {showRipple && <span className="landing-ripple" />}

      {playersHere.length > 0 && (
        <div className="token-layer">
          {playersHere.map((p) => {
            const isCurr = p.id === currentPlayerId;
            return (
              <span
                key={p.id}
                className={`token-chip ${isCurr ? 'current' : ''} ${
                  isCurr && isMoving ? 'moving' : ''
                }`}
                style={{ background: p.token.color }}
                title={p.name}
              >
                {p.token.emoji}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
