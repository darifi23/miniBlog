import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export const Loading = ({ label = 'Loading stories…' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-24" role="status" aria-live="polite">
    <Loader2 size={36} className="animate-spin text-gold-700" aria-hidden="true" />
    <p className="text-sm font-medium text-charcoal-500">{label}</p>
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="mx-auto my-16 max-w-md rounded-2xl border border-red-200 bg-red-50 p-8 text-center" role="alert">
    <AlertCircle size={32} className="mx-auto text-red-700" aria-hidden="true" />
    <p className="mt-3 font-medium text-red-900">{message}</p>
    {onRetry && <button type="button" onClick={onRetry} className="btn-primary mt-5">Try again</button>}
  </div>
);

export const EmptyState = ({ title, message, children }) => (
  <div className="rounded-3xl border border-dashed border-bone-400 bg-bone-50 px-6 py-16 text-center">
    <Inbox size={36} className="mx-auto text-charcoal-300" aria-hidden="true" />
    <h2 className="mt-4 font-serif text-2xl font-bold">{title}</h2>
    <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-charcoal-500">{message}</p>
    {children && <div className="mt-6">{children}</div>}
  </div>
);

export const SkeletonGrid = ({ count = 6 }) => (
  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="card overflow-hidden">
        <div className="aspect-[16/10] animate-pulse bg-bone-200" />
        <div className="space-y-3 p-5">
          <div className="h-3 w-1/3 animate-pulse rounded bg-bone-200" />
          <div className="h-6 w-full animate-pulse rounded bg-bone-200" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-bone-200" />
        </div>
      </div>
    ))}
  </div>
);
