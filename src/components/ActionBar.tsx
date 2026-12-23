import { BOARD_TILES, isOwnableTile } from '../data/board';
import { getCurrentPlayer } from '../engine/rules';
import { JAIL_BAIL, type GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface ActionBarProps {
  state: GameState;
  onRoll: () => void;
  onPayJailBail: () => void;
  onUseJailCard: () => void;
  onBuy: () => void;
  onDecline: () => void;
  onEndTurn: () => void;
  onOpenTrade: () => void;
  onOpenMyProps: () => void;
}

export function ActionBar({
  state,
  onRoll,
  onPayJailBail,
  onUseJailCard,
  onBuy,
  onDecline,
  onEndTurn,
  onOpenTrade,
  onOpenMyProps,
}: ActionBarProps) {
  const player = getCurrentPlayer(state);
  const isHumanTurn = player && !player.isAI && state.phase !== 'GAME_OVER';
  const pendingTile =
    state.pendingTileIndex !== null ? BOARD_TILES[state.pendingTileIndex] : null;

  return (
    <div className="bt-action-bar">
      {!isHumanTurn && state.phase !== 'GAME_OVER' && (
        <span style={{ fontSize: 13, fontWeight: 700, color: '#1b4461', padding: '0 6px' }}>
          🤖 {player?.name} đang đi...
        </span>
      )}

      {isHumanTurn && state.phase === 'ROLL' && (
        <>
          <button type="button" className="btn btn-primary bt-roll-btn" onClick={onRoll}>
            🎲{' '}
            {player.inJail
              ? 'TUNG (TÌM ĐÔI)'
              : state.lastMoveDoubles
              ? 'TUNG LẠI!'
              : 'TUNG XÚC XẮC'}
          </button>

          {player.inJail && (
            <>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={player.money < JAIL_BAIL}
                onClick={onPayJailBail}
              >
                Bảo lãnh {formatMoney(JAIL_BAIL)}
              </button>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={player.jailFreeCards <= 0}
                onClick={onUseJailCard}
              >
                Dùng thẻ ({player.jailFreeCards})
              </button>
            </>
          )}
        </>
      )}

      {isHumanTurn &&
        state.phase === 'RESOLVE_TILE' &&
        pendingTile &&
        isOwnableTile(pendingTile) && (
          <>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#163245', padding: '0 4px' }}>
              {pendingTile.name} ·{' '}
              <span style={{ color: '#059669' }}>{formatMoney(pendingTile.price)}</span>
            </span>
            <button
              type="button"
              className="btn btn-emerald"
              disabled={player.money < pendingTile.price}
              onClick={onBuy}
            >
              Mua đất
            </button>
            <button type="button" className="btn btn-danger" onClick={onDecline}>
              Đấu giá
            </button>
          </>
        )}

      {isHumanTurn && state.phase === 'END_TURN' && (
        <button type="button" className="btn btn-primary bt-roll-btn" onClick={onEndTurn}>
          Kết thúc lượt →
        </button>
      )}

      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={state.phase === 'GAME_OVER' || state.phase === 'AUCTION'}
        onClick={onOpenTrade}
      >
        🤝 Giao dịch
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenMyProps}>
        🏘️ Quản lý đất
      </button>
    </div>
  );
}
