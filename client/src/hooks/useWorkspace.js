import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatService } from '../services/chatService';
import { getErrorMessage } from '../services/api';

// All chat/project state for the workspace. Talks to Express through chatService only.
export default function useWorkspace(param) {
  const navigate = useNavigate();
  const [projects, setConversations] = useState([]);
  const [list, setList] = useState({ loaded: false, loading: true, error: '' });
  const [activeProjectId, setActiveId] = useState(null);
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
  listRef.current = projects;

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
    setActiveId(null); setActiveTitle(''); setMessages([]); setSpec(null); setInitialJob(null);
    setConv({ loading: false, error: '' }); setChatError('');
  };

  const loadProject = useCallback(async (id) => {
    const seq = ++loadSeq.current;
    setConv({ loading: true, error: '' });
    setChatError('');
    try {
      const res = await chatService.getConversation(id);
      if (seq !== loadSeq.current) return;
      setActiveId(res.project.id); setActiveTitle(res.project.title);
      setMessages(res.messages); setSpec(res.specification); setInitialJob(res.job);
      setConv({ loading: false, error: '' });
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setConv({ loading: false, error: getErrorMessage(err, 'Could not load this project.') });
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
    loadProject(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param, list.loaded]);

  const upsertProject = (c) =>
    setConversations((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);

  const send = async (content) => {
    const text = content.trim();
    if (!text || sending) return;
    const tempId = `tmp-${++tmpSeq.current}`;
    setMessages((m) => [...m, { id: tempId, role: 'user', content: text, createdAt: new Date().toISOString(), status: 'sent' }]);
    setSending(true);
    setChatError('');
    try {
      const res = await chatService.sendMessage({ projectId: activeProjectId, content: text });
      if (!activeProjectId) {
        skipLoad.current = res.project.id;
        setActiveId(res.project.id);
        navigate(`/workspace/${res.project.id}`, { replace: true });
      }
      setActiveTitle(res.project.title);
      setMessages((m) => [...m, res.assistantMessage]);
      if (res.specification) setSpec(res.specification);
      upsertProject(res.project);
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
    if (!last || !activeProjectId || sending) return;
    setSending(true);
    setChatError('');
    try {
      const res = await chatService.regenerateResponse({ projectId: activeProjectId, messageId: last.id });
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
    if (activeProjectId) await chatService.saveSpecification({ projectId: activeProjectId, specification: next });
  };

  const removeProject = async (id) => {
    await chatService.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeProjectId) navigate('/workspace/new');
  };

  return {
    projects, list, loadList, activeProjectId, activeTitle, messages, spec, initialJob, conv,
    reloadProject: () => param && param !== 'new' && loadProject(param),
    sending, chatError, dismissChatError: () => setChatError(''),
    send, retry, regenerate, saveSpec, removeProject,
    startNew: () => navigate('/workspace/new'),
    selectProject: (id) => navigate(`/workspace/${id}`),
  };
}
