import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import AuthShell from '../layouts/AuthShell';
import { Field } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { InlineError } from '../components/ui/StateViews';
import useForm from '../hooks/useForm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { validateEmail, validateName, validatePassword, validateConfirm } from '../utils/validators';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ name: '', email: '', password: '', confirm: '' }, {
    name: validateName,
    email: validateEmail,
    password: validatePassword,
    confirm: (v, all) => validateConfirm(all.password, v),
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.validate()) return;
    setSubmitting(true);
    try {
      const newUser = await register({ name: form.values.name.trim(), email: form.values.email.trim(), password: form.values.password });
      if (newUser) {
        // The backend logged the new user in.
        navigate('/dashboard', { replace: true });
      } else {
        toast.success('Account created. Please log in.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create your account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Create account" subtitle="Save your builds, conversations and schematics in one place."
      footer={<>Already have an account? <Link to="/login" className="text-gold-soft underline">Log in</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <InlineError message={error} />
        <Field label="Name" autoComplete="name" placeholder="Steve" error={form.errors.name} {...form.bind('name')} />
        <Field label="Email" type="email" autoComplete="email" placeholder="steve@example.com" error={form.errors.email} {...form.bind('email')} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters with a letter and a number." error={form.errors.password} {...form.bind('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" error={form.errors.confirm} {...form.bind('confirm')} />
        <Button type="submit" variant="primary" icon={UserPlus} loading={submitting} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}
