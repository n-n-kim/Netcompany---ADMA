import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { resetPasswordApi } from '@/features/auth/api/auth.api';
import { Button, inputClass } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const mutation = useMutation({ mutationFn: () => resetPasswordApi(token, password), onSuccess: () => setTimeout(() => navigate('/auth/login', { replace: true }), 800) });
  const mismatch = confirm.length > 0 && password !== confirm;
  return (
    <div className="w-full max-w-[480px] rounded-xl border border-border-default bg-white px-8 py-9 shadow-sm">
      <div className="mb-6 flex size-11 items-center justify-center rounded-full bg-pine-50 text-pine-700"><KeyRound size={20} /></div>
      <h1 className="text-[22px] font-bold">Set a new password</h1>
      {!token ? <div className="mt-5 rounded-md bg-priority-high-bg p-3 text-[13px] text-priority-high">This reset link is missing its token. <Link className="underline" to="/auth/forgot-password">Request another link.</Link></div> : (
        <form className="mt-6 space-y-4" onSubmit={(event) => { event.preventDefault(); if (!mismatch) mutation.mutate(); }}>
          <label className="block text-[13px] font-semibold">New password<input className={`${inputClass} mt-1.5`} type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <label className="block text-[13px] font-semibold">Confirm password<input className={`${inputClass} mt-1.5`} type="password" minLength={8} required value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
          {mismatch && <p className="text-[12px] text-priority-high">Passwords do not match.</p>}
          {mutation.isError && <p className="text-[12px] text-priority-high">{apiErrorMessage(mutation.error, 'Could not reset password.')}</p>}
          {mutation.isSuccess && <p className="text-[12px] text-[#276749]">Password updated. Redirecting to sign in…</p>}
          <Button className="w-full" disabled={mutation.isPending || mismatch || password.length < 8}>{mutation.isPending ? 'Updating…' : 'Reset password'}</Button>
        </form>
      )}
    </div>
  );
}
