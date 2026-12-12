import { useState } from 'react';
import { Pencil, Check, X, Rocket, ClipboardList, Ruler, Gauge, Palette, Boxes, NotebookPen } from 'lucide-react';
import Button from '../ui/Button';
import { EmptyState, InlineError } from '../ui/StateViews';
import SpecEditor from './SpecEditor';
import { validateSpec } from '../../utils/spec';
import { getErrorMessage } from '../../services/api';
import { formatDimensions } from '../../utils/format';

function Row({ icon: Icon, label, children }) {
  return (
    <div className="border-b-2 border-line py-3 last:border-0">
      <p className="mb-1 flex items-center gap-1.5 text-xs text-mute"><Icon size={13} />{label}</p>
      <div className="text-sm text-ink">{children}</div>
    </div>
  );
}

const COMPLEXITY_TONE = { Low: 'border-moss text-moss-light', Medium: 'border-gold/70 text-gold', High: 'border-orange-400 text-orange-300', Extreme: 'border-ember text-red-300' };

export default function SpecPanel({ spec, onSave, onGenerate, running, jobCompleted, hasConversation, specSynced }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState('');

  const startEdit = () => { setDraft(JSON.parse(JSON.stringify(spec))); setErrors({}); setEditing(true); };
  const cancel = () => { setEditing(false); setErrors({}); };

  const save = async () => {
    const errs = validateSpec(draft);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setSyncError('');
    const clean = { ...draft, name: draft.name.trim(), dimensions: Object.fromEntries(Object.entries(draft.dimensions).map(([k, v]) => [k, Number(v)])) };
    try { await onSave(clean); setEditing(false); }
    catch (err) { setSyncError(`Could not sync specification: ${getErrorMessage(err, 'unknown error')}`); }
    finally { setSaving(false); }
  };

  const specErrors = spec ? validateSpec(spec) : {};
  const incomplete = Object.keys(specErrors).length > 0;

  return (
    <section className="panel flex h-full min-h-0 flex-col overflow-hidden" aria-label="Structure specification">
      <header className="panel-header flex items-center justify-between px-3 py-2.5">
        <div><h2 className="font-pixel text-sm text-gold-soft">Specification</h2><p className="text-xs text-mute">Review and edit before generating</p></div>
        {spec && !editing && <Button size="sm" icon={Pencil} onClick={startEdit} disabled={running}>Edit</Button>}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 scroll-slim">
        {!spec ? (
          <EmptyState icon={ClipboardList} title="No specification yet" message="Describe a structure in the chat. The AI's structured blueprint will appear here for review." />
        ) : editing ? (
          <SpecEditor draft={draft} onChange={setDraft} errors={errors} />
        ) : (
          <div>
            <h3 className="font-pixel text-xl text-gold-soft" style={{ textShadow: '2px 2px 0 #3a2a00' }}>{spec.name || 'Untitled structure'}</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="badge border-line bg-panel2 text-ink">{spec.type}</span>
              <span className="badge border-line bg-panel2 text-ink">{spec.style}</span>
            </div>
            <div className="mt-2">
              <Row icon={Ruler} label="Dimensions (W × L × H)">{formatDimensions(spec.dimensions)} blocks</Row>
              <Row icon={Gauge} label="Complexity"><span className={`badge ${COMPLEXITY_TONE[spec.complexity] || 'border-line'}`}>{spec.complexity}</span></Row>
              <Row icon={Palette} label="Materials">
                {spec.materials.length ? <ul className="flex flex-wrap gap-1.5">{spec.materials.map((m) => <li key={m} className="badge border-dirt-light bg-dirt/30 text-ink">{m}</li>)}</ul> : <span className="text-mute">None</span>}
              </Row>
              <Row icon={Boxes} label="Components">
                {spec.components.length ? <ul className="list-inside list-square space-y-0.5">{spec.components.map((c) => <li key={c}>{c}</li>)}</ul> : <span className="text-mute">None</span>}
              </Row>
              <Row icon={NotebookPen} label="Additional design instructions">{spec.instructions || <span className="text-mute">None</span>}</Row>
            </div>
          </div>
        )}
        {syncError && <div className="mt-3"><InlineError message={syncError} /></div>}
      </div>

      {spec && (
        <footer className="space-y-2 border-t-2 border-line bg-panel p-3">
          {editing ? (
            <div className="flex gap-2">
              <Button variant="primary" icon={Check} loading={saving} onClick={save} className="flex-1">Save changes</Button>
              <Button icon={X} onClick={cancel} disabled={saving}>Cancel</Button>
            </div>
          ) : (
            <>
              {incomplete && <p className="text-xs text-red-300">The specification is incomplete. Use Edit to fix it before generating.</p>}
              {!specSynced && <p className="text-xs text-red-300">This specification has not been saved to the server. Retry saving before generating.</p>}
              <Button variant="gold" icon={Rocket} className="w-full" disabled={running || incomplete || !hasConversation || !specSynced} loading={running}
                onClick={() => onGenerate(spec)}>
                {running ? 'Generating…' : jobCompleted ? 'Approve & generate again' : 'Approve & generate'}
              </Button>
            </>
          )}
        </footer>
      )}
    </section>
  );
}
