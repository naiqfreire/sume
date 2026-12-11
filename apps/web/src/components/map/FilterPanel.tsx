import { useId, useState, type ReactNode } from 'react';
import {
  validateObservatoryFilters,
  type ObservatoryFilters,
} from '../../lib/h3/observatory';

export interface FilterPanelProps {
  filters: ObservatoryFilters;
  onChange: (filters: ObservatoryFilters) => void;
  /** Mobile bottom-sheet visibility; ignored at `md:` and above. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disabled?: boolean;
}

interface FilterDraft {
  phMin: string;
  phMax: string;
  from: string;
  to: string;
  k: number;
}

const DEFAULT_RING = 2;
const RING_OPTIONS = [0, 1, 2, 3] as const;

const EMPTY_DRAFT: FilterDraft = { phMin: '', phMax: '', from: '', to: '', k: DEFAULT_RING };

function draftFromFilters(filters: ObservatoryFilters): FilterDraft {
  return {
    phMin: filters.phMin === undefined ? '' : String(filters.phMin),
    phMax: filters.phMax === undefined ? '' : String(filters.phMax),
    from: filters.from ?? '',
    to: filters.to ?? '',
    k: filters.k ?? DEFAULT_RING,
  };
}

/** Accepts the pt-BR comma decimal separator ("5,5") as well as dots. */
function parseDecimalInput(value: string): number | undefined {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '') {
    return undefined;
  }
  return Number(trimmed);
}

function buildFilters(draft: FilterDraft, h3: string | undefined): ObservatoryFilters {
  return {
    h3,
    k: draft.k,
    phMin: parseDecimalInput(draft.phMin),
    phMax: parseDecimalInput(draft.phMax),
    from: draft.from === '' ? undefined : draft.from,
    to: draft.to === '' ? undefined : draft.to,
  };
}

const inputClassName =
  'h-12 w-full rounded-card border border-default bg-surface px-3 text-base text-text placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60';

function FilterField({
  id,
  label,
  hint,
  hintId,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  hintId?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Observatory filters (FR05): pH range, sampling date bounds and the
 * near-me ring size. On mobile the panel is a bottom sheet opened from the
 * "Filtros" trigger; at `md:` and above it renders as a static card.
 *
 * Edits are kept as a local string draft so intermediate/invalid typing is
 * never sent upstream: each change is validated with
 * `validateObservatoryFilters` and only valid results are emitted via
 * `onChange` (the screen debounces the actual request). The near-me cell
 * (`h3`) is owned by the screen and preserved verbatim here.
 */
export function FilterPanel({
  filters,
  onChange,
  open,
  onOpenChange,
  disabled = false,
}: FilterPanelProps) {
  const [draft, setDraft] = useState<FilterDraft>(() => draftFromFilters(filters));
  const [error, setError] = useState<string | null>(null);
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const kHintId = `${baseId}-k-hint`;

  const updateDraft = (patch: Partial<FilterDraft>) => {
    const nextDraft = { ...draft, ...patch };
    setDraft(nextDraft);
    const candidate = buildFilters(nextDraft, filters.h3);
    const validationError = validateObservatoryFilters(candidate);
    setError(validationError);
    if (validationError === null) {
      onChange(candidate);
    }
  };

  const handleClear = () => {
    setDraft(EMPTY_DRAFT);
    setError(null);
    onChange({ h3: filters.h3, k: DEFAULT_RING });
  };

  const close = () => onOpenChange(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-card border border-default bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60 md:hidden"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M4 5h16l-6 7v5l-4 2v-7L4 5Z" />
        </svg>
        Filtros
      </button>

      {open ? (
        <button
          type="button"
          aria-label="Fechar filtros"
          onClick={close}
          className="fixed inset-0 z-30 bg-text/40 md:hidden"
        />
      ) : null}

      <form
        id={panelId}
        aria-label="Filtros do observatório"
        onSubmit={(event) => event.preventDefault()}
        className={[
          'bg-surface p-4',
          open
            ? 'pb-safe fixed inset-x-0 bottom-0 z-40 max-h-[85dvh] overflow-y-auto rounded-t-card shadow-lg'
            : 'hidden',
          'md:static md:block md:z-auto md:max-h-none md:overflow-visible md:rounded-card md:border md:border-default md:shadow-sm',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2 pb-2">
          <h2 className="text-base font-semibold text-text">Filtros</h2>
          <button
            type="button"
            onClick={close}
            disabled={disabled}
            className="inline-flex min-h-12 items-center justify-center rounded-card px-3 text-base font-semibold text-primary transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60 md:hidden"
          >
            Fechar
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <FilterField id={`${baseId}-phMin`} label="pH mínimo">
            <input
              id={`${baseId}-phMin`}
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 5,5"
              value={draft.phMin}
              disabled={disabled}
              onChange={(event) => updateDraft({ phMin: event.target.value })}
              className={inputClassName}
            />
          </FilterField>

          <FilterField id={`${baseId}-phMax`} label="pH máximo">
            <input
              id={`${baseId}-phMax`}
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 7"
              value={draft.phMax}
              disabled={disabled}
              onChange={(event) => updateDraft({ phMax: event.target.value })}
              className={inputClassName}
            />
          </FilterField>

          <FilterField id={`${baseId}-from`} label="Data inicial">
            <input
              id={`${baseId}-from`}
              type="date"
              value={draft.from}
              disabled={disabled}
              onChange={(event) => updateDraft({ from: event.target.value })}
              className={inputClassName}
            />
          </FilterField>

          <FilterField id={`${baseId}-to`} label="Data final">
            <input
              id={`${baseId}-to`}
              type="date"
              value={draft.to}
              disabled={disabled}
              onChange={(event) => updateDraft({ to: event.target.value })}
              className={inputClassName}
            />
          </FilterField>

          <FilterField
            id={`${baseId}-k`}
            label="Raio de busca"
            hint="Vale apenas para a célula de “Perto de mim”."
            hintId={kHintId}
          >
            <select
              id={`${baseId}-k`}
              value={draft.k}
              disabled={disabled}
              aria-describedby={kHintId}
              onChange={(event) =>
                updateDraft({ k: Number(event.target.value) })
              }
              className={inputClassName}
            >
              {RING_OPTIONS.map((ring) => (
                <option key={ring} value={ring}>
                  {ring}
                </option>
              ))}
            </select>
          </FilterField>
        </div>

        {error ? (
          <p role="alert" className="pt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="pt-4">
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-card border border-default bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            Limpar filtros
          </button>
        </div>
      </form>
    </div>
  );
}
