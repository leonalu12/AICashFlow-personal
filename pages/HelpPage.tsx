
import React from 'react';
import { FileText, CheckCircle, Bell, Eye, Search, AlertTriangle, Layers, Calendar, SplitSquareHorizontal } from 'lucide-react';

export const HelpPage: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold text-slate-900">Help Center & Documentation</h1>
        <p className="text-slate-500 mt-2">Guide to using the AI Contract Management System</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        
        {/* Section 1: Upload & AI */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center mb-4">
            <SplitSquareHorizontal className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Smart Contract Upload</h3>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Formats:</strong> Supports PDF, JPG, and PNG files.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Templates:</strong> Choose from standard libraries (Sales, Service Contracts) during upload.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>AI Split View:</strong> Original document on the left, extracted data on the right.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Interactive Mapping:</strong> Click any extracted field to automatically scroll to its location in the original PDF.</span>
            </li>
          </ul>
        </div>

        {/* Section 2: Validation */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Validation & Safety</h3>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Abnormal Fields:</strong> Low-confidence AI extractions are highlighted in <span className="text-red-500 font-medium">Red</span> for manual review.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Required Fields:</strong> System ensures essential data (Dates, Amounts) is not empty before saving.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Progress Tracking:</strong> Real-time upload progress bar indicating file processing status.</span>
            </li>
          </ul>
        </div>

        {/* Section 3: Management */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center mb-4">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Management Tools</h3>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Smart Filters:</strong> Filter by Status (Pending, Completed, Overdue), Contract Type, or Amount Range.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Batch Actions:</strong> Select multiple contracts to Batch Archive or Update Status.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Search:</strong> Keyword search across contract content and metadata.</span>
            </li>
          </ul>
        </div>

        {/* Section 4: Notifications */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-pink-100 text-pink-600 rounded-xl flex items-center justify-center mb-4">
            <Bell className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Reminders & Alerts</h3>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Expiration Alerts:</strong> Automatic lists for contracts expiring in 7 days and 30 days.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Status Changes:</strong> System notifications + Email alerts when contract milestones are reached.</span>
            </li>
             <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Performance:</strong> Track "Rate of Progress" on contract fulfillment.</span>
            </li>
          </ul>
        </div>

         {/* Section 5: Access Control */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center mb-4">
            <Eye className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Access & Permissions</h3>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Role Based Access:</strong> Contracts are only visible to designated personnel.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5" />
              <span><strong>Audit Trail:</strong> All changes to contract status are logged.</span>
            </li>
          </ul>
        </div>

         {/* Section 6: Coming Soon */}
        <div className="bg-slate-50 rounded-2xl border border-slate-200 border-dashed p-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mb-4">
                <Calendar className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Upcoming Features</h3>
            <p className="text-sm text-slate-500">
                We are working on integrating DocuSign for e-signatures and deeper Xero integration for automatic reconciliation.
            </p>
        </div>

      </div>
    </div>
  );
};
