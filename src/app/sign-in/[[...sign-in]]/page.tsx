import { SignIn } from '@clerk/nextjs';

export default function SignInPage(): React.JSX.Element {
  return (
    <main className="flex h-screen items-center justify-center bg-amber-50">
      <SignIn path="/sign-in" fallbackRedirectUrl="/dashboard" />
    </main>
  );
}
