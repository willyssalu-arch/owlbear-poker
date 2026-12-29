import { describeCard, type CardId } from "../state/deck";

interface CardProps {
  card: CardId;
  /** 传入时牌可以点选（GM 用来挑选要放回牌堆的牌） */
  onToggle?: () => void;
  selected?: boolean;
}

export function Card({ card, onToggle, selected = false }: CardProps) {
  const face = describeCard(card);
  const className = [
    "card",
    face.red ? "card-red" : "card-black",
    face.joker ? "card-joker" : "",
    selected ? "card-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span className="card-rank">{face.rank}</span>
      <span className="card-suit">{face.joker ? face.label : face.suit}</span>
    </>
  );

  if (onToggle) {
    return (
      <button
        type="button"
        className={className}
        title={face.label}
        aria-label={face.label}
        aria-pressed={selected}
        onClick={onToggle}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={className} title={face.label} aria-label={face.label}>
      {content}
    </div>
  );
}
