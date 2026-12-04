import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Tip = { text: string; left: number; top: number; place: 'top' | 'bottom' | 'right' };

const SELECTOR = '[data-tip],[title],button[aria-label],a[aria-label]';

/**
 * One app-wide tooltip layer. It upgrades every element that has a `title` (native tooltips are slow, unstyled and
 * invisible to keyboard users) and every icon-only button/link with an `aria-label`. Shows on mouse hover (short
 * delay) and on keyboard focus; hides on leave, blur, Escape, scroll or press. Skips touch input.
 */
export default function Tooltips() {
    const [tip, setTip] = useState<Tip | null>(null);
    const timer = useRef<number | undefined>(undefined);
    const current = useRef<Element | null>(null);

    useEffect(() => {
        // Icons everyone already reads (pencil, bin, X…) don't need a caption; the slim sidebar still gets them
        const OBVIOUS = new Set(['edit', 'delete', 'remove', 'close', 'cancel', 'save', 'add', 'view', 'download', 'rename', 'search', 'next', 'previous', 'back', 'reschedule', 'open menu', 'close menu', 'clear', 'dismiss']);
        const textOf = (el: Element): string => {
            const title = el.getAttribute('title');
            if (title) { el.setAttribute('data-tip', title); el.removeAttribute('title'); }
            const tipText = el.getAttribute('data-tip') || el.getAttribute('aria-label') || '';
            if (!tipText) return '';
            const norm = tipText.trim().toLowerCase();
            const visible = (el.textContent ?? '').trim().toLowerCase();
            // the control already says it in words (or the tooltip just repeats it)
            if (visible && (norm.includes(visible) || visible.includes(norm))) return '';
            if (!visible && OBVIOUS.has(norm) && !el.closest('aside')) return '';
            return tipText;
        };
        const hide = () => { window.clearTimeout(timer.current); current.current = null; setTip(null); };
        const show = (el: Element, delay: number) => {
            const text = textOf(el);
            if (!text) return;
            window.clearTimeout(timer.current);
            current.current = el;
            timer.current = window.setTimeout(() => {
                if (current.current !== el || !el.isConnected) return;
                const r = el.getBoundingClientRect();
                const inSidebar = !!el.closest('aside');
                const place = inSidebar ? 'right' : r.top > 48 ? 'top' : 'bottom';
                setTip({
                    text,
                    place,
                    left: place === 'right' ? r.right + 8 : Math.min(Math.max(r.left + r.width / 2, 80), window.innerWidth - 80),
                    top: place === 'right' ? r.top + r.height / 2 : place === 'top' ? r.top - 8 : r.bottom + 8,
                });
            }, delay);
        };
        const onOver = (e: PointerEvent) => {
            if (e.pointerType !== 'mouse') return;
            const el = (e.target as Element | null)?.closest?.(SELECTOR);
            if (!el) { hide(); return; }
            if (el !== current.current) show(el, 350);
        };
        const onFocus = (e: FocusEvent) => {
            const el = (e.target as Element | null)?.closest?.(SELECTOR);
            if (el && (el as HTMLElement).matches(':focus-visible')) show(el, 0);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
        document.addEventListener('pointerover', onOver);
        document.addEventListener('pointerdown', hide, true);
        document.addEventListener('focusin', onFocus);
        document.addEventListener('focusout', hide);
        document.addEventListener('keydown', onKey);
        window.addEventListener('scroll', hide, true);
        return () => {
            document.removeEventListener('pointerover', onOver);
            document.removeEventListener('pointerdown', hide, true);
            document.removeEventListener('focusin', onFocus);
            document.removeEventListener('focusout', hide);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('scroll', hide, true);
            window.clearTimeout(timer.current);
        };
    }, []);

    if (!tip || typeof document === 'undefined') return null;
    const transform = tip.place === 'right' ? 'translate(0, -50%)' : tip.place === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)';
    return createPortal(<div role="tooltip" style={{ left: tip.left, top: tip.top, transform }}
      className="pointer-events-none fixed z-[10200] max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium leading-snug text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
      {tip.text}
    </div>, document.body);
}
