import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MessagesSquare, ClipboardList, Workflow } from 'lucide-react';
import ChatPanel from '../components/workspace/ChatPanel';
import SpecPanel from '../components/workspace/SpecPanel';
import PipelinePanel from '../components/workspace/PipelinePanel';
import MockBadge from '../components/ui/MockBadge';
import useWorkspace from '../hooks/useWorkspace';
import useGenerationJob from '../hooks/useGenerationJob';
import { usePreferences } from '../context/PreferencesContext';
import { launchRockets } from '../utils/fireworks';
import { USE_MOCK_DATA } from '../config/env';

const TABS = [
  { key: 'chat', label: 'Chat', icon: MessagesSquare },
  { key: 'spec', label: 'Specification', icon: ClipboardList },
  { key: 'pipeline', label: 'Pipeline', icon: Workflow },
];

export default function Workspace() {
  const { conversationId } = useParams();
  const ws = useWorkspace(conversationId);
  const gen = useGenerationJob(ws.activeId, ws.initialJob);
  const { prefs } = usePreferences();
  const [panel, setPanel] = useState('chat');
  const [focusSignal, setFocusSignal] = useState(0);
  const seen = useRef({ id: null, status: null });

  // Celebrate only when we watched a job finish live (not when opening an already-finished one).
  useEffect(() => {
    const { job } = gen;
    if (!job) { seen.current = { id: null, status: null }; return; }
    const prev = seen.current;
    if (prev.id === job.id && prev.status && prev.status !== 'completed' && job.status === 'completed' && prefs.fireworksOnComplete) launchRockets();
    seen.current = { id: job.id, status: job.status };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen.job]);

  const lastUserFailed = ws.messages.some((m) => m.status === 'error');
  const chat = {
    sending: ws.sending,
    failed: lastUserFailed && !ws.sending,
    error: ws.chatError,
    hasReply: ws.messages.some((m) => m.role === 'assistant'),
    hasSpec: !!ws.spec,
  };

  const generate = async (specification) => {
    await gen.start({ conversationId: ws.activeId, specification });
    setPanel('pipeline');
  };
  const continueChat = () => { setPanel('chat'); setFocusSignal((n) => n + 1); };

  const show = (key) => `${panel === key ? 'flex' : 'hidden'} min-h-0 flex-col xl:flex`;

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b-2 border-line bg-panel xl:hidden" role="tablist" aria-label="Workspace panels">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} role="tab" aria-selected={panel === key} onClick={() => setPanel(key)}
            className={`flex flex-1 items-center justify-center gap-2 border-b-4 px-2 py-3 text-xs font-semibold sm:text-sm ${panel === key ? 'border-moss text-moss-light' : 'border-transparent text-mute'}`}>
            <Icon size={16} />{label}
            {key === 'spec' && ws.spec && <span className="h-2 w-2 bg-gold" aria-label="Specification ready" />}
            {key === 'pipeline' && gen.running && <span className="h-2 w-2 animate-block-load bg-gold" aria-label="Generating" />}
          </button>
        ))}
      </div>

      {USE_MOCK_DATA && <div className="shrink-0 px-3 pt-3"><MockBadge label="Mock mode: chat replies are canned and generation is not available" /></div>}

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-3 p-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className={show('chat')}><ChatPanel ws={ws} focusSignal={focusSignal} /></div>
        <div className={show('spec')}>
          <SpecPanel spec={ws.spec} onSave={ws.saveSpec} onGenerate={generate} running={gen.running}
            jobCompleted={gen.job?.status === 'completed'} hasConversation={!!ws.activeId} />
        </div>
        <div className={show('pipeline')}>
          <PipelinePanel chat={chat} job={gen.job} starting={gen.starting} startError={gen.startError} pollError={gen.pollError}
            spec={ws.spec} onRetry={() => ws.spec && generate(ws.spec)} onContinueChat={continueChat} />
        </div>
      </div>
    </div>
  );
}
