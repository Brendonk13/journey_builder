import type { ConfigurableField } from "../prefill/fieldUtils";

interface PrefillFieldProps {
  field: ConfigurableField;
  /** Present iff a source is configured for this field. Derived by the parent. */
  displayLabel?: string;
  onOpen: () => void;
  onClear: () => void;
}

/**
 * One row in the prefill editor. Shows the resolved label with a clear (X)
 * button when configured, or an empty, clickable row when not.
 */
export function PrefillField({ field, displayLabel, onOpen, onClear }: PrefillFieldProps) {
  const configured = displayLabel !== undefined;

  return (
    <li className={"prefill-field" + (configured ? " prefill-field--set" : "")}>
      <button type="button" className="prefill-field__main" onClick={onOpen}>
        <span className="prefill-field__name">{field.title}</span>
        {configured ? (
          <span className="prefill-field__value">{displayLabel}</span>
        ) : (
          <span className="prefill-field__placeholder">No prefill configured</span>
        )}
      </button>

      {configured && (
        <button
          type="button"
          className="prefill-field__clear"
          aria-label={`Clear prefill for ${field.title}`}
          onClick={onClear}
        >
          ×
        </button>
      )}
    </li>
  );
}
