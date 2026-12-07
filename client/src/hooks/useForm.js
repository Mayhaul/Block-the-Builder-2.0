import { useState } from 'react';

// Minimal form state with per-field validators: { field: (value, allValues) => 'error' | '' }
export default function useForm(initial, validators) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});

  const errorsFor = (vals) =>
    Object.fromEntries(Object.keys(validators).map((k) => [k, validators[k](vals[k], vals)]));
  const errors = errorsFor(values);
  const visible = Object.fromEntries(Object.keys(errors).map((k) => [k, touched[k] ? errors[k] : '']));

  return {
    values,
    errors: visible,
    bind: (name) => ({
      name,
      value: values[name],
      onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
      onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    }),
    // Marks every field touched and reports whether the form is valid.
    validate: () => {
      setTouched(Object.fromEntries(Object.keys(validators).map((k) => [k, true])));
      return !Object.values(errorsFor(values)).some(Boolean);
    },
    reset: () => { setValues(initial); setTouched({}); },
  };
}
