import { redirect } from 'next/navigation';
import { userClient } from '@/lib/supabase';

async function signIn(formData: FormData) {
  'use server';
  const sb = await userClient();
  const { error } = await sb.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
  if (error) redirect('/login?error=1');
  redirect('/');
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; denied?: string }> }) {
  const params = await searchParams;
  return (
    <main className="login">
      <div className="kente" />
      <h1>Rent Alert Admin</h1>
      <p className="muted">For the verification and moderation team.</p>
      {params.error ? <p className="error">That email or password is not right.</p> : null}
      {params.denied ? <p className="error">This account is not an admin.</p> : null}
      <form action={signIn}>
        <label>
          Email
          <br />
          <input name="email" type="email" required autoComplete="email" style={{ width: '100%' }} />
        </label>
        <label>
          Password
          <br />
          <input name="password" type="password" required autoComplete="current-password" style={{ width: '100%' }} />
        </label>
        <button className="primary" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
