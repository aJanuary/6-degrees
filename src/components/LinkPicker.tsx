import { useId, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import type { Dataset, NodeId } from '../game/dataset';
import { MIN_QUERY_LENGTH, search } from '../game/search';
import { CoinAmount } from './CoinAmount';
import { LinkName } from './LinkName';

interface Props {
  dataset: Dataset;
  /** The link this one must connect to. */
  from: NodeId;
  inChain: readonly NodeId[];
  priceOf(id: NodeId): number;
  onPick(id: NodeId): void;
  inputRef: Ref<HTMLInputElement>;
  /** Shown beside the label. */
  action?: ReactNode;
}

export function LinkPicker({
  dataset,
  from,
  inChain,
  priceOf,
  onPick,
  inputRef,
  action,
}: Props) {
  const baseId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const { matches, tooShort, alreadyUsed } = search(
    dataset,
    dataset.neighbours(from),
    query,
    inChain,
  );
  const showList = open && matches.length > 0;
  const fromMovie = dataset.isMovie(from);

  let hint: ReactNode = null;
  if (open && query.trim() !== '' && matches.length === 0) {
    if (alreadyUsed !== undefined) {
      hint = `${dataset.name(alreadyUsed)} is already in this chain.`;
    } else if (tooShort) {
      hint = `Type at least ${MIN_QUERY_LENGTH} letters.`;
    } else if (fromMovie) {
      hint = 'No one in the cast matches that.';
    } else {
      hint = 'None of their movies match that.';
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!showList) {
        setOpen(true);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && showList) {
      event.preventDefault();
      onPick(matches[active]!);
    }
  }

  return (
    <div className="picker">
      <div className="picker-head">
        <label htmlFor={`${baseId}-input`}>
          {fromMovie ? 'Actor in ' : 'Movie with '}
          {fromMovie ? <cite>{dataset.name(from)}</cite> : dataset.name(from)}
        </label>
        {action}
      </div>
      <input
        id={`${baseId}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={`${baseId}-list`}
        aria-activedescendant={showList ? `${baseId}-${matches[active]}` : undefined}
        aria-describedby={`${baseId}-hint`}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <ul id={`${baseId}-list`} role="listbox" aria-label="Suggestions" hidden={!showList}>
        {matches.map((id, index) => (
          <li
            key={id}
            id={`${baseId}-${id}`}
            role="option"
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
            // Keeps focus in the input, whose blur would close the list
            // before the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(id)}
          >
            <LinkName dataset={dataset} id={id} />
            <Price coins={priceOf(id)} />
          </li>
        ))}
      </ul>
      <p id={`${baseId}-hint`} className="hint" role="status">
        {hint}
      </p>
    </div>
  );
}

export function Price({ coins }: { coins: number }) {
  return <CoinAmount coins={coins} className={coins > 1 ? 'raised' : ''} />;
}
