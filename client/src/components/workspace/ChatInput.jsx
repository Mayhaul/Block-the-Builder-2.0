import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import Button from '../ui/Button';

export default function ChatInput({ onSend, disabled, focusSignal }) {
  const [text, setText] = useState('');
  const ref = useRef(null);

  useEffect(() => { ref.current?.focus(); }, [focusSignal]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = () => {
    if (!text.trim() || disabled) return;
    onSend(text);
    setText('');
  };

  return (
    <div className="flex items-end gap-2 border-t-2 border-line bg-panel p-3">
      <textarea ref={ref} rows={1} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message the AI builder"
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        placeholder="Describe a structure or ask for a change…" className="field max-h-36 flex-1 resize-none" />
      <Button variant="primary" icon={Send} onClick={submit} disabled={disabled || !text.trim()} aria-label="Send message" />
    </div>
  );
}
