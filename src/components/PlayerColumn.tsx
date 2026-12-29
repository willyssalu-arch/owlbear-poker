import type { CardId } from "../state/deck";
import type { Member } from "../state/useParty";
import { Card } from "./Card";

interface PlayerColumnProps {
  member: Member;
  cards: CardId[];
  isSelf: boolean;
  online: boolean;
  /** 被选中的牌 */
  selected: CardId[];
  /** 传入时栏内的牌可以点选 */
  onToggle?: (card: CardId) => void;
}

export function PlayerColumn({
  member,
  cards,
  isSelf,
  online,
  selected,
  onToggle,
}: PlayerColumnProps) {
  return (
    <section className={online ? "column" : "column column-offline"}>
      <header className="column-header">
        <span className="column-dot" style={{ background: member.color }} />
        <span className="column-name">{member.name}</span>
        {member.role === "GM" && <span className="badge badge-gm">GM</span>}
        {isSelf && <span className="badge">我</span>}
        {!online && <span className="badge">离线</span>}
        <span className="column-count">{cards.length} 张</span>
      </header>
      {cards.length > 0 ? (
        <div className="column-cards">
          {cards.map((card) => (
            <Card
              key={card}
              card={card}
              selected={selected.includes(card)}
              onToggle={onToggle ? () => onToggle(card) : undefined}
            />
          ))}
        </div>
      ) : (
        <p className="column-empty">还没有牌</p>
      )}
    </section>
  );
}
