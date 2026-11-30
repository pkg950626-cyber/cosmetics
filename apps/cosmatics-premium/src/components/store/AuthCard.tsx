import { Link } from '@tanstack/react-router';
import { Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { loginWithRedirect } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { useMe } from '../../lib/queries';

const COPY = {
  login: { eyebrow: 'Welcome back', title: 'Sign in', body: 'Enter your email on the next screen and we will send you a secure one-time code. No password needed.', cta: 'Continue with email' },
  register: { eyebrow: 'Join the house', title: 'Create your account', body: 'Your account is created the first time you sign in with your email — track orders, save your wishlist and check out faster.', cta: 'Create account with email' },
  forgot: { eyebrow: 'Account access', title: 'Forgot your password?', body: 'Good news — there is no password to forget. We sign you in with a one-time code sent to your email each time. Just continue below.', cta: 'Email me a sign-in code' },
};

export function AuthCard({ mode }: { mode: keyof typeof COPY }) {
  const me = useMe();
  const c = COPY[mode];
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <div className="rounded-sm border border-border bg-card p-10 text-center shadow-lg">
        <Sparkles className="mx-auto h-8 w-8 text-accent" />
        <p className="eyebrow mt-6">{c.eyebrow}</p>
        <h1 className="display mt-2 text-4xl">{me ? 'You are signed in' : c.title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{me ? `Signed in as ${me.email}.` : c.body}</p>
        {me ? <Button asChild size="lg" className="mt-8 w-full rounded-sm"><Link to="/account">Go to my account</Link></Button>
          : <Button size="lg" className="mt-8 w-full rounded-sm text-xs uppercase tracking-[0.2em]" onClick={() => loginWithRedirect({ redirectUrl: '/account' })}><Mail className="mr-2 h-4 w-4" />{c.cta}</Button>}
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />Secure passwordless sign-in</p>
        {!me && <div className="mt-6 flex justify-center gap-4 text-xs uppercase tracking-widest">
          {mode !== 'login' && <Link to="/login" className="underline-offset-4 hover:underline">Sign in</Link>}
          {mode !== 'register' && <Link to="/register" className="underline-offset-4 hover:underline">Create account</Link>}
          {mode !== 'forgot' && <Link to="/forgot-password" className="underline-offset-4 hover:underline">Trouble signing in?</Link>}
        </div>}
      </div>
    </div>
  );
}
