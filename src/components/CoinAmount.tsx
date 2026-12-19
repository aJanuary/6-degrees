export function CoinIcon() {
  return (
    <svg className="coin" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" />
      <path d="M8 5v6" />
    </svg>
  );
}

interface Props {
  coins: number;
  spent?: boolean;
  className?: string;
}

/** An amount shown on its own. Sentences say "coins" instead. */
export function CoinAmount({ coins, spent = false, className = '' }: Props) {
  return (
    <span className={`amount ${className}`}>
      {spent && '−'}
      {coins}
      <span className="visually-hidden"> {coins === 1 ? 'coin' : 'coins'}</span>
      <CoinIcon />
    </span>
  );
}
