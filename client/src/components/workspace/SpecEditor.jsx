import { Field, SelectField, TextArea } from '../ui/Field';
import ListEditor from './ListEditor';
import { STRUCTURE_TYPES, STYLES, COMPLEXITIES, MATERIAL_SUGGESTIONS } from '../../utils/spec';

const withCurrent = (opts, cur) => (cur && !opts.includes(cur) ? [cur, ...opts] : opts);

export default function SpecEditor({ draft, onChange, errors }) {
  const set = (patch) => onChange({ ...draft, ...patch });
  const setDim = (k, v) => set({ dimensions: { ...draft.dimensions, [k]: v === '' ? '' : Number(v) } });

  return (
    <div className="space-y-4">
      <Field label="Structure name" value={draft.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Structure type" value={draft.type} options={withCurrent(STRUCTURE_TYPES, draft.type)} onChange={(e) => set({ type: e.target.value })} />
        <SelectField label="Architectural style" value={draft.style} options={withCurrent(STYLES, draft.style)} onChange={(e) => set({ style: e.target.value })} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-ink">Dimensions (blocks)</legend>
        <div className="grid grid-cols-3 gap-3">
          {[['width', 'Width'], ['length', 'Length'], ['height', 'Height']].map(([k, l]) => (
            <Field key={k} label={l} type="number" min={1} max={k === 'height' ? 384 : undefined} value={draft.dimensions[k]} error={errors[k]} onChange={(e) => setDim(k, e.target.value)} />
          ))}
        </div>
      </fieldset>
      <SelectField label="Complexity" value={draft.complexity} options={withCurrent(COMPLEXITIES, draft.complexity)} onChange={(e) => set({ complexity: e.target.value })} />
      <ListEditor label="Materials" items={draft.materials} onChange={(materials) => set({ materials })} placeholder="e.g. Stone Bricks" error={errors.materials} suggestions={MATERIAL_SUGGESTIONS} />
      <ListEditor label="Components" items={draft.components} onChange={(components) => set({ components })} placeholder="e.g. Central courtyard" error={errors.components} />
      <TextArea label="Additional design instructions" rows={3} value={draft.instructions} placeholder="Anything else the builder should know…" onChange={(e) => set({ instructions: e.target.value })} />
    </div>
  );
}
