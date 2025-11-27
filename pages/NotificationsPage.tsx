
import React from 'react';
import { ArrowUpRight, ArrowDownLeft, Clock, CheckCircle, AlertCircle, Calendar } from 'lucide-react';

interface NotificationsPageProps {
  onNavigate: (view: string) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigate }) => {
  const notifications = [
    {
      id: 1,
      type: 'receivable',
      title: 'Invoice Overdue: Bob\'s Plumbing',
      amount: '$2,500.00',
      date: 'Due Yesterday',
      status: 'urgent',
      message: 'Contract #INV-2023-001 has exceeded its payment terms.'
    },
    {
      id: 2,
      type: 'payment',
      title: 'Upcoming Expense: AWS Server Costs',
      amount: '$450.00',
      date: 'Due Tomorrow',
      status: 'upcoming',
      message: 'Automatic deduction scheduled for Nov 24, 2023.'
    },
    {
      id: 3,
      type: 'receivable',
      title: 'Payment Received: TechStart Solutions',
      amount: '$3,000.00',
      date: 'Received 2 hours ago',
      status: 'success',
      message: 'Full payment for Invoice #INV-2023-006.'
    },
    {
      id: 4,
      type: 'info',
      title: 'Cash Flow Alert',
      amount: '',
      date: 'Today',
      status: 'warning',
      message: 'Projected cash flow for next week dips below threshold. Review variable expenses.'
    }
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-slate-500">Payment reminders and receivable alerts.</p>
        </div>
        <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">
          Mark all as read
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="divide-y divide-slate-100">
          {notifications.map((notif) => (
            <div key={notif.id} className="p-6 hover:bg-slate-50 transition-colors flex items-start gap-4">
              
              {/* Icon based on type */}
              <div className={`mt-1 w-10 h-10 rounded-full flex items-center justify-center shrink-0 
                ${notif.type === 'receivable' && notif.status === 'urgent' ? 'bg-red-100 text-red-600' : 
                  notif.type === 'receivable' ? 'bg-green-100 text-green-600' :
                  notif.type === 'payment' ? 'bg-orange-100 text-orange-600' : 
                  'bg-blue-100 text-blue-600'}`}>
                {notif.type === 'receivable' && notif.status === 'urgent' ? <AlertCircle className="w-5 h-5" /> :
                 notif.type === 'receivable' ? <ArrowDownLeft className="w-5 h-5" /> :
                 notif.type === 'payment' ? <ArrowUpRight className="w-5 h-5" /> :
                 <Clock className="w-5 h-5" />}
              </div>

              <div className="flex-1">
                <div className="flex justify-between items-start mb-1">
                  <h3 className="text-base font-semibold text-slate-900">{notif.title}</h3>
                  <span className="text-xs font-medium text-slate-400 whitespace-nowrap">{notif.date}</span>
                </div>
                <p className="text-sm text-slate-600 mb-2">{notif.message}</p>
                
                {notif.amount && (
                  <div className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700">
                    {notif.amount}
                  </div>
                )}
              </div>

              {/* Action Button */}
              <div className="self-center">
                 {notif.status === 'urgent' && (
                    <button onClick={() => onNavigate('contracts')} className="px-3 py-1.5 bg-red-50 text-red-600 text-xs font-semibold rounded-lg border border-red-100 hover:bg-red-100 transition-colors">
                        View Invoice
                    </button>
                 )}
                 {notif.status === 'upcoming' && (
                    <button className="px-3 py-1.5 bg-white text-slate-600 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                        Dismiss
                    </button>
                 )}
              </div>
            </div>
          ))}
        </div>
        
        <div className="p-4 border-t border-slate-100 bg-slate-50 text-center">
             <button className="text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors">
                 View earlier notifications
             </button>
        </div>
      </div>
    </div>
  );
};
