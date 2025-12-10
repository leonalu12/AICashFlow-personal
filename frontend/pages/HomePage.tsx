
import React, { useState, useEffect } from 'react';
import { Bell, Calendar as CalendarIcon, FileText, PieChart, Users, Briefcase, ChevronRight, ArrowRight, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { Contract, ContractStatus } from '../types';
import { ContractDetailModal } from '../components/ContractDetailModal';
import { getNotifications, getCalendar, NotificationData, CalendarData } from '../services/homeService';

interface HomePageProps {
    onNavigate: (view: string) => void;
    contracts: Contract[];
    onOpenContract: (id: string) => void;
    onUpdateContract: (contract: Contract) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, contracts, onOpenContract, onUpdateContract }) => {
    const [selectedDate, setSelectedDate] = useState<number | null>(null);
    const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

    // API data state
    const [notificationData, setNotificationData] = useState<NotificationData | null>(null);
    const [calendarData, setCalendarData] = useState<CalendarData>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Get organization ID from environment or use default for testing
    const organizationId = import.meta.env.VITE_ORGANIZATION_ID || '33922f31-6875-47cb-a1c6-dc30cd2a60e0';

    // Fetch data from backend API
    useEffect(() => {
        const fetchHomeData = async () => {
            try {
                setLoading(true);
                setError(null);

                // Fetch notifications data (includes pending/overdue payments and totals)
                const notifications = await getNotifications(organizationId);
                setNotificationData(notifications);

                // Fetch calendar data for the current month
                const currentDate = new Date();
                const year = currentDate.getFullYear();
                const month = currentDate.getMonth() + 1;
                const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
                const endDate = `${year}-${month.toString().padStart(2, '0')}-31`;

                const calendar = await getCalendar(organizationId, startDate, endDate);
                setCalendarData(calendar);

            } catch (err) {
                console.error('Error fetching home data:', err);
                setError('Failed to load data. Please try again later.');
            } finally {
                setLoading(false);
            }
        };

        fetchHomeData();
    }, [organizationId]);

    // Separate payments by direction
    const allPendingPayments = notificationData?.pendingPayments || [];

    // Filter by direction: PAYABLE = money we need to pay OUT (expenses)
    //                      RECEIVABLE = money we will receive IN (income)
    const payablePayments = allPendingPayments.filter((p: any) => p.direction === 'PAYABLE');
    const receivablePayments = allPendingPayments.filter((p: any) => p.direction === 'RECEIVABLE');

    // Calculate totals for each direction
    const totalPayable = payablePayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount || 0), 0);
    const totalReceivable = receivablePayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount || 0), 0);
    const payableCount = payablePayments.length;
    const receivableCount = receivablePayments.length;

    // For the pending list, show all payments
    const pendingPayments = allPendingPayments;
    const overduePayments = notificationData?.overduePayments || [];

    // Fallback to contracts prop for backward compatibility
    const pendingContracts = contracts.filter(c => c.status !== ContractStatus.PAID && !c.archived);

    // Calendar Logic - Use current date dynamically
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth(); // 0-indexed
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const today = currentDate.getDate();

    // Month names for display
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];

    // Get payments for a specific date from calendar API data
    const getPaymentsForDate = (day: number) => {
        const dateStr = `${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        return calendarData[dateStr] || [];
    };

    const eventsOnSelectedDate = selectedDate ? getPaymentsForDate(selectedDate) : [];

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-500">
            {/* Error message */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                    {error}
                </div>
            )}

            {/* Top Section: Notifications & Calendar */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">

                {/* Notifications Panel */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden h-[450px]">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                        <div className="flex items-center gap-2">
                            <div className="bg-slate-900 p-2 rounded-lg">
                                <Bell className="w-5 h-5 text-white" />
                            </div>
                            <h2 className="text-lg font-bold text-slate-900">Financial Notifications</h2>
                        </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col gap-6 overflow-hidden">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 shrink-0">
                            <div className="p-4 rounded-xl bg-red-50 border border-red-100 flex flex-col justify-between hover:shadow-sm transition-all">
                                <div className="flex justify-between items-start mb-2">
                                    <p className="text-sm font-medium text-red-600">Total Payable</p>
                                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                                        <ArrowUpRight className="w-4 h-4 text-red-500" />
                                    </div>
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-slate-900">${totalPayable.toLocaleString()}</p>
                                    <p className="text-xs text-red-600 font-medium mt-1">{payableCount} deals pending</p>
                                </div>
                            </div>
                            <div className="p-4 rounded-xl bg-green-50 border border-green-100 flex flex-col justify-between hover:shadow-sm transition-all">
                                <div className="flex justify-between items-start mb-2">
                                    <p className="text-sm font-medium text-green-600">Total Receivable</p>
                                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                                        <ArrowDownLeft className="w-4 h-4 text-green-500" />
                                    </div>
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-slate-900">${totalReceivable.toLocaleString()}</p>
                                    <p className="text-xs text-green-600 font-medium mt-1">{receivableCount} deals pending</p>
                                </div>
                            </div>
                        </div>

                        {/* Permanent Detailed List filling remaining space */}
                        <div className="flex-1 border-t border-slate-100 pt-4 flex flex-col min-h-0">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 shrink-0">Pending Items List</h3>
                            <div className="overflow-y-auto flex-1 pr-2 space-y-2 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                                {loading ? (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                        <p className="text-sm">Loading...</p>
                                    </div>
                                ) : pendingPayments.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                        <p className="text-sm">No pending payments.</p>
                                    </div>
                                ) : (
                                    pendingPayments.map((payment: any) => (
                                        <div
                                            key={payment.id}
                                            className="flex items-center justify-between p-3 bg-white border border-slate-100 hover:bg-slate-50 hover:border-blue-100 rounded-xl cursor-pointer group transition-all"
                                        >
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className={`w-2 h-2 rounded-full shrink-0 ${payment.direction === 'PAYABLE' ? 'bg-red-500' : 'bg-green-500'}`}></div>
                                                <div className="truncate">
                                                    <p className="text-sm font-medium text-slate-900 group-hover:text-blue-600 truncate">
                                                        {payment.contracts?.customers?.customer_name || 'Unknown'}
                                                    </p>
                                                    <p className="text-xs text-slate-500">Due: {payment.due_date}</p>
                                                    <p className="text-xs text-slate-400">{payment.stage_name}</p>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0 ml-2">
                                                <p className={`text-sm font-bold ${payment.direction === 'PAYABLE' ? 'text-red-600' : 'text-green-600'}`}>
                                                    {payment.direction === 'PAYABLE' ? '-' : '+'}${parseFloat(payment.amount).toLocaleString()}
                                                </p>
                                                <div className="flex items-center justify-end text-[10px] text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    View <ChevronRight className="w-3 h-3 ml-0.5" />
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Calendar Panel */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden h-[450px]">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                        <div className="flex items-center gap-2">
                            <div className="bg-purple-100 p-2 rounded-lg">
                                <CalendarIcon className="w-5 h-5 text-purple-600" />
                            </div>
                            <h2 className="text-lg font-bold text-slate-900">Calendar</h2>
                        </div>
                        <span className="text-sm font-medium text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                            {monthNames[currentMonth]} {currentYear}
                        </span>
                    </div>
                    <div className="flex-1 p-6 flex flex-col min-h-0">
                        {/* Calendar Grid Header */}
                        <div className="grid grid-cols-7 text-center mb-2 shrink-0">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                                <div key={d} className="text-xs font-bold text-slate-400 uppercase">{d}</div>
                            ))}
                        </div>
                        {/* Calendar Days */}
                        <div className="grid grid-cols-7 gap-2 shrink-0">
                            {Array.from({ length: daysInMonth }).map((_, i) => {
                                const day = i + 1;
                                const isToday = day === today;
                                const dayPayments = getPaymentsForDate(day);
                                const hasEvent = dayPayments.length > 0;
                                const isSelected = selectedDate === day;

                                return (
                                    <div
                                        key={i}
                                        onClick={() => setSelectedDate(day)}
                                        className={`
                                relative h-8 rounded-lg flex items-center justify-center text-sm font-medium transition-all cursor-pointer
                                ${isSelected ? 'bg-blue-600 text-white ring-2 ring-blue-200' : isToday ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}
                                ${hasEvent && !isToday && !isSelected ? 'bg-blue-50 text-blue-700 font-bold' : ''}
                            `}
                                    >
                                        {day}
                                        {hasEvent && (
                                            <div className={`absolute bottom-0.5 w-1 h-1 rounded-full ${isSelected || isToday ? 'bg-white' : 'bg-blue-500'}`}></div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Legend / Footer - Fills remaining space */}
                        <div className="mt-4 pt-4 border-t border-slate-100 flex-1 flex flex-col min-h-0">
                            {selectedDate ? (
                                <div className="flex flex-col h-full">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 shrink-0">
                                        Events for {monthNames[currentMonth]} {selectedDate}
                                    </h4>
                                    <div className="overflow-y-auto flex-1 space-y-2 scrollbar-thin scrollbar-thumb-slate-200">
                                        {eventsOnSelectedDate.length > 0 ? eventsOnSelectedDate.map((payment: any) => (
                                            <div
                                                key={payment.id}
                                                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                                            >
                                                <div className="truncate">
                                                    <span className="text-sm text-slate-800 truncate block max-w-[150px]">
                                                        {payment.contracts?.customers?.customer_name || 'Unknown'}
                                                    </span>
                                                    <span className="text-xs text-slate-500">{payment.stage_name}</span>
                                                </div>
                                                <span className={`text-xs font-bold ${payment.direction === 'PAYABLE' ? 'text-red-600' : 'text-green-600'}`}>
                                                    {payment.direction === 'PAYABLE' ? '-' : '+'}${parseFloat(payment.amount).toLocaleString()}
                                                </span>
                                            </div>
                                        )) : (
                                            <div className="h-20 flex items-center justify-center text-slate-400 text-sm italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                                                No payments due on this date.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex gap-4 text-xs text-slate-500 mt-auto">
                                    <div className="flex items-center"><div className="w-2 h-2 rounded-full bg-slate-900 mr-2"></div> Today</div>
                                    <div className="flex items-center"><div className="w-2 h-2 rounded-full bg-blue-500 mr-2"></div> Payment Due</div>
                                    <span className="ml-auto italic">Click a date to view details</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Section: Quick Access Cards */}
            <div>
                <h3 className="text-xl font-bold text-slate-900 mb-6"></h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

                    {/* Contract Card */}
                    <div
                        onClick={() => onNavigate('contracts')}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-blue-200 hover:-translate-y-1 transition-all cursor-pointer group"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                <FileText className="w-6 h-6" />
                            </div>
                            <div className="bg-slate-100 rounded-full p-1 group-hover:bg-blue-50">
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                            </div>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">Contracts</h3>
                        <p className="text-sm text-slate-500 mt-2">Manage your agreements, upload new files, and track status.</p>
                    </div>

                    {/* Cash Flow Card */}
                    <div
                        onClick={() => onNavigate('cashflow')}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-green-200 hover:-translate-y-1 transition-all cursor-pointer group"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center group-hover:bg-green-600 group-hover:text-white transition-colors">
                                <PieChart className="w-6 h-6" />
                            </div>
                            <div className="bg-slate-100 rounded-full p-1 group-hover:bg-green-50">
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-green-600 transition-colors" />
                            </div>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">Cash Flow</h3>
                        <p className="text-sm text-slate-500 mt-2">View financial health, charts, expense breakdowns.</p>
                    </div>

                    {/* Customers Card */}
                    <div
                        onClick={() => onNavigate('customers')}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-purple-200 hover:-translate-y-1 transition-all cursor-pointer group"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-2xl flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                <Users className="w-6 h-6" />
                            </div>
                            <div className="bg-slate-100 rounded-full p-1 group-hover:bg-purple-50">
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition-colors" />
                            </div>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">Customers</h3>
                        <p className="text-sm text-slate-500 mt-2">Customer database, IDP matching, and contact info.</p>
                    </div>

                    {/* Projects Card */}
                    <div
                        onClick={() => onNavigate('projects')}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-orange-200 hover:-translate-y-1 transition-all cursor-pointer group"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-2xl flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">
                                <Briefcase className="w-6 h-6" />
                            </div>
                            <div className="bg-slate-100 rounded-full p-1 group-hover:bg-orange-50">
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-colors" />
                            </div>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">Projects</h3>
                        <p className="text-sm text-slate-500 mt-2">Track project entities, revenue, and tax details.</p>
                    </div>

                </div>
            </div>

            {/* Contract Detail Modal */}
            {selectedContract && (
                <ContractDetailModal
                    contract={selectedContract}
                    onClose={() => setSelectedContract(null)}
                    onUpdate={(updatedContract: Contract) => {
                        onUpdateContract(updatedContract);
                        setSelectedContract(updatedContract);
                    }}
                />
            )}
        </div>
    );
}
