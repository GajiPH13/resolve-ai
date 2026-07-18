import { Suspense } from 'react';
export default function ResetLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p>Loading reset form…</p>
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
