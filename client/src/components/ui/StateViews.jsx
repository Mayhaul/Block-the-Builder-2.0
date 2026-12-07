import { AlertTriangle, Inbox } from 'lucide-react';
import Button from './Button';

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center border-2 border-dashed border-line px-6 py-12 text-center">
      <Icon size={36} className="mb-3 text-mute" />
      <h3 className="font-pixel text-base text-ink">{title}</h3>
      {message && <p className="mt-2 max-w-sm text-sm text-mute">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center border-2 border-ember/60 bg-ember/10 px-6 py-10 text-center">
      <AlertTriangle size={32} className="mb-3 text-red-300" />
      <h3 className="font-pixel text-base text-ink">{title}</h3>
      {message && <p className="mt-2 max-w-md text-sm text-red-200/90">{message}</p>}
      {onRetry && <Button className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function InlineError({ message, onRetry, retryLabel = 'Retry' }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 border-2 border-ember/60 bg-ember/10 p-3 text-sm text-red-200">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && <button onClick={onRetry} className="font-semibold underline hover:text-white">{retryLabel}</button>}
    </div>
  );
}
