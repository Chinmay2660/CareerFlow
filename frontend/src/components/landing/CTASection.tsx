import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LayoutDashboard } from 'lucide-react';
import { GradientButton } from '../effects';
import { useAuth } from '../../hooks/useAuth';
function CTASection() {
    const { user } = useAuth();
    return (<section className="py-10 sm:py-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto scroll-reveal-scale">
        <div className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8 sm:p-12 text-center border border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-teal-700 transition-all duration-300 hover:shadow-2xl hover:shadow-teal-500/20 dark:hover:shadow-teal-500/10 hover:-translate-y-0.5">
          
          <div className="absolute inset-0 bg-teal-50/0 group-hover:bg-teal-50/50 dark:group-hover:bg-teal-950/30 transition-all duration-500"/>
          
          
          <div className="absolute inset-0 bg-grid opacity-5 dark:opacity-10"/>
          
          
          <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/10 to-transparent"/>
          
          <div className="relative z-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors duration-300">
              Ready to organize your job search?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-6 max-w-md mx-auto group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-300">
              Start tracking in under a minute. Free, and your data stays yours.
            </p>
            <Link to={user ? '/dashboard' : '/login'}>
              <GradientButton className="h-12 px-8 text-white text-base font-medium shadow-lg shadow-teal-500/25">
                {user ? (<>
                    <LayoutDashboard className="w-4 h-4 mr-2 inline"/>
                    Open Job Board
                  </>) : (<>
                    Sign In <ArrowRight className="w-4 h-4 ml-2"/>
                  </>)}
              </GradientButton>
            </Link>
          </div>
        </div>
      </div>
    </section>);
}
export default memo(CTASection);
