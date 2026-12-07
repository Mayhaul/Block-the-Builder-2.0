import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import Button from '../ui/Button';

export default function ListEditor({ label, items, onChange, placeholder, error, suggestions = [] }) {
  const [value, setValue] = useState('');
  const id = useId();

  const add = () => {
    const v = value.trim();
    if (!v || items.some((i) => i.toLowerCase() === v.toLowerCase())) { setValue(''); return; }
    onChange([...items, v]);
    setValue('');
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      <div className="flex gap-2">
        <input id={id} className="field" value={value} placeholder={placeholder} list={suggestions.length ? `${id}-list` : undefined}
          aria-invalid={!!error} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <Button icon={Plus} onClick={add} aria-label={`Add ${label}`} />
      </div>
      {suggestions.length > 0 && <datalist id={`${id}-list`}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      {error && <p role="alert" className="mt-1 text-xs text-red-300">{error}</p>}
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {items.map((it) => (
          <li key={it} className="badge border-line bg-panel2 py-1 text-ink">
            {it}<button onClick={() => onChange(items.filter((x) => x !== it))} aria-label={`Remove ${it}`} className="text-mute hover:text-red-300"><X size={12} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
