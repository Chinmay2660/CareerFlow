import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Job } from '../types';
import JobSummary from './JobSummary';
import { Card } from './ui/card';
import { useState, memo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import JobDetailsDialog from './JobDetailsDialog';
interface JobCardProps {
    job: Job;
    isDragging?: boolean;
}
function JobCard({ job, isDragging }: JobCardProps) {
    const navigate = useNavigate();
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const pointerStartPos = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const didDrag = useRef(false);
    const { attributes, listeners, setNodeRef, transform, transition, isDragging: isSortableDragging, } = useSortable({ id: job._id });
    const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition: isDragging || isSortableDragging ? 'none' : transition,
        opacity: isDragging || isSortableDragging ? 0.4 : 1,
    };
    const handlePointerDown = (e: React.PointerEvent) => {
        pointerStartPos.current = { x: e.clientX, y: e.clientY };
        didDrag.current = false;
    };
    const handlePointerUp = (e: React.PointerEvent) => {
        if (pointerStartPos.current) {
            const dx = Math.abs(e.clientX - pointerStartPos.current.x);
            const dy = Math.abs(e.clientY - pointerStartPos.current.y);
            if (dx > 5 || dy > 5) {
                didDrag.current = true;
            }
        }
        pointerStartPos.current = null;
    };
    const handleClick = (e: React.MouseEvent) => {
        if (!didDrag.current && !isSortableDragging) {
            setIsDetailsOpen(true);
        }
        didDrag.current = false;
    };
    return (<>
      <Card ref={setNodeRef} style={style} {...attributes} {...listeners} onPointerDown={(e) => {
            handlePointerDown(e);
            listeners?.onPointerDown?.(e);
        }} onPointerUp={handlePointerUp} onClick={handleClick} className="p-3 sm:p-4 cursor-grab active:cursor-grabbing bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md transition-all touch-manipulation select-none">
        <JobSummary job={job} inColumn />
      </Card>

      <JobDetailsDialog job={job} open={isDetailsOpen} onOpenChange={setIsDetailsOpen} onEdit={() => { setIsDetailsOpen(false); navigate(`/dashboard/jobs/${job._id}/edit`); }} />

    </>);
}
export default memo(JobCard);
