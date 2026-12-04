import { useDialogDirty } from './ui/dialog';

/** Drop inside a dialog: closing it (Escape, backdrop, X) asks before discarding when `dirty`. */
export default function DirtyGuard({ dirty }: { dirty: boolean }) {
    useDialogDirty(dirty);
    return null;
}
