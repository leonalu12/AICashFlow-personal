import React, { useState, useEffect } from 'react';
import { Upload, FileText, CheckCircle, AlertTriangle, History, QrCode, Smartphone, Plus, ChevronLeft, Sparkles, ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import { Contract, ContractStatus, Project } from '../types';

interface ContractUploadPageProps {
  onSave: (contract: Contract) => void;
  onCancel: () => void;
  projects: Project[];
}

export const ContractUploadPage: React.FC<ContractUploadPageProps> = ({ onSave, onCancel, projects }) => {
  const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<Partial<Contract> | null>(null);
  const [confidence, setConfidence] = useState<Record<string, number>>({});
  const [category, setCategory] = useState<'fixed' | 'variable'>('fixed');


  // Cleanup object URL to avoid memory leaks
  useEffect(() => {
    return () => {
      if (fileUrl) {
        URL.revokeObjectURL(fileUrl);
      }
    };
  }, [fileUrl]);

  const processFile = (uploadedFile: File) => {
    setFile(uploadedFile);
    // Create preview URL
    const url = URL.createObjectURL(uploadedFile);
    setFileUrl(url);

    setStep('processing');
    
    // Simulate AI Extraction Delay
    setTimeout(() => {
      setExtractedData({
        clientName: 'New Horizon Logistics',
        contractNumber: `INV-${new Date().getFullYear()}-${Math.floor(Math.random() * 1000)}`,
        amount: 12500,
        dueDate: '2023-12-15',
        issueDate: new Date().toISOString().split('T')[0],
        status: ContractStatus.PENDING,
        items: ['Logistics Consulting Q4', 'Fuel Surcharge Adjustment'],
        type: 'receivable',
        projectId: 'p1',
        payments: [
          { amount: 6250, dueDate: '2023-11-15', paidDate: undefined },
          { amount: 6250, dueDate: '2023-12-15', paidDate: undefined }
        ]
      });
      setConfidence({
        clientName: 0.95,
        contractNumber: 0.98,
        amount: 0.99,
        dueDate: 0.75, // Low confidence example
      });
      setStep('review');
    }, 2000);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        processFile(e.target.files[0]);
    }
  };

  const handleAIReviewSave = () => {
     if (extractedData) {
      const newContract: Contract = {
        id: `c${Date.now()}`,
        customerId: 'new_cust_1',
        type: 'receivable', // Default fallback
        ...extractedData as any
      };
      onSave(newContract);
    }
  }

  // --- REVIEW VIEW (Split Screen) ---
  if (step === 'review' && extractedData) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 h-[calc(100vh-80px)] flex flex-col">
        <div className="flex justify-between items-center mb-6 shrink-0">
          <div className="flex items-center">
             <button onClick={() => setStep('upload')} className="mr-4 p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                 <ChevronLeft className="w-6 h-6" />
             </button>
             <div>
                <h1 className="text-2xl font-bold text-slate-900">Review Extraction</h1>
                <p className="text-slate-500 text-sm">Verify AI-extracted data against the original document.</p>
             </div>
          </div>
          <div className="flex space-x-3">
             <button onClick={() => setStep('upload')} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-50 rounded-lg">
                Cancel
             </button>
             <button onClick={handleAIReviewSave} className="px-6 py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 shadow-sm flex items-center gap-2">
                <CheckCircle className="w-4 h-4" /> Confirm & Save
             </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
            {/* Left Side: Document Preview */}
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col relative shadow-lg">
                <div className="bg-slate-900 px-4 py-2 flex justify-between items-center text-slate-300 text-xs border-b border-slate-700 shrink-0">
                   <span className="flex items-center"><FileText className="w-3 h-3 mr-1.5" /> {file?.name}</span>
                   <span>Preview Mode</span>
                </div>
                <div className="flex-1 bg-slate-100 relative overflow-auto flex items-center justify-center">
                    {file && file.type === 'application/pdf' ? (
                       <iframe src={fileUrl || ''} className="w-full h-full" title="PDF Preview"></iframe>
                    ) : fileUrl ? (
                       <img src={fileUrl} className="max-w-full max-h-full object-contain" alt="Document Preview" />
                    ) : (
                       <div className="text-slate-400 flex flex-col items-center">
                          <FileText className="w-12 h-12 mb-2" />
                          <p>Preview not available</p>
                       </div>
                    )}
                </div>
            </div>

            {/* Right Side: Extraction Form */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
                   <h3 className="font-semibold text-slate-800 flex items-center">
                      <Sparkles className="w-4 h-4 text-blue-600 mr-2" /> Extracted Data
                   </h3>
                   <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100 font-medium">AI Confidence: High</span>
                </div>
                
                <div className="p-6 overflow-y-auto flex-1 space-y-6">
                    {/* Primary Info */}
                    <div className="space-y-4">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Invoice Details</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Client Name</label>
                              <div className="relative">
                                <input 
                                    type="text" 
                                    value={extractedData.clientName} 
                                    onChange={e => setExtractedData({...extractedData, clientName: e.target.value})}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-shadow"
                                />
                                {confidence.clientName > 0.9 && <CheckCircle className="absolute right-3 top-2.5 w-4 h-4 text-green-500 pointer-events-none" />}
                              </div>
                           </div>
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Contract/Invoice #</label>
                              <div className="relative">
                                  <input 
                                    type="text" 
                                    value={extractedData.contractNumber} 
                                    onChange={e => setExtractedData({...extractedData, contractNumber: e.target.value})}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-shadow"
                                  />
                              </div>
                           </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Total Amount</label>
                              <div className="relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">$</div>
                                <input 
                                   type="number" 
                                   value={extractedData.amount} 
                                   onChange={e => setExtractedData({...extractedData, amount: Number(e.target.value)})}
                                   className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-shadow"
                                />
                              </div>
                           </div>
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Due Date</label>
                              <div className="relative">
                                <input 
                                    type="date" 
                                    value={extractedData.dueDate} 
                                    onChange={e => setExtractedData({...extractedData, dueDate: e.target.value})}
                                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 outline-none transition-shadow ${confidence.dueDate < 0.8 ? 'border-orange-300 bg-orange-50 focus:ring-orange-200' : 'border-slate-300 focus:ring-blue-500'}`}
                                />
                                {confidence.dueDate < 0.8 && (
                                   <div className="absolute right-3 top-2.5 group">
                                      <AlertTriangle className="w-4 h-4 text-orange-500 cursor-help" />
                                      <div className="absolute bottom-full right-0 mb-2 w-48 bg-slate-800 text-white text-xs rounded p-2 hidden group-hover:block z-10">
                                         Low confidence extraction. Please verify date.
                                      </div>
                                   </div>
                                )}
                              </div>
                           </div>
                        </div>

                        {/* Transaction Type & Category */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Transaction Type</label>
                              <div className="flex bg-slate-100 p-1 rounded-lg">
                                  <button
                                    type="button"
                                    onClick={() => setExtractedData({...extractedData, type: 'receivable'})}
                                    className={`flex-1 flex items-center justify-center py-2 text-sm font-medium rounded-md transition-all ${extractedData.type === 'receivable' ? 'bg-white text-green-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                  >
                                     <ArrowDownLeft className="w-4 h-4 mr-1.5" /> They Pay
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExtractedData({...extractedData, type: 'payable'})}
                                    className={`flex-1 flex items-center justify-center py-2 text-sm font-medium rounded-md transition-all ${extractedData.type === 'payable' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                  >
                                     <ArrowUpRight className="w-4 h-4 mr-1.5" /> We Pay
                                  </button>
                              </div>
                           </div>
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1.5">Category</label>
                              <div className="flex bg-slate-100 p-1 rounded-lg">
                                  <button
                                    type="button"
                                    onClick={() => setCategory('fixed')}
                                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${category === 'fixed' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                  >
                                     Fixed
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCategory('variable')}
                                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${category === 'variable' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                  >
                                     Variable
                                  </button>
                              </div>
                           </div>
                        </div>

                        {/* Project Name Input */}
                        <div>
                           <label className="block text-sm font-medium text-slate-700 mb-1.5">Project</label>
                           <input
                              type="text"
                              placeholder="Enter project name"
                              value={extractedData.projectId ? projects.find(p => p.id === extractedData.projectId)?.name || '' : ''}
                              onChange={e => {
                                 // Find project by name or create placeholder
                                 const matchingProject = projects.find(p => p.name.toLowerCase() === e.target.value.toLowerCase());
                                 setExtractedData({...extractedData, projectId: matchingProject?.id || e.target.value});
                              }}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-shadow"
                           />
                        </div>
                    </div>

                    {/* Payment List */}
                    <div className="border-t border-slate-100 pt-4">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Payment Schedule</h4>
                        <div className="bg-slate-50 rounded-lg p-3 border border-slate-100 space-y-2">
                             {extractedData.payments?.map((payment, idx) => (
                                 <div key={idx} className="flex items-center gap-2 p-2 bg-white rounded border border-slate-100 shadow-sm">
                                     <div className="flex-1 grid grid-cols-2 gap-2">
                                        <div>
                                           <label className="text-xs text-slate-500">Amount</label>
                                           <div className="relative">
                                              <div className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">$</div>
                                              <input
                                                 type="number"
                                                 value={payment.amount}
                                                 onChange={(e) => {
                                                     const newPayments = [...(extractedData.payments || [])];
                                                     newPayments[idx] = {...payment, amount: Number(e.target.value)};
                                                     setExtractedData({...extractedData, payments: newPayments});
                                                 }}
                                                 className="w-full pl-5 pr-2 py-1 border border-slate-300 rounded text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                                              />
                                           </div>
                                        </div>
                                        <div>
                                           <label className="text-xs text-slate-500">Due Date</label>
                                           <input
                                              type="date"
                                              value={payment.dueDate}
                                              onChange={(e) => {
                                                  const newPayments = [...(extractedData.payments || [])];
                                                  newPayments[idx] = {...payment, dueDate: e.target.value};
                                                  setExtractedData({...extractedData, payments: newPayments});
                                              }}
                                              className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                                           />
                                        </div>
                                     </div>
                                     <button
                                        onClick={() => {
                                           const newPayments = extractedData.payments?.filter((_, i) => i !== idx);
                                           setExtractedData({...extractedData, payments: newPayments});
                                        }}
                                        className="p-1.5 hover:bg-red-50 rounded text-slate-400 hover:text-red-600 transition-colors"
                                        title="Remove payment"
                                     >
                                        <X className="w-4 h-4" />
                                     </button>
                                 </div>
                             ))}
                             <button
                                onClick={() => {
                                   const newPayments = [...(extractedData.payments || []), { amount: 0, dueDate: '', paidDate: undefined }];
                                   setExtractedData({...extractedData, payments: newPayments});
                                }}
                                className="text-xs text-blue-600 font-medium hover:underline flex items-center mt-2 pl-1"
                             >
                                <Plus className="w-3 h-3 mr-1" /> Add Payment
                             </button>
                        </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Line Items</h4>
                        <div className="bg-slate-50 rounded-lg p-3 border border-slate-100 space-y-2">
                             {extractedData.items?.map((item, idx) => (
                                 <div key={idx} className="flex items-center text-sm p-2 bg-white rounded border border-slate-100 shadow-sm">
                                     <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-2.5"></div>
                                     <input 
                                        type="text" 
                                        value={item} 
                                        onChange={(e) => {
                                            const newItems = [...(extractedData.items || [])];
                                            newItems[idx] = e.target.value;
                                            setExtractedData({...extractedData, items: newItems});
                                        }}
                                        className="w-full bg-transparent border-none focus:ring-0 text-slate-700 p-0"
                                     />
                                 </div>
                             ))}
                             <button className="text-xs text-blue-600 font-medium hover:underline flex items-center mt-2 pl-1">
                                <Plus className="w-3 h-3 mr-1" /> Add Item
                             </button>
                        </div>
                    </div>
                </div>
                
                <div className="bg-slate-50 p-4 border-t border-slate-200 text-xs text-slate-500 flex justify-between items-center shrink-0">
                    <span>* Please check all fields before confirming.</span>
                    <button onClick={handleAIReviewSave} className="md:hidden px-4 py-2 bg-slate-900 text-white rounded-lg font-medium">Confirm</button>
                </div>
            </div>
        </div>
      </div>
    );
  }

  // --- STANDARD UPLOAD VIEW ---
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Add Contract</h1>
        <p className="text-slate-500">Upload a contract for AI extraction.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* LEFT COLUMN: Upload Area (Span 2) */}
        <div className="lg:col-span-2 h-[500px]">
            {step === 'processing' ? (
                 <div className="flex flex-col items-center justify-center h-full bg-white rounded-2xl border border-slate-200 shadow-sm">
                   <div className="relative">
                      <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                      <div className="absolute inset-0 flex items-center justify-center">
                          <Sparkles className="w-6 h-6 text-blue-600 animate-pulse" />
                      </div>
                   </div>
                   <h3 className="text-xl font-semibold text-slate-900 mt-6">Analyzing Document</h3>
                   <p className="text-slate-500 mt-2 max-w-xs text-center">AI is extracting client details, dates, and amounts...</p>
                </div>
            ) : (
                <div className="bg-white border-2 border-dashed border-slate-300 rounded-2xl flex flex-col sm:flex-row overflow-hidden h-full shadow-sm hover:shadow-md transition-shadow">
                    
                    {/* Click / Drag Area */}
                    <div 
                        className="flex-1 p-8 flex flex-col items-center justify-center hover:bg-slate-50 transition-colors cursor-pointer border-b sm:border-b-0 sm:border-r border-slate-200 relative group"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleFileDrop}
                        onClick={() => document.getElementById('fileInput')?.click()}
                    >
                        <input 
                            type="file" 
                            id="fileInput" 
                            className="hidden" 
                            accept=".pdf,.jpg,.png" 
                            onChange={handleFileSelect}
                        />
                        <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                            <Upload className="w-8 h-8" />
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">
                            Click to Upload Contract
                        </h3>
                        <p className="text-slate-500 text-sm text-center max-w-[200px]">
                            Drag & drop PDF or Image <br/> (Auto-starts extraction)
                        </p>
                    </div>

                    {/* QR Code Area */}
                    <div className="sm:w-72 bg-slate-50 p-8 flex flex-col items-center justify-center text-center">
                        <div className="bg-white p-3 rounded-xl shadow-sm mb-4 border border-slate-100">
                            <QrCode className="w-32 h-32 text-slate-900" />
                        </div>
                        <div className="flex items-center text-slate-900 font-semibold mb-1">
                            <Smartphone className="w-4 h-4 mr-2" /> Mobile Upload
                        </div>
                        <p className="text-xs text-slate-500">Scan to upload via phone</p>
                    </div>
                </div>
            )}
        </div>

        {/* RIGHT COLUMN: History (Span 1) */}
        <div className="bg-white rounded-2xl border border-slate-200 flex flex-col h-[500px] overflow-hidden shadow-sm">
             <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
                 <div className="flex items-center">
                    <History className="w-4 h-4 text-slate-500 mr-2" />
                    <h3 className="font-semibold text-slate-800 text-sm">Recent Uploads</h3>
                 </div>
                 <span className="text-xs text-slate-400">Last 5</span>
             </div>
             <div className="overflow-y-auto flex-1 p-0">
                 {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="p-3 border-b border-slate-50 hover:bg-slate-50 transition-colors flex items-center justify-between group cursor-pointer">
                        <div className="flex items-center overflow-hidden">
                           <div className="w-8 h-8 rounded bg-blue-50 text-blue-600 flex items-center justify-center mr-3 shrink-0">
                              <FileText className="w-4 h-4" />
                           </div>
                           <div className="truncate">
                              <p className="text-sm font-medium text-slate-700 group-hover:text-blue-600 truncate">Inv_2023_00{i}.pdf</p>
                              <p className="text-xs text-slate-400">2 mins ago</p>
                           </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0 ml-2" />
                    </div>
                 ))}
             </div>
        </div>
      </div>

    </div>
  );
};