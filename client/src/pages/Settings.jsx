import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, LogOut, RotateCcw } from 'lucide-react';
import { PageContainer, PageHeader } from '../layouts/AppLayout';
import { Field, SelectField } from '../components/ui/Field';
import Button from '../components/ui/Button';
import MockBadge from '../components/ui/MockBadge';
import { InlineError } from '../components/ui/StateViews';
import useForm from '../hooks/useForm';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/api';
import { formatDate, initials } from '../utils/format';
import { validateName, validatePassword, validateConfirm } from '../utils/validators';

function Section({ title, description, children }) {
  return (
    <section className="panel">
      <div className="panel-header px-5 py-3"><h2 className="font-pixel text-base text-gold-soft">{title}</h2>{description && <p className="mt-0.5 text-xs text-mute">{description}</p>}</div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div><p className="text-sm font-medium text-ink">{label}</p><p className="text-xs text-mute">{description}</p></div>
      <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 border-2 transition-colors ${checked ? 'border-moss-dark bg-moss' : 'border-line bg-panel2'}`}>
        <span className={`absolute top-0.5 h-4 w-4 bg-ink transition-all ${checked ? 'left-6' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ name: user?.name || '' }, { name: validateName });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.validate()) return;
    setSaving(true);
    try { await updateProfile({ name: form.values.name.trim() }); toast.success('Profile updated.'); }
    catch (err) { setError(getErrorMessage(err, 'Could not update your profile.')); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center border-2 border-black/50 bg-dirt font-pixel text-xl text-gold-soft shadow-block">{initials(user?.name)}</div>
        <div><p className="font-semibold text-ink">{user?.name}</p><p className="text-sm text-mute">{user?.email}</p></div>
      </div>
      <InlineError message={error} />
      <Field label="Display name" error={form.errors.name} {...form.bind('name')} />
      <Button type="submit" variant="primary" icon={Save} loading={saving} disabled={form.values.name.trim() === user?.name}>Save profile</Button>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ current: '', next: '', confirm: '' }, {
    current: (v) => (v ? '' : 'Enter your current password.'),
    next: (v, all) => validatePassword(v) || (v === all.current ? 'New password must differ from the current one.' : ''),
    confirm: (v, all) => validateConfirm(all.next, v),
  });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.validate()) return;
    setSaving(true);
    try {
      const res = await authService.changePassword({ currentPassword: form.values.current, newPassword: form.values.next });
      res.isMock ? toast.info(res.message) : toast.success(res.message);
      form.reset();
    } catch (err) { setError(getErrorMessage(err, 'Could not change your password.')); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <InlineError message={error} />
      <Field label="Current password" type="password" autoComplete="current-password" error={form.errors.current} {...form.bind('current')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" type="password" autoComplete="new-password" error={form.errors.next} {...form.bind('next')} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" error={form.errors.confirm} {...form.bind('confirm')} />
      </div>
      <Button type="submit" icon={KeyRound} loading={saving}>Update password</Button>
    </form>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { prefs, setPref, resetPrefs } = usePreferences();
  const navigate = useNavigate();

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Manage your profile, security and how the app behaves." />
      <div className="space-y-6">
        <Section title="Profile"><ProfileForm /></Section>

        <Section title="Account information">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-mute">Email</dt><dd className="text-ink">{user?.email}</dd></div>
            <div><dt className="text-xs text-mute">Member since</dt><dd className="text-ink">{formatDate(user?.createdAt)}</dd></div>
            <div><dt className="text-xs text-mute">User ID</dt><dd className="break-all font-mono text-xs text-ink">{user?.id}</dd></div>
            {user?.isMock && <div><dt className="mb-1 text-xs text-mute">Session</dt><dd><MockBadge label="Dev mock session" /></dd></div>}
          </dl>
        </Section>

        <Section title="Password" description="Use at least 8 characters with a letter and a number."><PasswordForm /></Section>

        <Section title="Preferences" description="Saved in this browser only.">
          <div className="divide-y-2 divide-line">
            <Toggle label="Sound effects" description="Chest, click and firework sounds." checked={prefs.soundEffects} onChange={(v) => setPref('soundEffects', v)} />
            <Toggle label="Fireworks on completion" description="Celebrate when the backend reports a finished structure." checked={prefs.fireworksOnComplete} onChange={(v) => setPref('fireworksOnComplete', v)} />
            <Toggle label="Reduce motion" description="Minimize animations across the app." checked={prefs.reduceMotion} onChange={(v) => setPref('reduceMotion', v)} />
            <div className="py-3 sm:max-w-xs">
              <SelectField label="Default projects view" value={prefs.projectsView} onChange={(e) => setPref('projectsView', e.target.value)} options={[{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }]} />
            </div>
          </div>
          <Button variant="ghost" icon={RotateCcw} className="mt-2" onClick={resetPrefs}>Reset to defaults</Button>
        </Section>

        <Section title="Session">
          <Button variant="danger" icon={LogOut} onClick={async () => { await logout(); navigate('/', { replace: true }); }}>Log out</Button>
        </Section>
      </div>
    </PageContainer>
  );
}
