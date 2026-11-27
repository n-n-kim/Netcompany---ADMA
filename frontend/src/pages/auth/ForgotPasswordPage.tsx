import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { Mail, ArrowLeft } from 'lucide-react';
import { forgotPasswordApi } from '@/features/auth/api/auth.api';
import { Button, inputClass } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: forgotPasswordApi });
  return (
    <div className="w-full max-w-[480px] rounded-xl border border-border-default bg-white px-8 py-9 shadow-sm">
      <div className="mb-6 flex size-11 items-center justify-center rounded-full bg-pine-50 text-pine-700"><Mail size={20} /></div>
      <h1 className="text-[22px] font-bold">Forgot password</h1>
      <p className="mt-2 text-[13px] leading-5 text-text-muted">Enter your ADMA email. If the account exists, a reset link will be created and will expire after 30 minutes.</p>
      {!mutation.isSuccess ? (
        <form className="mt-6 space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(email); }}>
          <label className="block text-[13px] font-semibold">Email<input className={`${inputClass} mt-1.5`} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mutation.isError && <p className="text-[12px] text-priority-high">{apiErrorMessage(mutation.error, 'Could not start password reset.')}</p>}
          <Button className="w-full" disabled={mutation.isPending}>{mutation.isPending ? 'Creating reset request…' : 'Continue'}</Button>
        </form>
      ) : (
        <div className="mt-6 rounded-lg border border-[#9AE6B4] bg-[#F0FFF4] p-4 text-[13px] text-[#276749]">
          <b>Reset request created.</b><p className="mt-1">For security, the same response is shown for every email.</p>
          {mutation.data.resetToken && <Link className="mt-3 inline-block font-semibold underline" to={`/auth/reset-password?token=${mutation.data.resetToken}`}>Open local development reset link</Link>}
        </div>
      )}
      <Link to="/auth/login" className="mt-6 inline-flex items-center gap-1 text-[13px] font-semibold text-pine-700"><ArrowLeft size={14} /> Back to sign in</Link>
    </div>
  );
}
