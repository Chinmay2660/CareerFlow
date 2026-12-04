import { memo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, Check, LayoutDashboard } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../ui/button';
import { GradientButton } from '../effects';
import { useAuth } from '../../hooks/useAuth';
function HeroSection() {
    const navigate = useNavigate();
    const { user, loginAsGuest } = useAuth();
    const [guestLoading, setGuestLoading] = useState(false);

    const handleGuestLogin = async () => {
        setGuestLoading(true);
        try {
            await loginAsGuest();
            toast.success('Welcome to the demo!');
            navigate('/dashboard', { replace: true });
        }
        catch (error: any) {
            toast.error(error?.response?.data?.error || 'Demo login failed');
        }
        finally {
            setGuestLoading(false);
        }
    };
    return (<section className="relative pt-28 sm:pt-32 pb-12 sm:pb-16 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          
          <div className="text-center lg:text-left scroll-reveal">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium mb-5">
              <Sparkles className="w-3 h-3"/> 
              <span>Free forever • No credit card</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 dark:text-white leading-tight mb-5">
              Know where every<br />
              <span className="bg-gradient-to-r from-teal-500 to-emerald-500 bg-clip-text text-transparent">application stands</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto lg:mx-0">
              See what needs your attention today and what to do next: follow-ups, interviews and every application in one calm place.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-6">
              <Link to={user ? '/dashboard' : '/login'}>
                <GradientButton className="w-full sm:w-auto h-12 px-6 text-white text-base font-medium shadow-lg shadow-teal-500/25">
                  {user ? (<>
                      <LayoutDashboard className="w-4 h-4 mr-2 inline"/>
                      Open Job Board
                    </>) : (<>
                      Sign In <ArrowRight className="w-4 h-4 ml-2"/>
                    </>)}
                </GradientButton>
              </Link>
              {user ? null : (
                <Link to="/login?tab=signup">
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto h-12 px-6 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-teal-300 dark:hover:border-teal-700 hover:shadow-md transition-all duration-300 rounded-full text-base"
                  >
                    Create account
                  </Button>
                </Link>
              )}
              <Button
                variant="ghost"
                className="w-full sm:w-auto h-12 px-6 rounded-full text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-base"
                onClick={handleGuestLogin}
                disabled={guestLoading}
              >
                {guestLoading ? 'Loading demo...' : 'Try demo'}
              </Button>
            </div>

            <div className="flex items-center justify-center lg:justify-start gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5 text-teal-500"/> Free forever</span>
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5 text-teal-500"/> No credit card</span>
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5 text-teal-500"/> 30s setup</span>
            </div>
          </div>

          
          <div className="scroll-reveal-scale hidden sm:block">
            <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-xl shadow-teal-500/5 dark:border-slate-800">
              <div className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden">
                
                <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400"/>
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-400"/>
                  <div className="w-2.5 h-2.5 rounded-full bg-green-400"/>
                  <div className="flex-1 mx-3"><div className="h-4 w-32 mx-auto rounded-full bg-slate-200 dark:bg-slate-700"/></div>
                </div>
                
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[['12', 'Active'], ['3', 'Need attention'], ['2', 'Offers']].map(([n, l]) => (<div key={l} className="rounded-lg bg-slate-50 dark:bg-slate-800/50 py-2">
                        <div className="text-lg font-bold text-slate-900 dark:text-white">{n}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{l}</div>
                      </div>))}
                  </div>
                  {[['Follow up with Acme', 'Today', 'text-teal-600 dark:text-teal-300'], ['Onsite · Globex', 'Tomorrow', 'text-teal-600 dark:text-teal-300'], ['Initech · no reply', '9d quiet', 'text-slate-500 dark:text-slate-400']].map(([t, r, c]) => (<div key={t} className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-slate-700 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{t}</span>
                      <span className={c}>{r}</span>
                    </div>))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>);
}
export default memo(HeroSection);
