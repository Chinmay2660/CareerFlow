import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** A collapsible section (replaces the browser's <details>): same look as the rest of the form, animated chevron. */
export function Disclosure({ title, defaultOpen = false, className, children }: { title: React.ReactNode; defaultOpen?: boolean; className?: string; children: React.ReactNode }) {
    const [open, setOpen] = React.useState(defaultOpen);
    const id = React.useId();
    return (<div className={cn("rounded-lg border border-slate-200 dark:border-slate-800", className)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm font-medium text-slate-700 dark:text-slate-200">
        {title}<ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div id={id} className="border-t border-slate-100 px-3 pb-3 pt-3 dark:border-slate-800">{children}</div>}
    </div>);
}
