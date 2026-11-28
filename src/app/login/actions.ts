'use server';

import { AuthError } from 'next-auth';
import { signIn } from '@/auth';

export async function signInAction(_prev: string | null, formData: FormData): Promise<string | null> {
  try {
    await signIn('credentials', {
      email: String(formData.get('email') ?? ''),
      password: String(formData.get('password') ?? ''),
      redirectTo: '/dashboard',
    });
    return null;
  } catch (err) {
    if (err instanceof AuthError) {
      return err.type === 'CredentialsSignin'
        ? 'Invalid email or password'
        : 'Something went wrong. Try again.';
    }
    throw err;
  }
}
