import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const BASE_CLASSES =
  "group inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] cursor-pointer";

/**
 * Standardized Back / Kembali button used consistently across all pages.
 * Pass `to` for React Router navigation or `onClick` for button action.
 */
export default function BackButton({
  to,
  onClick,
  children,
  label = "Kembali",
  className = "",
  ...rest
}) {
  const content = (
    <>
      <ArrowLeft
        size={16}
        className="shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
      />
      <span>{children ?? label}</span>
    </>
  );

  const classes = `${BASE_CLASSES} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={classes} {...rest}>
      {content}
    </button>
  );
}
