import { BOARD_TILES, isOwnableTile } from '../data/board';
import { canMortgage, canSellHouse, getPlayerProperties } from '../engine/rules';
import type { GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface DebtModalProps {
  state: GameState;
  humanPlayerId: string;
  onSellHouse: (tileIndex: number) => void;
  onMortgage: (tileIndex: number) => void;
  onPayDebt: () => void;
  onBankrupt: () => void;
}

export function DebtModal({
  state,
  humanPlayerId,
  onSellHouse,
  onMortgage,
  onPayDebt,
  onBankrupt,
}: DebtModalProps) {
  const debt = state.debt;
  if (!debt || debt.debtorId !== humanPlayerId) return null;

  const debtor = state.players.find((p) => p.id === debt.debtorId)!;
  const creditor = debt.creditorId
    ? state.players.find((p) => p.id === debt.creditorId)
    : undefined;
  const canPayNow = debtor.money >= debt.amount;
  const owned = getPlayerProperties(state, humanPlayerId);

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h2 style={{ color: '#be123c' }}>⚠️ Thiếu tiền thanh toán</h2>
        </div>

        <div
          style={{
            background: '#fee2e2',
            borderRadius: 10,
            padding: 12,
            marginBottom: 12,
            fontSize: 13,
          }}
        >
          <div>
            Khoản nợ: <b>{formatMoney(debt.amount)}</b> ({debt.reason})
          </div>
          <div>
            Trả cho: <b>{creditor ? creditor.name : 'Ngân hàng'}</b>
          </div>
          <div>
            Tiền mặt hiện có:{' '}
            <b style={{ color: canPayNow ? '#059669' : '#be123c' }}>
              {formatMoney(debtor.money)}
            </b>
          </div>
        </div>

        {!canPayNow && (
          <>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              Bán nhà hoặc thế chấp tài sản để gom tiền:
            </div>
            <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {owned.map((idx) => {
                const tile = BOARD_TILES[idx];
                if (!isOwnableTile(tile)) return null;
                const prop = state.properties[idx];
                const canSell = canSellHouse(state, humanPlayerId, idx).ok;
                const canMort = canMortgage(state, humanPlayerId, idx).ok;
                if (!canSell && !canMort) return null;

                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#f0eadc',
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>
                      {tile.name}
                      {prop.houses > 0 && ` (${prop.houses === 5 ? 'KS' : `${prop.houses} nhà`})`}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {canSell && tile.type === 'property' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onSellHouse(idx)}
                        >
                          Bán nhà (+{formatMoney(Math.floor(tile.houseCost / 2))})
                        </button>
                      )}
                      {canMort && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onMortgage(idx)}
                        >
                          Thế chấp (+{formatMoney(tile.mortgage)})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-emerald"
            disabled={!canPayNow}
            onClick={onPayDebt}
          >
            Thanh toán {formatMoney(debt.amount)}
          </button>
          <button type="button" className="btn btn-danger" onClick={onBankrupt}>
            Tuyên bố phá sản
          </button>
        </div>
      </div>
    </div>
  );
}
