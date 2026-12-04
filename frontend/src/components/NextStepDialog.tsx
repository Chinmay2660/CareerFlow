import { CalendarPlus, Handshake, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Select } from './ui/select';
import { useJobs } from '../hooks/useJobs';
import { CLOSE_REASONS } from '../lib/jobOutcome';
import { InterviewRound, Job } from '../types';

interface NextStepDialogProps {
    interview: InterviewRound | null;
    job?: Job;
    onClose: () => void;
    onSchedule: (jobId: string) => void;
}

/** Shown after an interview is marked done, so the next step is one click instead of a dead end. */
export default function NextStepDialog({ interview, job, onClose, onSchedule }: NextStepDialogProps) {
    const { updateJob } = useJobs();
    const queryClient = useQueryClient();
    const [closing, setClosing] = useState(false);
    const [reason, setReason] = useState<string>('Rejected');
    const finish = (patch: { outcome: 'offer' | 'closed'; closeReason?: string | null }) => {
        if (!interview) return;
        updateJob({ id: interview.jobId, silent: true, ...patch }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['interviews'] }); } });
        toast.success(patch.outcome === 'offer' ? 'Marked as offer' : 'Application closed');
        setClosing(false);
        onClose();
    };
    const close = () => { setClosing(false); onClose(); };
    return (<Dialog open={!!interview} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent onClose={close} className="max-w-md">
        <DialogHeader>
          <DialogTitle>{interview ? `${interview.stage} done` : 'Interview done'}</DialogTitle>
          <DialogDescription>{job ? `What happens next with ${job.companyName}?` : 'What happens next?'}</DialogDescription>
        </DialogHeader>
        {!closing ? (<div className="space-y-2">
            <Button type="button" variant="outline" className="h-12 w-full justify-start gap-3" data-autofocus onClick={() => interview && onSchedule(interview.jobId)}>
              <CalendarPlus className="h-5 w-5 text-teal-600" />Schedule the next round
            </Button>
            <Button type="button" variant="outline" className="h-12 w-full justify-start gap-3" onClick={() => finish({ outcome: 'offer', closeReason: null })}>
              <Handshake className="h-5 w-5 text-emerald-600" />They made an offer
            </Button>
            <Button type="button" variant="outline" className="h-12 w-full justify-start gap-3" onClick={() => setClosing(true)}>
              <XCircle className="h-5 w-5 text-red-600" />It's not moving forward
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={close}>Decide later</Button>
          </div>) : (<div className="space-y-3">
            <Select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
              {CLOSE_REASONS.map((r) => (<option key={r} value={r}>{r}</option>))}
            </Select>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setClosing(false)}>Back</Button>
              <Button type="button" variant="destructive" onClick={() => finish({ outcome: 'closed', closeReason: reason })}>Close application</Button>
            </div>
          </div>)}
      </DialogContent>
    </Dialog>);
}
