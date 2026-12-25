'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import { getRedirectPathForRole } from '@/lib/auth';
import { InstituteLogo } from '@/components/icons/Icons';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkExistingSession() {
      try {
        const data = await fetchApi('/auth/me', { cache: 'no-store' });
        if (!active) return;
        const target =
          data?.user?.redirectPath || getRedirectPathForRole(data?.user?.role);
        router.replace(target);
      } catch {
        if (active) setCheckingSession(false);
      }
    }

    checkExistingSession();
    return () => {
      active = false;
    };
  }, [router]);

  function validate() {
    const errors = {};
    const email = form.email.trim();

    if (!email) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!form.password) {
      errors.password = 'Password is required.';
    }

    return errors;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (formError) setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validate();

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields below.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    setFieldErrors({});

    try {
      const data = await fetchApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const redirectPath =
        data?.redirectPath || getRedirectPathForRole(data?.user?.role);
      router.replace(redirectPath);
      router.refresh();
    } catch (error) {
      if (Array.isArray(error?.details) && error.details.length > 0) {
        const mapped = {};
        for (const item of error.details) {
          if (item?.field && item?.message) {
            mapped[item.field] = item.message;
          }
        }
        setFieldErrors(mapped);
      }

      if (error?.name === 'TypeError') {
        setFormError(
          'Unable to reach the server. Please make sure the backend is running.'
        );
      } else {
        setFormError(
          error?.message || 'Login failed. Please check your credentials.'
        );
      }
      setIsSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-admin" />
        <p className="mt-4 text-sm font-medium text-slate-600">
          Checking your session...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
      {/* Three-role accent bar */}
      <div className="grid h-1.5 grid-cols-3">
        <div className="bg-admin" />
        <div className="bg-teacher" />
        <div className="bg-student" />
      </div>

      <div className="p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex justify-center">
            <InstituteLogo
              className="h-12 w-12"
              bgColor="#172554"
              accentColor="#93C5FD"
            />
          </div>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-admin-secondary">
            Feni Government Polytechnic Institute
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Sign in to your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            One unified portal for Admin, Teacher, and Student accounts.
          </p>
        </div>

        {/* Role color legend */}
        <div className="mt-5 flex items-center justify-center gap-4 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-admin" />
            Admin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teacher" />
            Teacher
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-student" />
            Student
          </span>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-slate-700"
            >
              Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={handleChange}
              placeholder="name@fenipoly.edu.bd"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
                fieldErrors.email
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-admin focus:ring-admin/20'
              }`}
            />
            {fieldErrors.email && (
              <p
                id="login-email-error"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-xs font-semibold text-admin-secondary hover:underline focus:outline-none focus:ring-2 focus:ring-admin/20"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'login-password-error' : undefined
              }
              className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
                fieldErrors.password
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-admin focus:ring-admin/20'
              }`}
            />
            {fieldErrors.password && (
              <p
                id="login-password-error"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-admin px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-admin-secondary focus:outline-none focus:ring-2 focus:ring-admin/30 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting && (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                aria-hidden="true"
              />
            )}
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-600">
          Public registration is disabled. Teacher and student accounts are
          issued by the institute administrator.
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-xs font-medium text-slate-500 transition hover:text-admin"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
