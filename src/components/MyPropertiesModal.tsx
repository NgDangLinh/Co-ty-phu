import { BOARD_TILES, isOwnableTile } from '../data/board';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getPlayerProperties,
  getUnmortgageCost,
  ownsFullGroup,
} from '../engine/rules';
import { GROUP_COLORS, GROUP_LABELS, type GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface MyPropertiesModalProps {
  state: GameState;
  humanPlayerId: string;
  onBuild: (tileIndex: number) => void;
  onSell: (tileIndex: number) => void;
  onMortgage: (tileIndex: number) => void;
  onUnmortgage: (tileIndex: number) => void;
  onInspect: (tileIndex: number) => void;
  onClose: () => void;
}

export function MyPropertiesModal({
  state,
  humanPlayerId,
  onBuild,
  onSell,
  onMortgage,
  onUnmortgage,
  onInspect,
  onClose,
}: MyPropertiesModalProps) {
  const owned = getPlayerProperties(state, humanPlayerId);
  const human = state.players.find((p) => p.id === humanPlayerId);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🏘️ Bất động sản của bạn ({owned.length})</h2>
          <span style={{ fontWeight: 800, color: '#059669' }}>
            {human ? formatMoney(human.money) : ''}
          </span>
        </div>

        {owned.length === 0 ? (
          <p className="hint-text">Bạn chưa sở hữu bất động sản nào. Hãy tung xúc xắc và mua đất!</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}>
            {owned.map((idx) => {
              const tile = BOARD_TILES[idx];
              if (!isOwnableTile(tile)) return null;
              const prop = state.properties[idx];
              const isMono = tile.type === 'property' && ownsFullGroup(state, humanPlayerId, tile.color);
              const buildCheck = canBuildHouse(state, humanPlayerId, idx);
              const sellCheck = canSellHouse(state, humanPlayerId, idx);
              const mortCheck = canMortgage(state, humanPlayerId, idx);
              const unmortCheck = canUnmortgage(state, humanPlayerId, idx);

              const badgeColor =
                tile.type === 'property'
                  ? GROUP_COLORS[tile.color]
                  : tile.type === 'railroad'
                  ? '#334155'
                  : '#0284c7';

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: '#f0eadc',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      width: 14,
                      height: 28,
                      borderRadius: 4,
                      background: badgeColor,
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 130, cursor: 'pointer' }} onClick={() => onInspect(idx)}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {tile.name}{' '}
                      {isMono && (
                        <span
                          className="badge"
                          style={{ background: '#16a34a', color: '#fff', fontSize: 9 }}
                        >
                          ĐỦ BỘ
                        </span>
                      )}
                      {prop.mortgaged && (
                        <span
                          className="badge"
                          style={{ background: '#be123c', color: '#fff', fontSize: 9 }}
                        >
                          THẾ CHẤP
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#4f645e' }}>
                      {tile.type === 'property' ? GROUP_LABELS[tile.color] : tile.type === 'railroad' ? 'Ga/Cảng' : 'Tiện ích'} ·{' '}
                      {prop.houses === 5 ? '1 Khách sạn' : prop.houses > 0 ? `${prop.houses} nhà` : 'Đất trống'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {tile.type === 'property' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          disabled={!buildCheck.ok}
                          onClick={() => onBuild(idx)}
                          title={buildCheck.reason}
                        >
                          +Nhà
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!sellCheck.ok}
                          onClick={() => onSell(idx)}
                          title={sellCheck.reason}
                        >
                          -Nhà
                        </button>
                      </>
                    )}
                    {prop.mortgaged ? (
                      <button
                        type="button"
                        className="btn btn-blue btn-sm"
                        disabled={!unmortCheck.ok}
                        onClick={() => onUnmortgage(idx)}
                      >
                        Chuộc ({formatMoney(getUnmortgageCost(idx))})
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={!mortCheck.ok}
                        onClick={() => onMortgage(idx)}
                      >
                        Thế chấp
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
