import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatService } from '../services/chatService';
import { getErrorMessage } from '../services/api';

// All chat/conversation state for the workspace. Talks to Express through chatService only.
export default function useWorkspace(param) {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [list, setList] = useState({ loaded: false, loading: true, error: '' });
  const [activeId, setActiveId] = useState(null);
  const [activeTitle, setActiveTitle] = useState('');
  const [messages, setMessages] = useState([]);
  const [spec, setSpec] = useState(null);
  const [initialJob, setInitialJob] = useState(null);
  const [conv, setConv] = useState({ loading: false, error: '' });
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const skipLoad = useRef(null);
  const loadSeq = useRef(0);
  const tmpSeq = useRef(0);
  const listRef = useRef([]);
  listRef.current = conversations;

  const loadList = useCallback(async () => {
    setList((l) => ({ ...l, loading: true, error: '' }));
    try {
      const items = await chatService.listConversations();
      setConversations(items);
      setList({ loaded: true, loading: false, error: '' });
    } catch (err) {
      setList({ loaded: true, loading: false, error: getErrorMessage(err, 'Could not load conversations.') });
    }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const resetActive = () => {
    loadSeq.current++;
    setActiveId(null); setActiveTitle(''); setMessages([]); setSpec(null); setInitialJob(null);
    setConv({ loading: false, error: '' }); setChatError('');
  };

  const loadConversation = useCallback(async (id) => {
    const seq = ++loadSeq.current;
    setConv({ loading: true, error: '' });
    setChatError('');
    try {
      const res = await chatService.getConversation(id);
      if (seq !== loadSeq.current) return;
      setActiveId(res.conversation.id); setActiveTitle(res.conversation.title);
      setMessages(res.messages); setSpec(res.specification); setInitialJob(res.job);
      setConv({ loading: false, error: '' });
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setConv({ loading: false, error: getErrorMessage(err, 'Could not load this conversation.') });
    }
  }, []);

  useEffect(() => {
    if (!param) {
      if (!list.loaded) return;
      if (listRef.current.length) { navigate(`/workspace/${listRef.current[0].id}`, { replace: true }); return; }
      resetActive();
      return;
    }
    if (param === 'new') { resetActive(); return; }
    if (skipLoad.current === param) { skipLoad.current = null; return; }
    loadConversation(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param, list.loaded]);

  const upsertConversation = (c) =>
    setConversations((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);

  const send = async (content) => {
    const text = content.trim();
    if (!text || sending) return;
    const tempId = `tmp-${++tmpSeq.current}`;
    setMessages((m) => [...m, { id: tempId, role: 'user', content: text, createdAt: new Date().toISOString(), status: 'sent' }]);
    setSending(true);
    setChatError('');
    try {
      const res = await chatService.sendMessage({ conversationId: activeId, content: text });
      if (!activeId) {
        skipLoad.current = res.conversation.id;
        setActiveId(res.conversation.id);
        navigate(`/workspace/${res.conversation.id}`, { replace: true });
      }
      setActiveTitle(res.conversation.title);
      setMessages((m) => [...m, res.assistantMessage]);
      if (res.specification) setSpec(res.specification);
      upsertConversation(res.conversation);
    } catch (err) {
      setMessages((m) => m.map((x) => (x.id === tempId ? { ...x, status: 'error' } : x)));
      setChatError(getErrorMessage(err, 'Your message could not be sent.'));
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
      const res = await chatService.regenerateResponse({ conversationId: activeId, messageId: last.id });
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
    if (activeId) await chatService.saveSpecification({ conversationId: activeId, specification: next });
  };

  const removeConversation = async (id) => {
    await chatService.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) navigate('/workspace/new');
  };

  return {
    conversations, list, loadList, activeId, activeTitle, messages, spec, initialJob, conv,
    reloadConversation: () => param && param !== 'new' && loadConversation(param),
    sending, chatError, dismissChatError: () => setChatError(''),
    send, retry, regenerate, saveSpec, removeConversation,
    startNew: () => navigate('/workspace/new'),
    selectConversation: (id) => navigate(`/workspace/${id}`),
  };
}
