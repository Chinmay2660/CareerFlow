import { memo } from 'react';
import { Briefcase, Calendar, FileText, TrendingUp, BarChart3, Shield } from 'lucide-react';
const features = [
    { icon: Briefcase, title: 'Kanban Board', description: 'Drag-and-drop cards across customizable stages. Track every application at a glance.', iconColor: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/30' },
    { icon: Calendar, title: 'Interview Management', description: 'Schedule, reschedule, and filter interviews. View upcoming, completed, or overdue rounds.', iconColor: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/30' },
    { icon: FileText, title: 'Resume Manager', description: 'Store multiple resume versions. Link the right resume to each application.', iconColor: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
    { icon: TrendingUp, title: 'Stage Tracking', description: 'Track interview stages like OA, Phone Screen, Onsite. Log dates and notes for each round.', iconColor: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/30' },
    { icon: BarChart3, title: 'Smart Analytics', description: 'See how many jobs passed through each stage. Visualize your funnel with charts.', iconColor: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-100 dark:bg-violet-900/30' },
    { icon: Shield, title: 'Secure & Private', description: 'Your data stays private with Google OAuth. No tracking, no ads.', iconColor: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-200 dark:bg-slate-800' },
];
function FeaturesSection() {
    return (<section className="py-10 sm:py-16 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8 sm:mb-12 scroll-reveal">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-2">Everything you need</h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">Powerful features to streamline your job search</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (<div key={i} className="scroll-reveal group relative p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-300 dark:hover:border-teal-700 transition-all duration-300 hover:shadow-lg hover:shadow-teal-500/10 dark:hover:shadow-teal-500/20 hover:-translate-y-0.5 overflow-hidden">
              
              <div className="absolute inset-0 bg-teal-50/0 group-hover:bg-teal-50/60 dark:group-hover:bg-teal-950/30 transition-all duration-300 rounded-xl"/>
              
              <div className="relative z-10 flex items-start gap-4">
                <div className={`w-10 h-10 rounded-lg ${f.bg} flex items-center justify-center flex-shrink-0 transform transition-transform duration-300`}>
                  <f.icon className={`w-5 h-5 ${f.iconColor}`}/>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-1 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors duration-300">{f.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-300 transition-colors duration-300">{f.description}</p>
                </div>
              </div>

              
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/10 to-transparent rounded-xl"/>
            </div>))}
        </div>
      </div>
    </section>);
}
export default memo(FeaturesSection);
