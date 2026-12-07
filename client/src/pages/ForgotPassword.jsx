import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, Send } from 'lucide-react';
import AuthShell from '../layouts/AuthShell';
import { Field } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { InlineError } from '../components/ui/StateViews';
import MockBadge from '../components/ui/MockBadge';
import useForm from '../hooks/useForm';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/api';
import { validateEmail } from '../utils/validators';

export default function ForgotPassword() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const form = useForm({ email: '' }, { email: validateEmail });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.validate()) return;
    setSubmitting(true);
    try {
      setResult(await authService.forgotPassword({ email: form.values.email.trim() }));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send the reset link.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Reset password" subtitle={result ? undefined : 'Enter your email and we will send you a reset link.'}
      footer={<Link to="/login" className="text-gold-soft underline">← Back to log in</Link>}>
      {result ? (
        <div className="space-y-3 text-center">
          <MailCheck size={40} className="mx-auto text-moss-light" />
          <p className="text-sm text-ink">{result.message}</p>
          {result.isMock && <MockBadge label="Mock response" />}
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <InlineError message={error} />
          <Field label="Email" type="email" autoComplete="email" error={form.errors.email} {...form.bind('email')} />
          <Button type="submit" variant="primary" icon={Send} loading={submitting} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}
