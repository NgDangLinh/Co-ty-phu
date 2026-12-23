import { useState } from 'react';
import { BOARD_TILES, isOwnableTile } from '../data/board';
import { calculateRent, getCurrentPlayer } from '../engine/rules';
import { GROUP_COLORS, GROUP_LABELS, type GameState } from '../types/game';
import { formatMoney } from '../utils/format';
import { BoardTile } from './BoardTile';
import { DiceView } from './DiceView';

interface BoardProps {
  state: GameState;
  diceRolling: boolean;
  onTileClick: (tileIndex: number) => void;
}

export function Board({ state, diceRolling, onTileClick }: BoardProps) {
  const [hoveredTile, setHoveredTile] = useState<number | null>(null);
  const currentPlayer = getCurrentPlayer(state);
  const activePlayers = state.players.filter((p) => !p.bankrupt);
  const isMoving = state.phase === 'MOVING';

  const previewIndex =
    hoveredTile ?? state.pendingTileIndex ?? state.auction?.tileIndex ?? currentPlayer?.position ?? 0;
  const previewTile = BOARD_TILES[previewIndex];
  const previewProp = state.properties[previewIndex];
  const previewOwner = previewProp?.ownerId
    ? state.players.find((p) => p.id === previewProp.ownerId)
    : undefined;
  const previewSwatch =
    previewTile.type === 'property'
      ? GROUP_COLORS[previewTile.color]
      : previewTile.type === 'railroad'
      ? '#334155'
      : previewTile.type === 'utility'
      ? '#0284c7'
      : '#16a34a';
  const previewRent =
    isOwnableTile(previewTile) && previewOwner && !previewProp?.mortgaged
      ? calculateRent(state, previewIndex, state.dice[0] + state.dice[1])
      : null;

  return (
    <div className="board-wrapper">
      <div className="board-grid">
        {BOARD_TILES.map((tile) => {
          const prop = state.properties[tile.index];
          const owner = prop?.ownerId
            ? state.players.find((p) => p.id === prop.ownerId)
            : undefined;
          const playersHere = activePlayers.filter((p) => p.position === tile.index);
          const isHighlighted =
            state.pendingTileIndex === tile.index ||
            state.auction?.tileIndex === tile.index ||
            currentPlayer?.position === tile.index;
          const showRipple =
            !isMoving &&
            (state.pendingTileIndex === tile.index ||
              (state.phase === 'CARD' && currentPlayer?.position === tile.index));

          return (
            <BoardTile
              key={tile.index}
              tile={tile}
              propertyState={prop}
              owner={owner}
              playersHere={playersHere}
              currentPlayerId={currentPlayer?.id}
              isMoving={isMoving}
              showRipple={showRipple}
              isHighlighted={isHighlighted}
              onClick={() => onTileClick(tile.index)}
              onHover={() => setHoveredTile(tile.index)}
              onLeave={() => setHoveredTile((prev) => (prev === tile.index ? null : prev))}
            />
          );
        })}

        <div className="board-center">
          <div className="center-emblem">
            <div className="center-title">CỜ TỶ PHÚ</div>
            <div className="center-subtitle">Phiên bản Việt Nam</div>
          </div>

          <div className="bt-preview-card">
            <span className="bt-preview-swatch" style={{ background: previewSwatch }} />
            <div className="bt-preview-info">
              <div className="bt-preview-title">
                <span>{previewTile.name}</span>
                {isOwnableTile(previewTile) && (
                  <span style={{ color: '#059669' }}>{formatMoney(previewTile.price)}</span>
                )}
              </div>
              <div className="bt-preview-meta">
                <span>
                  {previewTile.type === 'property'
                    ? `Nhóm ${GROUP_LABELS[previewTile.color]}`
                    : previewTile.type === 'railroad'
                    ? 'Ga / Cảng'
                    : previewTile.type === 'utility'
                    ? 'Công ty tiện ích'
                    : previewTile.type === 'tax'
                    ? `Nộp thuế ${formatMoney(previewTile.amount)}`
                    : previewTile.type === 'go'
                    ? 'Qua/Dừng +20Tr'
                    : previewTile.type === 'chance'
                    ? 'Rút thẻ Cơ Hội'
                    : previewTile.type === 'community'
                    ? 'Rút thẻ Khí Vận'
                    : previewTile.type === 'jail'
                    ? 'Thăm / Trong Tù'
                    : previewTile.type === 'goToJail'
                    ? 'Đi thẳng vào Tù'
                    : 'Nghỉ miễn phí'}
                </span>
                {isOwnableTile(previewTile) && (
                  <span>
                    {previewOwner ? (
                      <>
                        Chủ:{' '}
                        <b style={{ color: previewOwner.token.color }}>
                          {previewOwner.token.emoji} {previewOwner.name}
                        </b>
                        {previewProp?.mortgaged
                          ? ' (Thế chấp)'
                          : previewRent !== null
                          ? ` · Thuê ${formatMoney(previewRent)}`
                          : ''}
                      </>
                    ) : (
                      'Chưa có chủ'
                    )}
                  </span>
                )}
                {previewTile.type === 'property' && previewProp && previewProp.houses > 0 && (
                  <span>
                    {previewProp.houses === 5
                      ? '🏨 Khách sạn'
                      : `🏠 ${previewProp.houses} nhà`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="center-dice-zone">
            <DiceView
              dice={state.dice}
              rolling={diceRolling}
              showDoublesBadge={state.diceRolled && state.lastMoveDoubles}
            />
            {state.options.freeParkingJackpot && (
              <div className="jackpot-badge">
                🅿️ Quỹ Bãi Đỗ Xe: {formatMoney(state.freeParkingPool)}
              </div>
            )}
          </div>

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 5 }}>
            {state.lastToast && <div className="center-status">{state.lastToast.text}</div>}
            <div className="bank-supply" style={{ justifyContent: 'center' }}>
              <span>🏠 Nhà: {state.bankHouses}</span>
              <span>🏨 KS: {state.bankHotels}</span>
              <span>🔁 Vòng {state.turnNumber}</span>
              <span>❓ {state.chanceDeck.length}</span>
              <span>🎁 {state.communityDeck.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
