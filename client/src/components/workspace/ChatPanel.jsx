import { useEffect, useRef, useState } from 'react';
import { History, MessageSquarePlus, RefreshCw, X, Hammer } from 'lucide-react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { ErrorState, InlineError } from '../ui/StateViews';
import MessageBubble, { TypingIndicator } from './MessageBubble';
import ChatInput from './ChatInput';
import ConversationList from './ConversationList';
import { SUGGESTED_PROMPTS, FOLLOW_UPS } from '../../data/prompts';

export default function ChatPanel({ ws, focusSignal }) {
  const [showList, setShowList] = useState(false);
  const bottomRef = useRef(null);
  const { messages, sending, conv, chatError, spec } = ws;
  const last = messages[messages.length - 1];
  const canRegenerate = !sending && last?.role === 'assistant' && !!ws.activeId;

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length, sending]);

  const pick = (fn) => (...a) => { setShowList(false); fn(...a); };

  return (
    <section className="panel relative flex h-full min-h-0 flex-col overflow-hidden" aria-label="AI chat">
      <header className="panel-header flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <h2 className="font-pixel text-sm text-gold-soft">AI Chat</h2>
          <p className="truncate text-xs text-mute">{ws.activeTitle || 'New conversation'}</p>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={MessageSquarePlus} onClick={pick(ws.startNew)} aria-label="New conversation" title="New conversation" />
          <Button size="sm" variant={showList ? 'primary' : 'ghost'} icon={showList ? X : History} onClick={() => setShowList((s) => !s)} aria-label={showList ? 'Close history' : 'Conversation history'} title="Conversation history" />
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {showList && (
          <ConversationList conversations={ws.conversations} list={ws.list} activeId={ws.activeId} onRetry={ws.loadList}
            onSelect={pick(ws.selectConversation)} onNew={pick(ws.startNew)} onDelete={ws.removeConversation} />
        )}

        <div className="h-full space-y-4 overflow-y-auto p-4 scroll-slim">
          {conv.loading ? <Spinner label="Loading conversation" />
            : conv.error ? <ErrorState title="Conversation unavailable" message={conv.error} onRetry={ws.reloadConversation} />
            : messages.length === 0 ? (
              <div className="py-6 text-center">
                <Hammer size={34} className="mx-auto mb-3 text-gold" />
                <h3 className="font-pixel text-base text-ink">What shall we build?</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm text-mute">Describe a structure and the AI will draft a specification you can review and edit.</p>
                <div className="mt-5 flex flex-col gap-2">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button key={p} onClick={() => ws.send(p)} disabled={sending}
                      className="border-2 border-line bg-panel2 px-3 py-2 text-left text-sm text-ink transition-colors hover:border-moss hover:bg-moss/10 disabled:opacity-50">{p}</button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((m) => <MessageBubble key={m.id} message={m} onRetry={ws.retry} />)}
                {sending && <TypingIndicator />}
              </>
            )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="space-y-2 px-3 pt-2">
        <InlineError message={chatError} />
        {canRegenerate && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={ws.regenerate}>Regenerate response</Button>
            {spec && FOLLOW_UPS.map((f) => (
              <button key={f} onClick={() => ws.send(f)} className="border-2 border-line px-2 py-1 text-xs text-mute transition-colors hover:border-moss hover:text-ink">{f}</button>
            ))}
          </div>
        )}
      </div>
      <ChatInput onSend={ws.send} disabled={sending || conv.loading} focusSignal={focusSignal} />
    </section>
  );
}
