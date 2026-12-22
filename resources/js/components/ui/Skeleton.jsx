import React, { useState } from "react";

/**
 * Base shimmer skeleton block.
 */
export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-xl ${className}`}
    />
  );
}

/**
 * Image with built-in shimmer skeleton placeholder that fades out smoothly once loaded.
 */
export function SkeletonImage({
  src,
  alt = "",
  className = "",
  wrapperClassName = "",
  loading = "lazy",
  decoding = "async",
  ...rest
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="skeleton-shimmer absolute inset-0 h-full w-full"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`${className} transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        {...rest}
      />
    </div>
  );
}

/**
 * Full dashboard skeleton matching SuperAdminDashboard (welcome banner + 8 Divisi cards + stats).
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome Banner Skeleton */}
      <Skeleton className="h-24 sm:h-28 w-full rounded-2xl sm:rounded-3xl" />

      {/* Divisi Grid Skeleton */}
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200/70 bg-white/80 p-4 sm:p-5 md:p-6 lg:p-8 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-7 w-28 rounded-lg" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-36 rounded-xl" />
            <Skeleton className="h-9 w-40 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="relative overflow-hidden rounded-2xl sm:rounded-3xl"
            >
              <Skeleton className="h-36 sm:h-40 md:h-44 lg:h-48 xl:h-56 w-full rounded-none" />
              <div className="absolute top-3 right-3">
                <div className="h-6 w-20 rounded-full bg-white/25" />
              </div>
              <div className="absolute bottom-4 left-4 right-4 space-y-2">
                <div className="h-5 w-2/3 rounded-md bg-white/30" />
                <div className="h-3.5 w-1/2 rounded-md bg-white/25" />
                <div className="h-7 w-20 rounded-lg bg-white/25" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stat Cards Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/70 bg-white/80 p-4 sm:p-5 space-y-3"
          >
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-lg" />
            <Skeleton className="h-3 w-32 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Card grid skeleton for Karyawan, Inventory, and Logistics Inventory pages.
 */
export function CardGridSkeleton({ count = 8, showHeader = true }) {
  return (
    <div className="space-y-6 p-3 sm:p-4 lg:p-6">
      {showHeader && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48 rounded-lg" />
            <Skeleton className="h-4 w-64 rounded-md" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-52 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-4 space-y-3 shadow-xs"
          >
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4 rounded-md" />
            <Skeleton className="h-3.5 w-1/2 rounded-md" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Table skeleton for list/table views (Cuti, Approval, Target, Pembelian, etc.).
 */
export function TableSkeleton({ rows = 6, cols = 5, withHeader = false }) {
  return (
    <div className={withHeader ? "p-3 sm:p-4 lg:p-6 space-y-5" : "p-4 sm:p-6 space-y-4"}>
      {withHeader && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52 rounded-lg" />
            <Skeleton className="h-4 w-40 rounded-md" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      )}
      <div className="space-y-3">
        {/* Table header row */}
        <div
          className="grid gap-3 pb-2 border-b border-slate-100"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-4 w-3/4 rounded-md" />
          ))}
        </div>
        {/* Table body rows */}
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid items-center gap-3 py-2 border-b border-slate-100/70 last:border-0"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton
                key={c}
                className={`h-4 rounded-md ${
                  c === 0 ? "w-5/6" : c === cols - 1 ? "w-16" : "w-2/3"
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Lightweight route-transition fallback for React.lazy + Suspense.
 */
export function PageRouteFallback() {
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52 rounded-lg" />
          <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-4 sm:p-6 shadow-xs">
        <TableSkeleton rows={5} cols={4} />
      </div>
    </div>
  );
}
