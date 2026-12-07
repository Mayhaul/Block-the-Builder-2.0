import { useId } from 'react';

function Wrapper({ label, error, hint, id, children }) {
  return (
    <div>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>}
      {children}
      {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-300">{error}</p>
        : hint ? <p className="mt-1 text-xs text-mute">{hint}</p> : null}
    </div>
  );
}

export function Field({ label, error, hint, className = '', ...props }) {
  const id = useId();
  return (
    <Wrapper label={label} error={error} hint={hint} id={id}>
      <input id={id} className={`field ${className}`} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...props} />
    </Wrapper>
  );
}

export function TextArea({ label, error, hint, className = '', rows = 3, ...props }) {
  const id = useId();
  return (
    <Wrapper label={label} error={error} hint={hint} id={id}>
      <textarea id={id} rows={rows} className={`field resize-none ${className}`} aria-invalid={!!error} {...props} />
    </Wrapper>
  );
}

export function SelectField({ label, error, hint, options, className = '', ...props }) {
  const id = useId();
  return (
    <Wrapper label={label} error={error} hint={hint} id={id}>
      <select id={id} className={`field ${className}`} aria-invalid={!!error} {...props}>
        {options.map((o) => {
          const v = typeof o === 'string' ? o : o.value;
          const l = typeof o === 'string' ? o : o.label;
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
    </Wrapper>
  );
}
