import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { changePasswordApi } from '@/features/auth/api/auth.api';
import { Button, Card, inputClass } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';
import { useLogout } from '@/features/auth';

export default function ChangePasswordPage() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const { signOut } = useLogout();
  const mutation = useMutation({ mutationFn: () => changePasswordApi(currentPassword, newPassword), onSuccess: () => setTimeout(signOut, 800) });
  const mismatch = confirm.length > 0 && newPassword !== confirm;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <div><p className="text-[12px] text-text-muted">Account / Security</p><h1 className="mt-1 text-[24px] font-bold">Change password</h1><p className="mt-1 text-[13px] text-text-muted">Changing your password revokes all refresh sessions and signs you in again.</p></div>
      <Card className="p-6">
        <div className="mb-5 flex items-center gap-2 text-pine-700"><ShieldCheck size={20} /><b>Account security</b></div>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (!mismatch) mutation.mutate(); }}>
          <label className="block text-[13px] font-semibold">Current password<input className={`${inputClass} mt-1.5`} type="password" required value={currentPassword} onChange={(event) => setCurrent(event.target.value)} /></label>
          <label className="block text-[13px] font-semibold">New password<input className={`${inputClass} mt-1.5`} type="password" minLength={8} required value={newPassword} onChange={(event) => setNext(event.target.value)} /></label>
          <label className="block text-[13px] font-semibold">Confirm new password<input className={`${inputClass} mt-1.5`} type="password" minLength={8} required value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
          {mismatch && <p className="text-[12px] text-priority-high">Passwords do not match.</p>}
          {mutation.isError && <p className="text-[12px] text-priority-high">{apiErrorMessage(mutation.error, 'Could not change password.')}</p>}
          {mutation.isSuccess && <p className="text-[12px] text-[#276749]">Password changed. Signing out…</p>}
          <Button disabled={mutation.isPending || mismatch || newPassword.length < 8}>{mutation.isPending ? 'Saving…' : 'Change password'}</Button>
        </form>
      </Card>
    </div>
  );
}
