/** Big amount; only the characters that change re-mount and tick (keyed from the right so digits stay aligned). */
export function AmountFigure({ text }: { text: string }) {
  return (
    <p className="summary-amount">
      <span className="sr-only">{text}</span>
      {[...text].map((ch, i) => (
        <span key={`${text.length - i}:${ch}`} className="tick" aria-hidden="true">
          {ch}
        </span>
      ))}
    </p>
  );
}
