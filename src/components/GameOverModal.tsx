import { calculateNetWorth } from '../engine/rules';
import type { GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface GameOverModalProps {
  state: GameState;
  onRestart: () => void;
}

export function GameOverModal({ state, onRestart }: GameOverModalProps) {
  const ranked = [...state.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    return calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id);
  });

  const winner = ranked[0];

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 48 }}>🏆</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: '#b45309' }}>
            {winner?.name} Chiến Thắng!
          </h2>
          <p style={{ fontSize: 13, color: '#4f645e', marginTop: 4 }}>
            Sau {state.turnNumber} vòng đấu sôi nổi
          </p>
        </div>

        <div>
          {ranked.map((p, idx) => (
            <div key={p.id} className="rank-row">
              <span className="rank-num">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`}</span>
              <span style={{ fontSize: 20 }}>{p.token.emoji}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: '#5b6d68' }}>
                  {p.bankrupt ? 'Phá sản' : `Tổng tài sản: ${formatMoney(calculateNetWorth(state, p.id))}`}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            🔄 Chơi ván mới
          </button>
        </div>
      </div>
    </div>
  );
}
