import { memo, ReactNode, ButtonHTMLAttributes, AnchorHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
interface GradientButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
    className?: string;
    href?: string;
}
/** Solid brand-gradient call-to-action button (no animation). */
function GradientButton({ children, className, href, ...props }: GradientButtonProps) {
    const classes = cn('inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors', 'bg-teal-600 hover:bg-teal-700', 'text-white shadow-sm', className);
    if (href) {
        const anchorProps = props as AnchorHTMLAttributes<HTMLAnchorElement>;
        return (<a href={href} className={classes} {...anchorProps}>{children}</a>);
    }
    return (<button className={classes} {...props}>{children}</button>);
}
export default memo(GradientButton);
