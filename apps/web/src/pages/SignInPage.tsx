import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { signInProblem, type Session, type SignInProblem } from '@carevisit/shared';
import { Button } from '../components/Button';
import { Checkbox, PasswordField, TextField } from '../components/Field';
import { House } from '../components/House';
import { Logo } from '../components/Logo';
import { api } from '../lib/api';
import { saveSession } from '../lib/session';
import { useMedia } from '../lib/use-media';

const problems: Record<SignInProblem, string> = {
  wrong: 'That email or password is not right. Check both and try again.',
  wait: 'Too many tries. Wait 15 minutes, then try again.',
  offline: 'CareVisit can’t be reached. Check your connection and try again.',
  other: 'Something went wrong. Try again.',
};
const PHONE_ACCOUNT =
  'This account is for the CareVisit phone app. The dashboard is for office staff.';

/** Time to see the door open before the dashboard appears. */
const WELCOME_MS = 1200;

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export function SignInPage() {
  const narrow = useMedia('(max-width: 820px)');
  const calm = useMedia('(prefers-reduced-motion: reduce)');
  const [welcome, setWelcome] = useState<Session | null>(null);
  const [needsHelp, setNeedsHelp] = useState(false);

  const attempt = useMutation({
    mutationFn: (signIn: () => Promise<Session>) => signIn(),
    onSuccess: (session) => {
      if (session.user.role === 'coordinator') setWelcome(session);
    },
  });
  const options = useQuery({
    queryKey: ['sign-in-options'],
    queryFn: ({ signal }) => api.signInOptions(signal),
  });

  useEffect(() => {
    if (!welcome) return;
    const timer = setTimeout(
      () => {
        saveSession(welcome);
      },
      calm ? 0 : WELCOME_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [welcome, calm]);

  const problem = attempt.isError ? signInProblem(attempt.error) : null;
  const message = problem
    ? problems[problem]
    : attempt.isSuccess && !welcome
      ? PHONE_ACCOUNT
      : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    attempt.mutate(() =>
      api.login({
        email: String(form.get('email')),
        password: String(form.get('password')),
        keepSignedIn: form.has('keepSignedIn'),
      }),
    );
  }

  return (
    <div className="grid min-h-dvh grid-cols-[minmax(400px,5fr)_7fr] p-4 max-[820px]:grid-cols-1 max-[820px]:grid-rows-[300px_1fr] max-[820px]:p-3">
      <title>Sign in · CareVisit</title>
      <main className="flex flex-col px-10 pt-4 pb-3 max-[820px]:order-last max-[820px]:px-3">
        <div className="max-[820px]:hidden">
          <Logo />
        </div>

        <div className="m-auto w-full max-w-96 py-6 max-[820px]:mt-0">
          {welcome ? (
            <div role="status">
              <h1 className="text-4xl font-semibold tracking-tight">
                Welcome back, {welcome.user.name.split(' ')[0]}
              </h1>
              <p className="mt-2 text-base text-soft">Opening today’s visits.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <h1 className="text-4xl font-semibold tracking-tight">{greeting()}</h1>
              <p className="mt-2 mb-7 text-base text-soft">
                Sign in to see today’s visits and what needs your attention.
              </p>
              <p
                role="alert"
                className="mb-5 rounded-2xl bg-alert-fill px-[18px] py-3 font-medium text-alert empty:hidden"
              >
                {message}
              </p>
              <div className="grid gap-[18px]">
                <TextField
                  label="Work email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@agency.com"
                  required
                  invalid={problem === 'wrong'}
                />
                <PasswordField
                  label="Password"
                  name="password"
                  autoComplete="current-password"
                  required
                  invalid={problem === 'wrong'}
                />
              </div>
              <div className="mt-2 mb-3.5 flex flex-wrap items-center justify-between gap-x-4">
                <Checkbox label="Keep me signed in" name="keepSignedIn" defaultChecked />
                <button
                  type="button"
                  aria-expanded={needsHelp}
                  onClick={() => {
                    setNeedsHelp(!needsHelp);
                  }}
                  className="min-h-11 cursor-pointer font-semibold underline decoration-[1.5px] underline-offset-[3px]"
                >
                  Forgot password?
                </button>
              </div>
              {needsHelp ? (
                <p className="mb-4 rounded-[14px] bg-fill px-4 py-3">
                  Ask your agency’s CareVisit admin. They can set a new password for you.
                </p>
              ) : null}
              <Button
                type="submit"
                busy={attempt.isPending}
                className="min-h-[52px] w-full text-base"
              >
                {attempt.isPending ? 'Signing in' : 'Sign in'}
              </Button>
              {options.data?.demo ? (
                <>
                  <p className="my-5 flex items-center gap-3.5 text-sm text-soft before:h-px before:flex-1 before:bg-hair after:h-px after:flex-1 after:bg-hair">
                    Just looking around?
                  </p>
                  <Button
                    look="quiet"
                    disabled={attempt.isPending}
                    onClick={() => {
                      attempt.mutate(api.demoLogin);
                    }}
                    className="min-h-[52px] w-full text-base"
                  >
                    Open the demo agency
                  </Button>
                </>
              ) : null}
            </form>
          )}
        </div>

        <p className="text-sm text-soft">
          Are you a caregiver? Sign in on the CareVisit phone app.
        </p>
      </main>
      <div className="sticky top-4 h-[calc(100dvh-2rem)] overflow-hidden rounded-[28px] bg-[#d3e8f2] max-[820px]:relative max-[820px]:top-0 max-[820px]:h-auto max-[820px]:rounded-3xl">
        <House
          open={welcome !== null}
          viewBox={narrow ? '-60 380 920 400' : '40 10 720 900'}
          className="absolute inset-0 size-full"
        />
      </div>
    </div>
  );
}
