import { useEffect, useState } from 'react';
import type { PendingCardState } from '../types/game';

interface CardModalProps {
  pending: PendingCardState;
  playerName: string;
  isHuman: boolean;
  onAck: () => void;
}

export function CardModal({ pending, playerName, isHuman, onAck }: CardModalProps) {
  const { card } = pending;
  const label = card.deck === 'chance' ? 'Cơ Hội' : 'Khí Vận';
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
    const id = window.requestAnimationFrame(() => {
      const timer = window.setTimeout(() => setFlipped(true), 90);
      return () => window.clearTimeout(timer);
    });
    return () => window.cancelAnimationFrame(id);
  }, [card.id]);

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="card-flip-scene">
          <div className={`card-flip-inner ${flipped ? 'flipped' : ''}`}>
            <div className={`card-flip-face card-flip-back ${card.deck}`}>
              <div style={{ fontSize: 40 }}>{card.deck === 'chance' ? '❓' : '🎁'}</div>
              <div style={{ fontSize: 16 }}>{label.toUpperCase()}</div>
            </div>

            <div className="card-flip-face card-flip-front">
              <div className={`chance-card-box ${card.deck}`}>
                <div style={{ fontSize: 32 }}>{card.deck === 'chance' ? '❓' : '🎁'}</div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    opacity: 0.9,
                  }}
                >
                  Thẻ {label} · {playerName}
                </div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onAck}>
            {isHuman ? 'Xác nhận & Tiếp tục' : 'Đang áp dụng...'}
          </button>
        </div>
      </div>
    </div>
  );
}
