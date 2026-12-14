import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { adminsApi } from '../api/endpoints';
import { FormError } from '../components/ui';

const EMPTY = { firstName: '', lastName: '', email: '', password: '', confirm: '' };

export function AdministratorsPage() {
  const [form, setForm] = useState(EMPTY);
  const [mismatch, setMismatch] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => adminsApi.create({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      password: form.password,
    }),
    onSuccess: account => {
      setCreated(`${account.firstName} ${account.lastName}`);
      setForm(EMPTY);
    },
  });

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(current => ({ ...current, [key]: e.target.value }));
    setCreated(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) return;
    if (form.password !== form.confirm) { setMismatch(true); return; }
    setMismatch(false);
    create.mutate();
  };

  const ready = form.firstName.trim() && form.lastName.trim() && form.email.trim() && form.password.length >= 8 && form.confirm;

  return (
    <>
      <div className="page-header"><h1>Administrators</h1></div>
      <section className="card narrow">
        <h2>Add an administrator</h2>
        <p className="muted">The new administrator can sign in to this portal straight away. Share the password with them securely.</p>

        {created ? <div className="alert alert-success" role="status">Administrator created: {created}</div> : null}
        <FormError error={create.error} />
        {mismatch ? <div className="alert alert-error" role="alert">The passwords do not match.</div> : null}

        <form onSubmit={submit} noValidate>
          <div className="grid-2">
            <label className="field"><span>First name</span><input value={form.firstName} onChange={set('firstName')} maxLength={100} autoComplete="off" /></label>
            <label className="field"><span>Last name</span><input value={form.lastName} onChange={set('lastName')} maxLength={100} autoComplete="off" /></label>
          </div>
          <label className="field"><span>Email</span><input type="email" value={form.email} onChange={set('email')} maxLength={255} autoComplete="off" /></label>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="admin-password">Password</label>
              <input id="admin-password" type="password" value={form.password} onChange={set('password')} maxLength={72} autoComplete="new-password" aria-describedby="admin-password-hint" />
              <small id="admin-password-hint" className="muted">At least 8 characters.</small>
            </div>
            <label className="field"><span>Confirm password</span><input type="password" value={form.confirm} onChange={set('confirm')} maxLength={72} autoComplete="new-password" /></label>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!ready || create.isPending}>
            {create.isPending ? 'Creating…' : 'Create administrator'}
          </button>
        </form>
      </section>
    </>
  );
}
