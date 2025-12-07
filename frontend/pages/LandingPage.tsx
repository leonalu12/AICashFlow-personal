import React from 'react';
import { ShieldCheck, LineChart } from 'lucide-react';

interface LandingPageProps {
  onLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onLogin }) => {
  return (
    <div className="h-screen bg-white flex flex-col overflow-hidden">
      <header className="flex justify-between items-center p-6 max-w-7xl mx-auto w-full shrink-0">
        <div className="text-2xl font-bold text-blue-900 tracking-tight flex items-center">
          <div className="w-8 h-8 bg-blue-600 rounded-lg mr-2"></div>
          CashFlowAI
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center max-w-7xl mx-auto px-6 w-full h-full gap-12 lg:gap-20 -mt-16">
        {/* Left Content */}
        <div className="flex-1 max-w-2xl text-center lg:text-left">
          <h1 className="text-5xl lg:text-7xl font-bold text-slate-900 leading-[1.1] mb-8">
            Predict Cash Flow. <br />
            <span className="text-blue-600">Eliminate Risk.</span>
          </h1>
          <p className="text-xl text-slate-600 mb-10 leading-relaxed max-w-lg mx-auto lg:mx-0">
            Automate your SME's financial health. We extract data from contracts, predict incoming cash, and identify high-risk customers before they pay late.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
            <button
              onClick={onLogin}
              className="px-8 py-4 bg-blue-600 text-white rounded-xl font-semibold text-lg hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 hover:-translate-y-1 flex items-center justify-center"
            >
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-6 h-6 mr-3 bg-white rounded-full p-0.5" />
              Sign in with Google
            </button>
            <button 
              onClick={onLogin}
              className="px-8 py-4 bg-white text-slate-700 border border-slate-200 rounded-xl font-semibold text-lg hover:bg-slate-50 transition-all hover:border-slate-300"
            >
              View Demo
            </button>
          </div>
        </div>

        {/* Right Visual */}
        <div className="flex-1 w-full max-w-lg relative group hidden lg:block">
          <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
          <div className="relative bg-slate-900 rounded-2xl p-2 shadow-2xl ring-1 ring-slate-900/5 transform hover:scale-[1.02] transition-transform duration-500">
             {/* Mock UI Graphic */}
            <div className="bg-slate-50 rounded-xl overflow-hidden aspect-[4/3] flex flex-col">
                <div className="h-8 bg-white border-b flex items-center px-4 space-x-2">
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                    <div className="w-3 h-3 rounded-full bg-green-400"></div>
                </div>
                <div className="flex-1 p-6 bg-slate-50/50 relative">
                    <div className="absolute top-10 left-6 right-6 h-32 bg-white rounded-lg shadow-sm p-4 border border-slate-100">
                         <div className="h-4 w-1/3 bg-slate-100 rounded mb-4"></div>
                         <div className="flex items-end gap-2 h-16">
                             <div className="w-full bg-blue-100 h-full rounded-t"></div>
                             <div className="w-full bg-blue-200 h-[80%] rounded-t"></div>
                             <div className="w-full bg-blue-500 h-[40%] rounded-t animate-pulse"></div>
                         </div>
                    </div>
                    <div className="absolute bottom-10 left-6 right-6 flex gap-4">
                         <div className="flex-1 h-24 bg-white rounded-lg shadow-sm border border-slate-100 p-3">
                            <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center mb-2">
                                <ShieldCheck className="w-4 h-4 text-red-600" />
                            </div>
                            <div className="h-3 w-20 bg-slate-100 rounded"></div>
                         </div>
                         <div className="flex-1 h-24 bg-white rounded-lg shadow-sm border border-slate-100 p-3">
                             <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mb-2">
                                <LineChart className="w-4 h-4 text-green-600" />
                            </div>
                            <div className="h-3 w-20 bg-slate-100 rounded"></div>
                         </div>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};