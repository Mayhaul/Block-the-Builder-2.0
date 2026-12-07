import { useState } from 'react';
import { Plus, Trash2, MessageSquare } from 'lucide-react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import ConfirmDialog from '../ui/ConfirmDialog';
import MockBadge from '../ui/MockBadge';
import { EmptyState, InlineError } from '../ui/StateViews';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api';
import { formatRelative } from '../../utils/format';

export default function ConversationList({ conversations, list, activeId, onSelect, onNew, onDelete, onRetry }) {
  const toast = useToast();
  const [target, setTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    setDeleting(true);
    try { await onDelete(target.id); setTarget(null); }
    catch (err) { toast.error(getErrorMessage(err, 'Could not delete the conversation.')); }
    finally { setDeleting(false); }
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-panel">
      <div className="p-3"><Button variant="primary" icon={Plus} onClick={onNew} className="w-full">New conversation</Button></div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3 scroll-slim">
        {list.loading ? <Spinner label="Loading conversations" className="p-3" />
          : list.error ? <InlineError message={list.error} onRetry={onRetry} />
          : conversations.length === 0 ? <EmptyState icon={MessageSquare} title="No conversations" message="Start one by describing a structure." />
          : conversations.map((c) => (
            <div key={c.id} className={`group flex items-center gap-2 border-2 ${c.id === activeId ? 'border-moss bg-moss/15' : 'border-transparent hover:bg-white/5'}`}>
              <button onClick={() => onSelect(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                <p className="truncate text-sm font-medium text-ink">{c.title}</p>
                <p className="flex items-center gap-2 text-xs text-mute">{formatRelative(c.updatedAt)}{c.isMock && <MockBadge label="Sample" />}</p>
              </button>
              <button onClick={() => setTarget(c)} aria-label={`Delete ${c.title}`} className="p-2 text-mute opacity-70 hover:text-red-300 group-hover:opacity-100"><Trash2 size={15} /></button>
            </div>
          ))}
      </div>
      <ConfirmDialog open={!!target} danger title="Delete conversation?" confirmLabel="Delete" loading={deleting}
        message={`“${target?.title}” will be permanently removed.`} onConfirm={confirm} onClose={() => setTarget(null)} />
    </div>
  );
}
