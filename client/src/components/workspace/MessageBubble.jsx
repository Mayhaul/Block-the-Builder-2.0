import ReactMarkdown from 'react-markdown';
import { motion } from 'framer-motion';
import { Sparkles, AlertCircle, RotateCcw } from 'lucide-react';
import MockBadge from '../ui/MockBadge';
import { formatTime } from '../../utils/format';

export function TypingIndicator() {
  return (
    <div className="flex items-end gap-2" role="status" aria-label="The AI is thinking">
      <Avatar />
      <div className="flex gap-1.5 border-2 border-line bg-panel2 px-4 py-3">
        {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 bg-moss-light animate-block-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}
      </div>
    </div>
  );
}

const Avatar = () => (
  <div className="grid h-8 w-8 shrink-0 place-items-center border-2 border-moss-dark bg-moss/30 text-moss-light"><Sparkles size={16} /></div>
);

export default function MessageBubble({ message, onRetry }) {
  const user = message.role === 'user';
  const failed = message.status === 'error';

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex items-end gap-2 ${user ? 'justify-end' : ''}`}>
      {!user && <Avatar />}
      <div className={`max-w-[85%] ${user ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`border-2 px-3.5 py-2.5 text-sm ${user ? 'border-moss-dark bg-moss/25 text-ink' : 'border-line bg-panel2 text-ink'} ${failed ? '!border-ember' : ''}`}>
          {user ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : <div className="md break-words"><ReactMarkdown>{message.content}</ReactMarkdown></div>}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-mute">
          <span>{formatTime(message.createdAt)}</span>
          {message.isMock && <MockBadge label="Mock reply" />}
          {failed && (
            <span className="flex items-center gap-1 text-red-300"><AlertCircle size={12} />Not sent
              <button onClick={() => onRetry(message.id)} className="ml-1 inline-flex items-center gap-1 font-semibold underline hover:text-white"><RotateCcw size={11} />Retry</button>
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
