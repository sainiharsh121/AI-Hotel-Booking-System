import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchHotels } from '../../lib/hotelSearch.js';
import './comparison.css';

const PLACEHOLDER = 'Search any Gurgaon hotel to compare with Rajmahal Residency...';
const EMPTY_COPY = 'No matching Gurgaon hotel found. Try another hotel name.';

// Google-Maps-style hotel search: ARIA combobox with a listbox of hotel names.
export default function HotelSearchBox({ onSelect, onClear, selectedName }) {
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-opt-${i}`;

  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const [query, setQuery] = useState(selectedName ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [prevSelected, setPrevSelected] = useState(selectedName);

  // Parent drives the text: a new name fills the input, null clears it.
  if (selectedName !== prevSelected) {
    setPrevSelected(selectedName);
    setQuery(selectedName ?? '');
    setActive(-1);
    if (selectedName) setOpen(false);
  }

  // Untouched text equal to the picked hotel's name means "browse": show every hotel.
  const browsing = Boolean(selectedName) && query === selectedName;
  const results = useMemo(() => searchHotels(browsing ? '' : query), [query, browsing]);
  const selectedIndex = browsing ? results.findIndex((h) => h.hotel_name === selectedName) : -1;
  const showList = open && results.length > 0;
  const showEmpty = open && results.length === 0;

  // Click or touch outside closes the list.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  // Keep the highlighted row visible inside the scrollable list.
  useEffect(() => {
    if (!showList || active < 0) return;
    const row = listRef.current?.children[active];
    if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
  }, [active, showList]);

  const choose = (hotel) => {
    setQuery(hotel.hotel_name);
    setOpen(false);
    setActive(-1);
    onSelect?.(hotel);
  };

  const handleChange = (event) => {
    setQuery(event.target.value);
    setOpen(true);
    setActive(0);
  };

  // Focus and click (an already focused input fires no focus event) both open the list.
  const openList = () => {
    if (open) return;
    setOpen(true);
    setActive(selectedIndex);
  };

  const handleKeyDown = (event) => {
    const count = results.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(selectedIndex >= 0 ? selectedIndex : 0);
        return;
      }
      if (count) setActive((i) => (i + 1 >= count ? 0 : i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(count - 1);
        return;
      }
      if (count) setActive((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (event.key === 'Enter') {
      if (showList && active >= 0 && results[active]) {
        event.preventDefault();
        choose(results[active]);
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  };

  // Tabbing away (focus leaving the whole widget) closes the list.
  const handleBlur = (event) => {
    if (!rootRef.current?.contains(event.relatedTarget)) setOpen(false);
  };

  const handleClear = () => {
    setQuery('');
    setActive(-1);
    setOpen(true);
    onClear?.();
    inputRef.current?.focus();
  };

  // Keeps focus in the input when a row or the X button is pressed.
  const keepFocus = (event) => event.preventDefault();

  return (
    <div className="hc-search" ref={rootRef} onBlur={handleBlur}>
      <label className="hc-sr-only" htmlFor={inputId}>
        Search Gurgaon hotels to compare
      </label>
      <div className="hc-search-field">
        <Search className="hc-search-icon" size={20} aria-hidden="true" />
        <input
          ref={inputRef}
          id={inputId}
          className="hc-search-input"
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          placeholder={PLACEHOLDER}
          value={query}
          onChange={handleChange}
          onFocus={openList}
          onClick={openList}
          onKeyDown={handleKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="hc-search-clear"
            aria-label="Clear search"
            onMouseDown={keepFocus}
            onClick={handleClear}
          >
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showList ? (
        <ul
          ref={listRef}
          id={listId}
          className="hc-search-list"
          role="listbox"
          aria-label="Matching Gurgaon hotels"
          onMouseDown={keepFocus}
        >
          {results.map((hotel, i) => (
            <li
              key={hotel.hotel_name}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              className={`hc-search-option${i === active ? ' is-active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(hotel)}
            >
              {hotel.hotel_name}
            </li>
          ))}
        </ul>
      ) : null}

      <div role="status" aria-live="polite" className={showEmpty ? 'hc-search-empty' : 'hc-sr-only'}>
        {showEmpty ? EMPTY_COPY : ''}
      </div>
    </div>
  );
}
