import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLogin, type LoginBody } from '@/features/auth/hooks/useLogin';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas/login.schema';
import { Link } from 'react-router';
import { GoogleSignInButton } from './GoogleSignInButton';


/* ── Component ───────────────────────────────────────── */
export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const { login, isPending, error, isError } = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = (values: LoginFormValues) => {
    login(values as LoginBody);
  };

  return (
    <div className="w-full max-w-[480px] mx-auto">
      {/* Card */}
      <div className="bg-white rounded-xl border border-border-default shadow-[0_2px_12px_rgba(16,54,51,0.08)] px-8 py-10">

        {/* Heading */}
        <h1 className="text-[22px] font-bold text-text-primary tracking-[-0.01em] mb-8 text-center">
          After Dark Sign-in
        </h1>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>

          {/* Corporate Email */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-[13px] font-semibold text-text-primary">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="example@gmail.com"
              {...register('email')}
              className={cn(
                'h-[42px] w-full rounded-md border bg-white',
                'px-3 text-[14px] text-text-primary outline-none transition-all duration-150',
                'placeholder:text-text-muted',
                errors.email
                  ? 'border-priority-high focus:border-priority-high focus:ring-2 focus:ring-priority-high/10'
                  : 'border-border-default focus:border-pine-700 focus:ring-2 focus:ring-pine-700/10',
              )}
            />
            {errors.email && (
              <p className="text-[12px] text-priority-high">{errors.email.message}</p>
            )}
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-[13px] font-semibold text-text-primary">
                Password
              </label>
              <Link
                to="/auth/forgot-password"
                className="text-[13px] text-pine-700 font-medium hover:underline cursor-pointer bg-transparent border-none p-0"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
                className={cn(
                  'h-[42px] w-full rounded-md border bg-white',
                  'px-3 pr-10 text-[14px] text-text-primary outline-none transition-all duration-150',
                  'placeholder:text-text-muted',
                  errors.password
                    ? 'border-priority-high focus:border-priority-high focus:ring-2 focus:ring-priority-high/10'
                    : 'border-border-default focus:border-pine-700 focus:ring-2 focus:ring-pine-700/10',
                )}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors cursor-pointer bg-transparent border-none p-0"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {errors.password && (
              <p className="text-[12px] text-priority-high">{errors.password.message}</p>
            )}
          </div>

          {/* API Error */}
          {isError && error && (
            <p className="text-[13px] text-priority-high bg-priority-high-bg px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isPending}
            className={cn(
              'h-[46px] w-full rounded-lg bg-pine-800 text-white text-[14px] font-semibold',
              'transition-all duration-150 cursor-pointer border-none mt-1',
              'hover:bg-pine-700 active:scale-[0.99]',
              isPending && 'opacity-60 cursor-not-allowed',
            )}
          >
            {isPending ? 'Signing in…' : 'Sign in'}
          </button>

        </form>

        {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
          <>
            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-text-muted"><span className="h-px flex-1 bg-border-default" />or<span className="h-px flex-1 bg-border-default" /></div>
            <GoogleSignInButton />
          </>
        )}
      </div>
    </div>
  );
}
