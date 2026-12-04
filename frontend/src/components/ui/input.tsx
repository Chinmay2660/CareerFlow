import * as React from "react";
import { cn } from "@/lib/utils";
import { DateField, TimeField } from "./date-time-fields";
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
}
const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
    if (type === "date")
        return <DateField ref={ref} className={className} {...props}/>;
    if (type === "time")
        return <TimeField ref={ref} className={className} {...props}/>;
    return (<input type={type} className={cn("block h-12 w-full max-w-full rounded-lg border border-input bg-background px-4 py-3 text-base text-foreground", "placeholder:text-muted-foreground", "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ring-offset-background", "disabled:cursor-not-allowed disabled:opacity-50", "transition-colors", "min-w-0", className)} ref={ref} {...props} onWheel={(e) => { if (type === "number") e.currentTarget.blur(); props.onWheel?.(e); }}/>);
});
Input.displayName = "Input";
export { Input };
