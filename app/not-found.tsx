import Link from "next/link";

export default function RootNotFound() {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#030712] px-4 text-center text-slate-100">
        <main className="max-w-md rounded-2xl border border-white/10 bg-slate-950 p-8 space-y-4">
          <p className="font-mono text-xs text-sky-400">404</p>
          <h1 className="text-2xl font-bold text-white">Page not found</h1>
          <p className="text-sm text-slate-400">
            The requested route does not exist on GlobeConomy.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/en"
              className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
            >
              Return to Globe (EN)
            </Link>
            <Link
              href="/zh"
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              返回三维地球 (中文)
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
