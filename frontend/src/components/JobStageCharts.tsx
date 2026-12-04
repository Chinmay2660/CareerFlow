import { useMemo, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Megaphone } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { buildSourceStats } from '../lib/analytics';
import { useColumns } from '../hooks/useColumns';
import { useJobs } from '../hooks/useJobs';
import { DashCard } from './DashCard';
const FALLBACK_COLORS = ['#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#eab308', '#22c55e', '#ef4444'];
const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (<div className="bg-popover border border-border rounded-lg shadow-lg p-3">
        <p className="text-sm font-semibold text-foreground mb-1">{label}</p>
        <p className="text-sm text-muted-foreground">
          Count: <span className="font-semibold text-foreground">{payload[0].value}</span>
        </p>
      </div>);
    }
    return null;
};
function JobStageCharts() {
    const { columns = [] } = useColumns();
    const { jobs = [] } = useJobs();
    const navigate = useNavigate();
    const colorMap = useMemo(() => {
        if (!Array.isArray(columns))
            return new Map();
        const map = new Map();
        columns
            .filter((col) => col?.order !== undefined)
            .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
            .forEach((column, index) => {
            if (column?._id && column?.title) {
                const color = column.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
                map.set(column._id, color);
                map.set(column.title, color);
            }
        });
        return map;
    }, [columns]);
    const chartData = useMemo(() => {
        if (!Array.isArray(columns) || !Array.isArray(jobs))
            return [];
        return columns
            .filter((col) => col?.order !== undefined)
            .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
            .map((column, index) => {
            if (!column?._id)
                return null;
            const jobCount = jobs.filter((job) => {
                const stages = job?.interviewStages || [];
                return stages.some((stage) => stage.stageId === column._id);
            }).length;
            return {
                name: column?.title ?? 'Unknown',
                count: jobCount,
                columnId: column._id,
                color: colorMap.get(column._id) || column.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
            };
        })
            .filter((item) => item !== null);
    }, [columns, jobs, colorMap]);
    const sources = useMemo(() => buildSourceStats(jobs), [jobs]);
    return (<>
      
      <DashCard span="lg:col-span-12 xl:col-span-8" title="Reached each stage" description="Applications that got this far · click to open the board" tone="teal" icon={<BarChart3 className="h-5 w-5"/>}>
          <div className="h-[220px] sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 50 }} style={{ outline: 'none' }} tabIndex={-1}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" opacity={0.3}/>
                <XAxis dataKey="name" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} angle={-45} textAnchor="end" height={60} interval={0} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} stroke="hsl(var(--muted))" allowDecimals={false} axisLine={false} tickLine={false} width={30}/>
                <Tooltip content={<CustomTooltip />}/>
                <Bar dataKey="count" radius={[6, 6, 0, 0]} cursor="pointer" onClick={() => navigate('/dashboard/board')}>
                  {chartData.map((entry, index) => {
            if (!entry)
                return null;
            return (<Cell key={`cell-${index}`} fill={entry.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}/>);
        })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DashCard>

      
      <DashCard span="lg:col-span-12 xl:col-span-4" title="Replies by source" description="Which channel gets answers" tone="violet" icon={<Megaphone className="h-5 w-5"/>}>
          {sources.length === 0 ? (<p className="py-10 text-center text-sm text-muted-foreground">Add a source to your applications to compare channels.</p>) : (
            <ul className="space-y-4">
              {sources.map((r) => (<li key={r.source}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{r.source}</span>
                    <span className="tabular-nums text-muted-foreground"><span className="font-semibold text-foreground">{r.rate}%</span> replied · {r.replies}/{r.total}{r.offers > 0 ? ` · ${r.offers} offer${r.offers > 1 ? 's' : ''}` : ''}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-violet-500" style={{ width: `${r.rate}%` }} /></div>
                </li>))}
            </ul>)}
        </DashCard>

    </>);
}
export default memo(JobStageCharts);
