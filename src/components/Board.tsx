import { BOARD_TILES } from '../data/board';
import { getCurrentPlayer } from '../engine/rules';
import type { GameState } from '../types/game';
import { formatMoney } from '../utils/format';
import { BoardTile } from './BoardTile';
import { DiceView } from './DiceView';

interface BoardProps {
  state: GameState;
  diceRolling: boolean;
  onTileClick: (tileIndex: number) => void;
}

export function Board({ state, diceRolling, onTileClick }: BoardProps) {
  const currentPlayer = getCurrentPlayer(state);
  const activePlayers = state.players.filter((p) => !p.bankrupt);
  const isMoving = state.phase === 'MOVING';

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
            />
          );
        })}

        <div className="board-center">
          <div className="center-emblem">
            <div className="center-title">CỜ TỶ PHÚ</div>
            <div className="center-subtitle">Phiên bản Việt Nam</div>
          </div>

          <div className="center-decks">
            <div className="deck-card deck-chance">
              <div style={{ fontSize: 18 }}>❓</div>
              CƠ HỘI ({state.chanceDeck.length})
            </div>
            <div className="deck-card deck-community">
              <div style={{ fontSize: 18 }}>🎁</div>
              KHÍ VẬN ({state.communityDeck.length})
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

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {state.lastToast && (
              <div className="center-status">{state.lastToast.text}</div>
            )}
            <div className="bank-supply" style={{ justifyContent: 'center' }}>
              <span>🏠 Nhà còn: {state.bankHouses}</span>
              <span>🏨 Khách sạn còn: {state.bankHotels}</span>
              <span>🔁 Vòng {state.turnNumber}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
