import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export default function Button({ variant = 'secondary', size, loading = false, icon: Icon, to, className = '', children, disabled, type = 'button', ...rest }) {
  const cls = `btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`;
  const content = (
    <>
      {loading ? <Loader2 size={size === 'sm' ? 14 : 16} className="animate-spin" /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </>
  );
  if (to && !disabled) return <Link to={to} className={cls} {...rest}>{content}</Link>;
  return <button type={type} className={cls} disabled={disabled || loading} {...rest}>{content}</button>;
}
