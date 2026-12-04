import * as React from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "checked"> {
    checked: boolean | "indeterminate";
    onCheckedChange: (checked: boolean) => void;
}

/** The app's checkbox: a rounded teal box with a drawn tick (a dash when only some rows are selected). Fully keyboard accessible. */
const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(({ checked, onCheckedChange, className, disabled, ...props }, ref) => {
    const on = checked === true || checked === "indeterminate";
    return (<button ref={ref} type="button" role="checkbox" aria-checked={checked === "indeterminate" ? "mixed" : checked} disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onCheckedChange(checked !== true); }}
      className={cn("inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
        on ? "border-teal-600 bg-teal-600 text-white" : "border-slate-400 bg-transparent hover:border-teal-600 dark:border-slate-500", className)} {...props}>
      {checked === "indeterminate" ? <Minus className="h-3 w-3" strokeWidth={3} /> : checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
    </button>);
});
Checkbox.displayName = "Checkbox";
export { Checkbox };
