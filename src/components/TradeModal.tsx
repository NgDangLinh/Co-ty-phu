import { useState } from 'react';
import { BOARD_TILES } from '../data/board';
import { getPlayerProperties, isPropertyTradeable, validateTradeOffer } from '../engine/rules';
import { GROUP_COLORS, type GameState, type TradeOffer } from '../types/game';
import { formatMoney } from '../utils/format';

interface TradeModalProps {
  state: GameState;
  humanPlayerId: string;
  onPropose: (offer: Omit<TradeOffer, 'id' | 'status'>) => void;
  onClose: () => void;
}

export function TradeModal({ state, humanPlayerId, onPropose, onClose }: TradeModalProps) {
  const human = state.players.find((p) => p.id === humanPlayerId)!;
  const targets = state.players.filter((p) => !p.bankrupt && p.id !== humanPlayerId);
  const [targetId, setTargetId] = useState(targets[0]?.id ?? '');
  const [giveCash, setGiveCash] = useState(0);
  const [receiveCash, setReceiveCash] = useState(0);
  const [giveProps, setGiveProps] = useState<number[]>([]);
  const [receiveProps, setReceiveProps] = useState<number[]>([]);
  const [giveJail, setGiveJail] = useState(0);
  const [receiveJail, setReceiveJail] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const target = state.players.find((p) => p.id === targetId);
  const humanProps = getPlayerProperties(state, humanPlayerId).filter((idx) =>
    isPropertyTradeable(state, idx)
  );
  const targetProps = target
    ? getPlayerProperties(state, target.id).filter((idx) => isPropertyTradeable(state, idx))
    : [];

  const toggleProp = (list: number[], setList: (next: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const handleSubmit = () => {
    if (!target) return;
    const offer = {
      fromPlayerId: humanPlayerId,
      toPlayerId: target.id,
      give: { cash: Math.max(0, giveCash * 10), properties: giveProps, jailCards: giveJail },
      receive: {
        cash: Math.max(0, receiveCash * 10),
        properties: receiveProps,
        jailCards: receiveJail,
      },
    };
    const check = validateTradeOffer(state, offer);
    if (!check.ok) {
      setError(check.reason ?? 'Đề xuất không hợp lệ');
      return;
    }
    setError(null);
    onPropose(offer);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🤝 Giao dịch / Trao đổi tài sản</h2>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
            Chọn đối tác giao dịch:
          </label>
          <select
            className="setup-input"
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value);
              setReceiveProps([]);
              setReceiveJail(0);
            }}
          >
            {targets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.token.emoji} {p.name} ({formatMoney(p.money)})
              </option>
            ))}
          </select>
        </div>

        <div className="trade-grid">
          <div className="trade-col">
            <h4>Bạn đưa ({human.name})</h4>
            <label style={{ fontSize: 12 }}>
              Tiền mặt (đơn vị: Triệu ₫, tối đa {formatMoney(human.money)}):
              <input
                type="number"
                min={0}
                max={Math.floor(human.money / 10)}
                value={giveCash}
                onChange={(e) => setGiveCash(Number(e.target.value) || 0)}
                className="setup-input"
                style={{ marginTop: 4 }}
              />
            </label>
            {human.jailFreeCards > 0 && (
              <label style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={giveJail > 0}
                  onChange={(e) => setGiveJail(e.target.checked ? 1 : 0)}
                />{' '}
                Thẻ Thoát Tù
              </label>
            )}
            <div className="trade-prop-list">
              {humanProps.length === 0 ? (
                <span className="hint-text">Không có đất có thể giao dịch.</span>
              ) : (
                humanProps.map((idx) => {
                  const tile = BOARD_TILES[idx];
                  return (
                    <label key={idx} className="trade-prop-item">
                      <input
                        type="checkbox"
                        checked={giveProps.includes(idx)}
                        onChange={() => toggleProp(giveProps, setGiveProps, idx)}
                      />
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: tile.type === 'property' ? GROUP_COLORS[tile.color] : '#475569',
                        }}
                      />
                      <span>{tile.name}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="trade-col">
            <h4>Bạn muốn nhận ({target?.name})</h4>
            <label style={{ fontSize: 12 }}>
              Tiền mặt (đơn vị: Triệu ₫, tối đa {formatMoney(target?.money ?? 0)}):
              <input
                type="number"
                min={0}
                max={Math.floor((target?.money ?? 0) / 10)}
                value={receiveCash}
                onChange={(e) => setReceiveCash(Number(e.target.value) || 0)}
                className="setup-input"
                style={{ marginTop: 4 }}
              />
            </label>
            {(target?.jailFreeCards ?? 0) > 0 && (
              <label style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={receiveJail > 0}
                  onChange={(e) => setReceiveJail(e.target.checked ? 1 : 0)}
                />{' '}
                Thẻ Thoát Tù
              </label>
            )}
            <div className="trade-prop-list">
              {targetProps.length === 0 ? (
                <span className="hint-text">Đối phương không có đất có thể giao dịch.</span>
              ) : (
                targetProps.map((idx) => {
                  const tile = BOARD_TILES[idx];
                  return (
                    <label key={idx} className="trade-prop-item">
                      <input
                        type="checkbox"
                        checked={receiveProps.includes(idx)}
                        onChange={() => toggleProp(receiveProps, setReceiveProps, idx)}
                      />
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: tile.type === 'property' ? GROUP_COLORS[tile.color] : '#475569',
                        }}
                      />
                      <span>{tile.name}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn btn-emerald" onClick={handleSubmit}>
            Gửi đề xuất
          </button>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
}
