import { lazy, Suspense, memo } from 'react';
import { Card, CardContent, CardHeader } from './ui/card';
import { Skeleton } from './ui/skeleton';
const JobStageCharts = lazy(() => import('./JobStageCharts'));
const JobAnalyticsPanels = lazy(() => import('./JobAnalyticsPanels'));
function ChartsSkeleton() {
    return (<>{[8, 4, 4, 4, 4].map((span, i) => (<Card key={i} className={span === 8 ? 'lg:col-span-8' : 'lg:col-span-4'}>
        <CardHeader><Skeleton className="h-6 w-32 mb-2"/><Skeleton className="h-4 w-48"/></CardHeader>
        <CardContent><Skeleton className="h-[220px] w-full"/></CardContent>
      </Card>))}</>);
}
function JobStageChartsLazy() {
    return (<Suspense fallback={<ChartsSkeleton />}>
      <JobStageCharts />
      <JobAnalyticsPanels />
    </Suspense>);
}
export default memo(JobStageChartsLazy);
