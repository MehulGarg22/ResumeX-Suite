import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './loginAuth/authContext';
import type { Challenge } from './loginAuth/auth';
import { Screen } from './resumes/WorkspaceLayout';
import { errorText } from '../services/api';
import { ArrowUpRight, FileText, GitBranch, History } from 'lucide-react';
import { LoadingMark, LoadingState } from './resumes/LoadingState';

export default function LandingPage() {
  const auth = useAuth();
  const location = useLocation();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const destination = location.state?.from;
  if (auth.owner) return <Navigate replace to={typeof destination === 'string' && /^\/resume\/[\w-]+$/.test(destination) ? destination : '/dashboard'} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    setBusy(true); setFailure('');
    try {
      if (!challenge) setChallenge(await auth.signIn(value('email'), value('password')));
      else if (challenge.kind === 'password') {
        if (value('password') !== value('confirm')) throw new Error('The new passwords must match.');
        const fields = Object.fromEntries(challenge.fields.map(name => [name, value('attribute-' + name)]));
        setChallenge(await auth.completeNewPassword(challenge, value('password'), fields));
      } else setChallenge(await auth.completeMfa(challenge, value('code')));
    } catch (e) { setFailure(errorText(e)); }
    finally { setBusy(false); }
  }

  const title = !challenge ? 'Sign in to your workspace' : challenge.kind === 'password' ? 'Set your new password' : 'Verify your sign-in';
  return <Screen title={title} introduction={<>
    <span className="eyebrow">A WORKSPACE FOR WHAT COMES NEXT</span>
    <h2>One career.<br /><span>Every possibility.</span></h2>
    <p>Bring your experience together. Shape a resume for every opportunity. Keep the story yours.</p>
    <div className="auth-document-art" aria-hidden="true">
      <div className="art-note"><ArrowUpRight /> YOUR NEXT CHAPTER</div>
      <div className="art-sheet"><div className="art-monogram">R<span>X</span></div><b>Your experience,<br />beautifully composed.</b><i /><i /><i /><em>EXPERIENCE</em><i /><i /><i /><em>EDUCATION & CREDENTIALS</em><i /><i /></div>
      <div className="art-caption"><span /> One master. Unlimited possibilities.</div>
    </div>
    <div className="auth-value-list"><span><FileText /> Build a master</span><span><GitBranch /> Tailor each application</span><span><History /> Keep every version</span></div>
  </>}>
    <p className="auth-description">Your resumes, tailored applications and saved versions, all in one place.</p>
    <form key={challenge?.kind || 'login'} onSubmit={submit} className="login-form">
      {!challenge && <label className="field">Email<input name="email" type="email" autoComplete="username" required /></label>}
      {(!challenge || challenge.kind === 'password') && <label className="field">{challenge ? 'New password' : 'Password'}
        <input name="password" type="password" autoComplete={challenge ? 'new-password' : 'current-password'} required /></label>}
      {challenge?.kind === 'password' && <>
        <label className="field">Confirm new password<input name="confirm" type="password" autoComplete="new-password" required /></label>
        {challenge.fields.map(name => <label className="field" key={name}>{name}<input name={'attribute-' + name} required /></label>)}
      </>}
      {challenge && challenge.kind !== 'password' && <label className="field">
        {challenge.kind === 'SMS_MFA' ? 'Text message code' : 'Authenticator code'}
        <input name="code" autoComplete="one-time-code" inputMode="numeric" required /></label>}
      {(failure || auth.error) && <p className="notice error" role="alert">{failure || auth.error}</p>}
      <button className="primary" disabled={busy} aria-busy={busy}>{busy && <LoadingMark />}{challenge ? 'Continue' : 'Sign in'}</button>
      {busy && <LoadingState inline title={challenge ? 'Verifying your sign-in…' : 'Signing in to your workspace…'} />}
      {challenge && <button type="button" disabled={busy} onClick={() => { setChallenge(null); setFailure(''); }}>Back to sign in</button>}
    </form>
    <p className="auth-footnote">A focused workspace. Your content stays under your control.</p>
  </Screen>;
}
