import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

/** A menu of links. Opens on click; closes on Escape, outside click, focus leaving, or navigation. */
export function Dropdown({ label, items }: { label: string; items: [to: string, text: string][] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.key]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="flex min-h-11 w-full items-center gap-1 rounded-lg px-3 font-semibold hover:underline"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {label} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {/* Stacked inside the menu on phones; floating panel on wider screens. */}
      <ul
        id={id}
        hidden={!open}
        className="rounded-xl border-2 border-glacier bg-surface py-1 shadow-lg md:absolute md:left-0 md:z-20 md:min-w-56"
      >
        {items.map(([to, text]) => (
          <li key={to}>
            <Link className="block px-4 py-2.5 hover:bg-glacier-soft" to={to} onClick={() => setOpen(false)}>
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
