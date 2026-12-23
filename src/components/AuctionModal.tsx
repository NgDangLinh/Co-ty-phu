import { BOARD_TILES, isOwnableTile } from '../data/board';
import { GROUP_COLORS, type GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface AuctionModalProps {
  state: GameState;
  humanPlayerId: string;
  onBid: (playerId: string, amount: number) => void;
  onPass: (playerId: string) => void;
}

export function AuctionModal({ state, humanPlayerId, onBid, onPass }: AuctionModalProps) {
  const auction = state.auction;
  if (!auction) return null;

  const tile = BOARD_TILES[auction.tileIndex];
  const currentBidderId = auction.activeParticipantIds[auction.currentBidderIndex];
  const currentBidder = state.players.find((p) => p.id === currentBidderId);
  const highestBidder = auction.highestBidderId
    ? state.players.find((p) => p.id === auction.highestBidderId)
    : undefined;
  const isHumanTurn = currentBidderId === humanPlayerId;
  const human = state.players.find((p) => p.id === humanPlayerId);
  const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h2>🔨 Đấu Giá Bất Động Sản</h2>
        </div>

        <div
          className="deed-banner"
          style={{
            background:
              tile.type === 'property' ? GROUP_COLORS[tile.color] : '#334155',
          }}
        >
          <h3>{tile.name}</h3>
          {isOwnableTile(tile) && (
            <div style={{ fontSize: 12, opacity: 0.9 }}>
              Giá gốc: {formatMoney(tile.price)}
            </div>
          )}
        </div>

        <div className="auction-bid-display">
          <div style={{ fontSize: 12, color: '#5b6d68', fontWeight: 600 }}>
            Giá cao nhất hiện tại
          </div>
          <div className="auction-amount">
            {auction.currentBid === 0 ? 'Chưa có ai trả giá' : formatMoney(auction.currentBid)}
          </div>
          {highestBidder && (
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>
              Người dẫn đầu: {highestBidder.token.emoji} {highestBidder.name}
            </div>
          )}
        </div>

        <div className="auction-participants">
          {state.players
            .filter((p) => !p.bankrupt)
            .map((p) => {
              const inAuction = auction.activeParticipantIds.includes(p.id);
              const isTurn = p.id === currentBidderId;
              return (
                <span
                  key={p.id}
                  className={`participant-chip ${isTurn ? 'active' : ''} ${
                    !inAuction ? 'out' : ''
                  }`}
                >
                  {p.token.emoji} {p.name}
                </span>
              );
            })}
        </div>

        {isHumanTurn && human ? (
          <>
            <div className="hint-text" style={{ textAlign: 'center', marginBottom: 8 }}>
              Đến lượt bạn trả giá! Tiền mặt của bạn: <b>{formatMoney(human.money)}</b>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={human.money < minBid}
                onClick={() => onBid(human.id, minBid)}
              >
                +{auction.currentBid === 0 ? '1Tr' : '1Tr'} ({formatMoney(minBid)})
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={human.money < auction.currentBid + 50}
                onClick={() => onBid(human.id, auction.currentBid + 50)}
              >
                +5Tr ({formatMoney(auction.currentBid + 50)})
              </button>
              <button
                type="button"
                className="btn btn-blue btn-sm"
                disabled={human.money < auction.currentBid + 100}
                onClick={() => onBid(human.id, auction.currentBid + 100)}
              >
                +10Tr ({formatMoney(auction.currentBid + 100)})
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => onPass(human.id)}
              >
                Bỏ lượt
              </button>
            </div>
          </>
        ) : (
          <p style={{ textAlign: 'center', fontSize: 13, color: '#4f645e', marginTop: 10 }}>
            Đang chờ {currentBidder?.token.emoji} {currentBidder?.name} trả giá...
          </p>
        )}
      </div>
    </div>
  );
}
