const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validateEmail = (v) => {
  if (!v.trim()) return 'Email is required.';
  return EMAIL.test(v.trim()) ? '' : 'Enter a valid email address.';
};

export const validatePassword = (v) => {
  if (!v) return 'Password is required.';
  if (v.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Include at least one letter and one number.';
  return '';
};

export const validateName = (v) => {
  if (!v.trim()) return 'Name is required.';
  return v.trim().length < 2 ? 'Name must be at least 2 characters.' : '';
};

export const validateConfirm = (pw, confirm) => (confirm === pw ? '' : 'Passwords do not match.');

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
