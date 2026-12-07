import { CheckCircle2, Loader2, XCircle, FileEdit } from 'lucide-react';

const MAP = {
  completed: { label: 'Completed', cls: 'border-moss text-moss-light bg-moss/15', icon: CheckCircle2 },
  processing: { label: 'Generating', cls: 'border-gold/70 text-gold bg-gold/10', icon: Loader2, spin: true },
  failed: { label: 'Failed', cls: 'border-ember text-red-300 bg-ember/15', icon: XCircle },
  draft: { label: 'Draft', cls: 'border-line text-mute bg-panel2', icon: FileEdit },
};

export default function StatusBadge({ status }) {
  const m = MAP[status] || MAP.draft;
  const Icon = m.icon;
  return <span className={`badge ${m.cls}`}><Icon size={12} className={m.spin ? 'animate-spin' : ''} />{m.label}</span>;
}
