import { useState } from 'react';
import { Controller, useFieldArray, type Control, type UseFormRegister } from 'react-hook-form';
import { ListChecks, MessageSquareQuote, Plus, X } from 'lucide-react';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { Label } from './ui/label';

type PrepForm = {
    prepChecklist: { text: string; done: boolean }[];
    questions: { question: string; answer?: string }[];
};

/** Prep checklist and "questions asked" list for one interview; both are plain lists inside the interview form. */
export default function InterviewPrep({ control, register }: { control: Control<PrepForm>; register: UseFormRegister<PrepForm> }) {
    const prep = useFieldArray({ control, name: 'prepChecklist' });
    const qs = useFieldArray({ control, name: 'questions' });
    const [open, setOpen] = useState(prep.fields.length + qs.fields.length > 0);
    if (!open) {
        return (<button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-[40px] items-center gap-2 self-start text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">
          <ListChecks className="h-4 w-4" />Add prep checklist &amp; questions
        </button>);
    }
    return (<div className="space-y-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/40">
      <div className="space-y-2">
        <Label className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-slate-400" />Prep checklist</Label>
        <ul className="space-y-2">
          {prep.fields.map((f, i) => (<li key={f.id} className="flex items-center gap-2">
            <Controller control={control} name={`prepChecklist.${i}.done`} render={({ field }) => <Checkbox aria-label="Done" checked={!!field.value} onCheckedChange={field.onChange} />} />
            <Input {...register(`prepChecklist.${i}.text`)} placeholder="e.g. Revise system design basics" className="h-10" />
            <button type="button" onClick={() => prep.remove(i)} aria-label="Remove item" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
          </li>))}
        </ul>
        <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => prep.append({ text: '', done: false })}><Plus className="h-4 w-4" />Add item</Button>
      </div>
      <div className="space-y-2">
        <Label className="flex items-center gap-2"><MessageSquareQuote className="h-4 w-4 text-slate-400" />Questions asked</Label>
        <ul className="space-y-3">
          {qs.fields.map((f, i) => (<li key={f.id} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <Input {...register(`questions.${i}.question`)} placeholder="Question" className="h-10" />
              <button type="button" onClick={() => qs.remove(i)} aria-label="Remove question" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <Input {...register(`questions.${i}.answer`)} placeholder="How you answered / the right answer (optional)" className="h-10" />
          </li>))}
        </ul>
        <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => qs.append({ question: '', answer: '' })}><Plus className="h-4 w-4" />Add question</Button>
      </div>
    </div>);
}
