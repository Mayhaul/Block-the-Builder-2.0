import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatService } from '../services/chatService';
import { getErrorMessage } from '../services/api';

// All chat/project state for the workspace. Talks to Express through chatService only.
export default function useWorkspace(projectId) {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [list, setList] = useState({ loaded: false, loading: true, error: '' });
  const [activeId, setActiveId] = useState(null);
  const [activeTitle, setActiveTitle] = useState('');
  const [messages, setMessages] = useState([]);
  const [spec, setSpec] = useState(null);
  const [specSynced, setSpecSynced] = useState(true);
  const [initialJob, setInitialJob] = useState(null);
  const [conv, setConv] = useState({ loading: false, error: '' });
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const skipLoad = useRef(null);
  const loadSeq = useRef(0);
  const tmpSeq = useRef(0);
  const recoveryRef = useRef(false);
  const listRef = useRef([]);
  listRef.current = conversations;

  const loadList = useCallback(async () => {
    setList((l) => ({ ...l, loading: true, error: '' }));
    try {
      const items = await chatService.listProjects();
      setConversations(items);
      setList({ loaded: true, loading: false, error: '' });
    } catch (err) {
      setList({ loaded: true, loading: false, error: getErrorMessage(err, 'Could not load projects.') });
    }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const resetActive = () => {
    loadSeq.current++;
    setActiveId(null); setActiveTitle(''); setMessages([]); setSpec(null); setSpecSynced(true); setInitialJob(null);
    setConv({ loading: false, error: '' }); setChatError('');
  };

  const loadProject = useCallback(async (id) => {
    const seq = ++loadSeq.current;
    setConv({ loading: true, error: '' });
    setChatError('');
    try {
      const res = await chatService.getProjectChat(id);
      if (seq !== loadSeq.current) return;
      setActiveId(res.conversation.id); setActiveTitle(res.conversation.title);
      setMessages(res.messages); setSpec(res.specification); setSpecSynced(true); setInitialJob(res.job);
      setConv({ loading: false, error: '' });
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setConv({ loading: false, error: getErrorMessage(err, 'Could not load this project.') });
    }
  }, []);

  useEffect(() => {
    if (!projectId) {
      if (!list.loaded) return;
      if (listRef.current.length) { navigate(`/workspace/${listRef.current[0].id}`, { replace: true }); return; }
      resetActive();
      return;
    }
    if (projectId === 'new') { resetActive(); return; }
    if (skipLoad.current === projectId) { skipLoad.current = null; return; }
    loadProject(projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, list.loaded]);

  const upsertProject = (c) =>
    setConversations((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);

  // Recover responses that were saved by the backend after the original POST timed out.
  const recoverAssistantReply = async ({ knownProjectId, knownProjectIds, tempId }) => {
    if (recoveryRef.current) return;
    recoveryRef.current = true;
    try {
      let targetId = knownProjectId;
      for (let attempt = 0; attempt < 40; attempt++) {
        if (!targetId) {
          const projects = await chatService.listProjects();
          const created = projects.find((p) => !knownProjectIds.includes(p.id));
          if (created) {
            targetId = created.id;
            setActiveId(created.id);
            setActiveTitle(created.title);
            skipLoad.current = created.id;
            navigate(`/workspace/${created.id}`, { replace: true });
            upsertProject(created);
          }
        }

        if (targetId) {
          const res = await chatService.getProjectChat(targetId);
          const userMessage = res.messages.find((m) => m.role === 'user' && m.content === messagesPendingContent.current);
          const assistantAfterUser = userMessage
            ? res.messages.find((m) => m.role === 'assistant' && new Date(m.createdAt) >= new Date(userMessage.createdAt))
            : null;

          if (res.messages.length) {
            setMessages((current) => {
              const withoutTemp = current.filter((m) => m.id !== tempId);
              const merged = [...res.messages];
              return merged.length ? merged : withoutTemp;
            });
          }
          if (assistantAfterUser) {
            setSpec(res.specification);
            setSpecSynced(true);
            setActiveId(res.conversation.id);
            setActiveTitle(res.conversation.title);
            upsertProject(res.conversation);
            setChatError('');
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      setChatError('The request is still processing. Your conversation will update when the assistant response is saved.');
    } catch (err) {
      setChatError(getErrorMessage(err, 'Could not check for the assistant response.'));
    } finally {
      recoveryRef.current = false;
    }
  };

  const messagesPendingContent = useRef('');

  const send = async (content) => {
    const text = content.trim();
    if (!text || sending) return;
    const tempId = `tmp-${++tmpSeq.current}`;
    const knownProjectIds = conversations.map((c) => c.id);
    messagesPendingContent.current = text;
    setMessages((m) => [...m, { id: tempId, role: 'user', content: text, createdAt: new Date().toISOString(), status: 'sent' }]);
    setSending(true);
    setChatError('');
    try {
      const res = await chatService.sendMessage({ projectId: activeId, content: text });
      if (!activeId) {
        skipLoad.current = res.conversation.id;
        setActiveId(res.conversation.id);
        navigate(`/workspace/${res.conversation.id}`, { replace: true });
      }
      setActiveTitle(res.conversation.title);
      setMessages((m) => [...m.map((message) => message.id === tempId ? res.userMessage : message).filter(Boolean), res.assistantMessage].filter(Boolean));
      if (res.specification) { setSpec(res.specification); setSpecSynced(true); }
      upsertProject(res.conversation);
    } catch (err) {
      if (err.response) {
        setMessages((m) => m.map((x) => (x.id === tempId ? { ...x, status: 'error' } : x)));
        setChatError(getErrorMessage(err, 'Your message could not be sent.'));
      } else {
        // The POST may time out while FastAPI is still generating and later persisting its reply.
        setMessages((m) => m.map((x) => (x.id === tempId ? { ...x, status: 'pending' } : x)));
        setChatError('Waiting for the assistant response…');
        void recoverAssistantReply({ knownProjectId: activeId, knownProjectIds, tempId });
      }
    } finally {
      setSending(false);
    }
  };

  const retry = (id) => {
    const failed = messages.find((m) => m.id === id);
    if (!failed) return;
    setMessages((ms) => ms.filter((m) => m.id !== id));
    send(failed.content);
  };

  const regenerate = async () => {
    const last = [...messages].reverse().find((m) => m.role === 'assistant');
    if (!last || !activeId || sending) return;
    setSending(true);
    setChatError('');
    try {
      const res = await chatService.regenerateResponse({ projectId: activeId, messageId: last.id });
      setMessages((ms) => ms.map((m) => (m.id === last.id ? res.assistantMessage : m)));
      if (res.specification) setSpec(res.specification);
    } catch (err) {
      setChatError(getErrorMessage(err, 'Could not regenerate the response.'));
    } finally {
      setSending(false);
    }
  };

  // Throws on failure so the spec panel can show a sync error while keeping the local edit.
  const saveSpec = async (next) => {
    setSpec(next);
    setSpecSynced(false);
    if (!activeId) throw new Error('Create or open a project before saving its specification.');
    await chatService.saveSpecification({ projectId: activeId, specification: next });
    setSpecSynced(true);
  };

  const removeProject = async (id) => {
    await chatService.deleteProjectChat(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) navigate('/workspace/new');
  };

  return {
    conversations, list, loadList, activeId, activeTitle, messages, spec, specSynced, initialJob, conv,
    reloadConversation: () => projectId && projectId !== 'new' && loadProject(projectId),
    sending, chatError, dismissChatError: () => setChatError(''),
    send, retry, regenerate, saveSpec, removeConversation: removeProject,
    startNew: () => navigate('/workspace/new'),
    selectConversation: (id) => navigate(`/workspace/${id}`),
  };
}
