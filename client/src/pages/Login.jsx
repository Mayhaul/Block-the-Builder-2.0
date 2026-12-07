import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import AuthShell from '../layouts/AuthShell';
import { Field } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { InlineError } from '../components/ui/StateViews';
import useForm from '../hooks/useForm';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import { validateEmail } from '../utils/validators';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ email: '', password: '' }, {
    email: validateEmail,
    password: (v) => (v ? '' : 'Password is required.'),
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.validate()) return;
    setSubmitting(true);
    try {
      await login({ email: form.values.email.trim(), password: form.values.password });
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed. Check your email and password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Log in" subtitle="Welcome back, builder. Sign in to open your workspace."
      footer={<>New here? <Link to="/register" className="text-gold-soft underline">Create an account</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <InlineError message={error} />
        <Field label="Email" type="email" autoComplete="email" placeholder="steve@example.com" error={form.errors.email} {...form.bind('email')} />
        <Field label="Password" type="password" autoComplete="current-password" error={form.errors.password} {...form.bind('password')} />
        <div className="text-right"><Link to="/forgot-password" className="text-xs text-moss-light hover:underline">Forgot password?</Link></div>
        <Button type="submit" variant="primary" icon={LogIn} loading={submitting} className="w-full">Log in</Button>
      </form>
    </AuthShell>
  );
}
