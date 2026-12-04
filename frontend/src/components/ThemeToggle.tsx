import { useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../contexts/ThemeContext';
import { FloatingPanel } from './ui/floating';
import { cn } from '@/lib/utils';

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
];

/** Theme menu: Light, Dark, or follow the device. */
export default function ThemeToggle() {
    const { theme, preference, setPreference } = useTheme();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLButtonElement>(null);
    const Icon = theme === 'dark' ? Moon : Sun;
    return (<>
      <button ref={ref} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Theme"
        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
        <Icon className="h-5 w-5" />
      </button>
      <FloatingPanel open={open} onClose={() => setOpen(false)} triggerRef={ref} desiredHeight={170} minWidth={168} role="menu" className="p-1">
        {OPTIONS.map(({ value, label, icon: Ico }) => (<button key={value} type="button" role="menuitemradio" aria-checked={preference === value} onClick={() => { setPreference(value); setOpen(false); }}
          className={cn('flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 text-sm', preference === value ? 'bg-slate-100 font-medium text-slate-900 dark:bg-slate-800 dark:text-white' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60')}>
          <Ico className="h-4 w-4 text-slate-500" /><span className="flex-1 text-left">{label}</span>{preference === value && <Check className="h-4 w-4 text-teal-600" />}
        </button>))}
      </FloatingPanel>
    </>);
}
