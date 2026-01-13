import React, { useEffect, useRef, useState } from 'react';
import { Upload, FileText, CheckCircle, AlertTriangle, History, QrCode, Smartphone, Plus, ChevronLeft, Sparkles, ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import { Contract, ContractStatus, Project, Theme } from '../types';
//二维码
import { QRCodeCanvas } from "qrcode.react";
import {
   createMobileUploadSession,
   refreshMobileUploadToken,
   getMobileUploadSessionStatus,
} from "../services/mobileUploadService";

import { getAuthHeaders } from '../lib/auth';

interface ContractUploadPageProps {
   onSave: (contract: Contract) => void;
   onCancel: () => void;
   projects: Project[];
   theme: Theme;
}

export const ContractUploadPage: React.FC<ContractUploadPageProps> = ({ onSave, onCancel, projects, theme }) => {
   const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
   const [file, setFile] = useState<File | null>(null);
   const [fileUrl, setFileUrl] = useState<string | null>(null);
   const [extractedData, setExtractedData] = useState<Partial<Contract> | null>(null);
   const [confidence, setConfidence] = useState<Record<string, number>>({});
   const [category, setCategory] = useState<'fixed' | 'variable' | undefined>(undefined);
   const [uploadedS3Key, setUploadedS3Key] = useState<string | null>(null);
   const [isSaving, setIsSaving] = useState(false);
   const saveOnceRef = useRef(false);

   // 手机Mobile Upload States
   const [mobileSessionId, setMobileSessionId] = useState<string | null>(null);
   const [mobileToken, setMobileToken] = useState<string | null>(null);
   const [mobileStatus, setMobileStatus] = useState<string>("WAITING");
   const [mobileHandledDone, setMobileHandledDone] = useState(false);


   // Theme Helpers
   const isDark = theme === 'dark';
   const bgMain = isDark ? 'bg-[#0a0a0a]' : 'bg-[#f0f0f0]';
   const bgPanel = isDark ? 'bg-[#111]' : 'bg-white';
   const borderMain = isDark ? 'border-[#333]' : 'border-black';
   const textPrimary = isDark ? 'text-white' : 'text-black';
   const textSecondary = isDark ? 'text-[#888]' : 'text-slate-600';
   const shadowStyle = isDark ? '' : 'shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]';

   const POLICY_OPTIONS = [
      { id: '1', name: 'Due on Receipt' },
      { id: '2', name: 'Net 7' },
      { id: '3', name: 'Net 15' },
      { id: '4', name: 'Net 30' },
      { id: '5', name: 'Net 60' },
      { id: '6', name: 'Next Month 20th' },
      { id: '7', name: 'Not Applicable' },
   ];

   const findPolicyByName = (name: string) => POLICY_OPTIONS.find(p => p.name === name);


   //手机二维码值QR code value for mobile upload
   const PUBLIC_BASE =
      import.meta.env.VITE_PUBLIC_BASE_URL || window.location.origin;

   const qrValue =
      mobileSessionId && mobileToken
         ? `${PUBLIC_BASE}/m/upload?sid=${encodeURIComponent(mobileSessionId)}&t=${encodeURIComponent(mobileToken)}`
         : "";






   // Cleanup object URL to avoid memory leaks
   useEffect(() => {
      return () => {
         if (fileUrl) {
            URL.revokeObjectURL(fileUrl);
         }
      };
   }, [fileUrl]);

   // --- MOBILE UPLOAD LOGIC START---
   // ✅ 防止“旧 session 的定时器”继续发请求造成 404：只允许最新 sessionId 生效
   const activeMobileSessionIdRef = useRef<string | null>(null);

   // ① 创建 session + 每25秒刷新 token（≈30秒变一次二维码）
   useEffect(() => {
      let refreshTimer: number | undefined;

      const startSession = async () => {
         try {
            const s = await createMobileUploadSession();
            console.log("create session resp:", s);
            activeMobileSessionIdRef.current = s.sessionId;
            setMobileSessionId(s.sessionId);
            setMobileToken(s.token);
            setMobileStatus("WAITING");
            setMobileHandledDone(false);

            refreshTimer = window.setInterval(async () => {
               try {
                  // 只允许最新的 sessionId 发起 refresh
                  if (activeMobileSessionIdRef.current !== s.sessionId) return;
                  const r = await refreshMobileUploadToken(s.sessionId);
                  setMobileToken(r.token);
               } catch (e: any) {
                  // ✅ 后端是内存 session：如果服务重启/会话过期，会返回 404
                  // 这里自动重建 session，避免前端不断刷 404
                  if (e?.status === 404) {
                     console.warn("refresh token 404 => recreate mobile upload session");
                     if (refreshTimer) window.clearInterval(refreshTimer);
                     refreshTimer = undefined;
                     await startSession();
                     return;
                  }
                  console.error("refresh token failed:", e);
               }
            }, 25000);
         } catch (e) {
            console.error("create session failed:", e);


            setMobileStatus("FAILED");
         }
      };

      startSession();

      return () => {
         // 组件卸载/重跑 effect 时，阻止旧 session 再发请求
         activeMobileSessionIdRef.current = null;
         if (refreshTimer) window.clearInterval(refreshTimer);
      };
   }, []);

   // ② 轮询 session 状态：DONE → 自动进入 review（复用你现有映射逻辑）
   useEffect(() => {
      if (!mobileSessionId) return;

      let pollTimer: number | undefined;

      pollTimer = window.setInterval(async () => {
         try {
            const st = await getMobileUploadSessionStatus(mobileSessionId);
            setMobileStatus(st.status);

            if (st.status === "DONE" && st.extracted && !mobileHandledDone) {
               setMobileHandledDone(true);

               // 设置文件 URL 用于 preview
               setFileUrl(st.fileUrl);

               // ✅ 把 extracted 映射成你现有的 Contract 结构，并进入 review
               const extracted = st.extracted;

               const mapped: Partial<Contract> = {
                  clientName: extracted?.organization_name || extracted?.customer_name || "",
                  contractNumber: extracted?.contract?.contract_number || "",
                  contractTitle:
                     extracted?.contract?.title ||
                     extracted?.contract?.contract_number ||
                     "UNTITLED CONTRACT",
                  amount: Number(extracted?.contract?.total_amount || 0),
                  issueDate: extracted?.contract?.signed_date || new Date().toISOString().slice(0, 10),
                  dueDate: extracted?.payment_terms?.[0]?.due_date || "",
                  status: ContractStatus.NORMAL,
                  paymentTermsSummary: extracted?.description || "",
                  payments: (extracted?.payment_terms || []).map((p: any) => ({
                     stage_name: p.stage_name || "",
                     amount: Number(p.amount || 0),
                     dueDate: p.due_date || "",
                     paidDate: undefined,
                  })),
               };

               setExtractedData(mapped);
               setConfidence({
                  clientName: 0.9,
                  contractNumber: 0.9,
                  amount: 0.9,
                  dueDate: 0.9,
               });
               setStep("review");
            }
         } catch (e: any) {
            // session 不存在/过期：UI 标记 EXPIRED，让二维码刷新逻辑重建
            if (e?.status === 404) {
               setMobileStatus("EXPIRED");
               return;
            }
            console.error("poll status failed:", e);
         }
      }, 10000);

      return () => {
         if (pollTimer) window.clearInterval(pollTimer);
      };
   }, [mobileSessionId, mobileHandledDone]);

   // --- MOBILE UPLOAD LOGIC END---



   const processFile = async (uploadedFile: File) => {
      setFile(uploadedFile);

      const url = URL.createObjectURL(uploadedFile);
      setFileUrl(url);

      setStep('processing');
      setUploadedS3Key(null);

      try {
         const formData = new FormData();
         // ✅ 必须是 'files'，后端 multer 是 upload.array('files')
         formData.append('files', uploadedFile);

         const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

         // Get auth headers and remove Content-Type to let browser set it for FormData
         const authHeaders = await getAuthHeaders();
         const { 'Content-Type': _, ...headersWithoutContentType } = authHeaders as Record<string, string>;

         const resp = await fetch(`${API_BASE}/api/extract`, {
            method: 'POST',
            headers: headersWithoutContentType,
            body: formData,
         });

         if (!resp.ok) {
            const errText = await resp.text();
            throw new Error(`Extract failed: ${resp.status} ${errText}`);
         }

         const json = await resp.json();
         const extracted = json?.data?.extracted;

         const s3Key = json?.data?.uploaded_files?.[0]?.s3_key || null;
         setUploadedS3Key(s3Key);
         console.log('[ContractUploadPage] s3Key from extract:', s3Key);

         const mapped: Partial<Contract> = {
            clientName: extracted?.organization_name || extracted?.customer_name || '',
            contractNumber: extracted?.contract?.contract_number || '',
            contractTitle:
               extracted?.contract?.title
               || extracted?.contract?.contract_number
               || 'UNTITLED CONTRACT',
            amount: Number(extracted?.contract?.total_amount || 0),
            issueDate: extracted?.contract?.signed_date || new Date().toISOString().slice(0, 10),
            dueDate: extracted?.payment_terms?.[0]?.due_date || '',
            status: ContractStatus.NORMAL,
            // type: 'receivable',
            paymentTermsSummary: extracted?.description || '',
            payments: (extracted?.payment_terms || []).map((p: any) => ({
               stage_name: p.stage_name || '',
               amount: Number(p.amount || 0),
               dueDate: p.due_date || '',
               paidDate: undefined,
            })),
         };


         setExtractedData(mapped);

         // 先固定置信度（后面再做真实）
         setConfidence({
            clientName: 0.9,
            contractNumber: 0.9,
            amount: 0.9,
            dueDate: 0.9,
         });

         setStep('review');
      } catch (e: any) {
         console.error(e);
         alert(e?.message || 'Upload/extract failed');
         setStep('upload');
      }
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



   const handleAIReviewSave = async () => {
      if (!extractedData) return;
      if (isSaving || saveOnceRef.current) return;

      if (!extractedData.type) {
         alert('Please select IN or OUT before saving.');
         return;
      }
      if (!category) {
         alert('Please select Fixed or Variable before saving.');
         return;
      }

      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

      const contractPayload = {
         contractNumber: extractedData.contractNumber || '',
         title: extractedData.contractTitle || extractedData.contractNumber || 'UNTITLED CONTRACT',

         direction: extractedData.type === 'receivable' ? 'RECEIVABLE' : 'PAYABLE',
         cashflowType: category === 'fixed' ? 'FIXED' : 'VARIABLE',

         totalAmount: Number(extractedData.amount || 0),

         customerId: extractedData.customerId || null,
         projectId: extractedData.projectId || null,

         signedDate: extractedData.issueDate || null,
         expirationDate: null,

         purchaseOrderNumber: extractedData.purchaseOrderNumber || null,
         paymentTermsSummary: extractedData.paymentTermsSummary || null,

         s3Key: uploadedS3Key,
      };

      try {
         setIsSaving(true);
         saveOnceRef.current = true;

         // 1) create contract
         const contractResp = await fetch(`${API_BASE}/api/contract`, {
            method: 'POST',
            headers: await getAuthHeaders(),
            body: JSON.stringify(contractPayload),
         });

         if (!contractResp.ok) {
            const errText = await contractResp.text();
            throw new Error(`Create contract failed: ${contractResp.status} ${errText}`);
         }

         const createdContract = await contractResp.json();
         const contractId = createdContract.id;
         const alreadyExists = Boolean(createdContract?.alreadyExists);

         // 2) create payment terms
         const payments = extractedData.payments || [];

         // 如果合同已存在（幂等命中），不要重复插 payment terms
         if (!alreadyExists) {
            for (let i = 0; i < payments.length; i++) {
               const p: any = payments[i];

               const termPayload = {
                  sortOrder: i + 1,
                  stageName: p.stage_name || '',     // ✅ 对齐你现在 payment 的字段名
                  amount: Number(p.amount || 0),
                  dueDate: p.dueDate || null,        // ✅ 对齐你现在 payment 的字段名
                  direction: extractedData.type === 'receivable' ? 'RECEIVABLE' : 'PAYABLE',
                  // 可选：如果提取结果里带了 policy 信息，传给后端用于落库 payment_policy_name
                  paymentPolicyId: p.payment_policy_id || null,
                  paymentPolicyName: p.payment_policy_name || null,
               };

               const termResp = await fetch(`${API_BASE}/api/contract/${contractId}/payment-terms`, {
                  method: 'POST',
                  headers: await getAuthHeaders(),
                  body: JSON.stringify(termPayload),
               });

               if (!termResp.ok) {
                  const errText = await termResp.text();
                  throw new Error(`Create payment term failed: ${termResp.status} ${errText}`);
               }
            }
         }





         // 3) update UI list (optional)
         onSave({
            id: contractId,
            customerId: extractedData.customerId || '',
            projectId: extractedData.projectId || '',
            contractNumber: extractedData.contractNumber || '',
            contractTitle: extractedData.contractTitle || '',
            purchaseOrderNumber: extractedData.purchaseOrderNumber || '',
            clientName: extractedData.clientName || '',
            type: extractedData.type as any,
            amount: Number(extractedData.amount || 0),
            dueDate: extractedData.dueDate || '',
            status: ContractStatus.NORMAL,
            archived: false,
            issueDate: extractedData.issueDate || '',
            paidDate: undefined,
            items: [],
            // payments: payments as any,
            paymentTermsSummary: extractedData.paymentTermsSummary || '',
            payments: payments.map((p: any) => ({
               ...p,
               // ✅ 保证字段名跟详情页一致（snake_case）
               payment_policy_id: p.payment_policy_id || null,
               payment_policy_name: p.payment_policy_name || null,
               due_date: p.dueDate || null,          // 如果详情页用的是 due_date
               dueDate: p.dueDate || null,           // 兼容你当前前端旧字段
            })) as any,
         } as any);

      } catch (e: any) {
         console.error(e);
         alert(e?.message || 'Save failed');
         // allow retry after failure
         saveOnceRef.current = false;
      } finally {
         setIsSaving(false);
      }
   };







   // --- REVIEW VIEW (Split Screen) ---
   if (step === 'review' && extractedData) {
      return (
         <div className={`h-full ${bgMain} ${textPrimary} font-sans flex flex-col p-6 gap-6`}>
            <div className={`flex justify-between items-center mb-4 pb-4 border-b-4 ${borderMain}`}>
               <div className="flex items-center">
                  <button onClick={() => setStep('upload')} className={`mr-4 p-2 border-2 ${borderMain} hover:bg-[#ccff00] hover:text-black transition-all`}>
                     <ChevronLeft className="w-6 h-6" />
                  </button>
                  <div>
                     <h1 className="text-3xl font-black uppercase tracking-tighter">Review Extraction</h1>
                     <p className={`font-mono text-xs font-bold uppercase ${textSecondary}`}>// Verify AI data vs Original Document</p>
                  </div>
               </div>
               <div className="flex gap-4">
                  <button onClick={() => setStep('upload')} className={`px-6 py-2 border-2 ${borderMain} font-bold uppercase hover:bg-red-500 hover:text-white transition-all`}>
                     Discard
                  </button>
                  <button
                     onClick={handleAIReviewSave}
                     disabled={isSaving}
                     className={`
                    px-6 py-2 bg-[#ccff00] text-black font-black uppercase tracking-widest 
                    border-2 border-black ${shadowStyle} hover:-translate-y-1 hover:shadow-none transition-all
                    disabled:opacity-60 disabled:cursor-not-allowed
                `}
                  >
                     {isSaving ? 'Saving...' : 'Confirm & Save'}
                  </button>
               </div>
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
               {/* Left Side: Document Preview */}
               <div className={`bg-[#333] border-2 ${borderMain} flex flex-col relative`}>
                  <div className="bg-black text-white px-4 py-3 flex justify-between items-center border-b-2 border-[#555] font-mono text-xs font-bold uppercase">
                     <span className="flex items-center"><FileText className="w-3 h-3 mr-2" /> {file?.name}</span>
                     <span className="bg-[#ccff00] text-black px-2 py-0.5">Preview Mode</span>
                  </div>
                  <div className="flex-1 bg-[#222] relative overflow-auto flex items-center justify-center p-4">
                     {file && file.type === 'application/pdf' ? (
                        <iframe src={fileUrl || ''} className="w-full h-full border-2 border-white/10" title="PDF Preview"></iframe>
                     ) : fileUrl ? (
                        <img src={fileUrl} className="max-w-full max-h-full object-contain border-2 border-white/10" alt="Document Preview" />
                     ) : (
                        <div className="text-[#666] flex flex-col items-center">
                           <FileText className="w-16 h-16 mb-4 opacity-50" />
                           <p className="font-mono text-sm uppercase">No Preview Available</p>
                        </div>
                     )}
                  </div>
               </div>

               {/* Right Side: Extraction Form */}
               <div className={`${bgPanel} border-2 ${borderMain} ${shadowStyle} flex flex-col overflow-hidden`}>
                  <div className={`px-6 py-4 border-b-2 ${borderMain} ${isDark ? 'bg-[#1a1a1a]' : 'bg-slate-50'} flex justify-between items-center shrink-0`}>
                     <h3 className="font-black uppercase tracking-wider text-sm flex items-center">
                        <Sparkles className="w-4 h-4 text-[#ccff00] mr-2" /> Extracted Data
                     </h3>
                     <span className={`text-[10px] font-mono font-bold border border-current px-2 py-1 uppercase ${isDark ? 'text-[#ccff00]' : 'text-blue-600'}`}>
                        Confidence: High
                     </span>
                  </div>

                  <div className="p-6 overflow-y-auto flex-1 space-y-6">
                     {/* Primary Info */}
                     <div className="space-y-4">
                        <div>
                           <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Contract Title</label>
                           <div className="relative">
                              <input
                                 type="text"
                                 value={extractedData.contractTitle}
                                 onChange={e => setExtractedData({ ...extractedData, contractTitle: e.target.value })}
                                 className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono uppercase focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                              />
                           </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Client Name</label>
                              <div className="relative">
                                 <input
                                    type="text"
                                    value={extractedData.clientName}
                                    onChange={e => setExtractedData({ ...extractedData, clientName: e.target.value })}
                                    className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono uppercase focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                                 />
                                 {confidence.clientName > 0.9 && <CheckCircle className="absolute right-3 top-3.5 w-4 h-4 text-green-500 pointer-events-none" />}
                              </div>
                           </div>
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Contract No.</label>
                              <div className="relative">
                                 <input
                                    type="text"
                                    value={extractedData.contractNumber}
                                    onChange={e => setExtractedData({ ...extractedData, contractNumber: e.target.value })}
                                    className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono uppercase focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                                 />
                              </div>
                           </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Total Amount</label>
                              <div className="relative">
                                 <div className={`absolute left-4 top-3.5 font-bold ${textSecondary}`}>$</div>
                                 <input
                                    type="number"
                                    value={extractedData.amount}
                                    onChange={e => setExtractedData({ ...extractedData, amount: Number(e.target.value) })}
                                    className={`w-full pl-8 pr-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                                 />
                              </div>
                           </div>
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Due Date</label>
                              <div className="relative">
                                 <input
                                    type="date"
                                    value={extractedData.dueDate}
                                    onChange={e => setExtractedData({ ...extractedData, dueDate: e.target.value })}
                                    className={`
                                        w-full px-4 py-3 bg-transparent border-2 font-bold font-mono uppercase focus:outline-none 
                                        ${confidence.dueDate < 0.8 ? 'border-orange-500 text-orange-500' : `${borderMain} focus:border-[#ccff00]`}
                                    `}
                                 />
                              </div>
                           </div>

                           {/* ✅ Sign Date */}
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Sign Date</label>
                              <input
                                 type="date"
                                 value={extractedData.issueDate || ''}
                                 onChange={(e) => setExtractedData({ ...extractedData, issueDate: e.target.value })}
                                 className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono uppercase focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                              />
                           </div>



                           {/* Project Name */}
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Project Name</label>
                              <select
                                 value={extractedData.projectId || ''}
                                 onChange={(e) => setExtractedData({ ...extractedData, projectId: e.target.value })}
                                 className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain} font-bold font-mono uppercase focus:outline-none focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                              >
                                 <option value="" disabled>SELECT PROJECT</option>
                                 {projects.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                 ))}
                              </select>
                           </div>

                           {/* PURCHASE ORDER (under SIGN DATE) */}
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">
                                 Purchase Order
                              </label>
                              <input
                                 type="text"
                                 placeholder="ENTER PURCHASE ORDER"
                                 value={extractedData.purchaseOrderNumber || ''}
                                 onChange={(e) =>
                                    setExtractedData({ ...extractedData, purchaseOrderNumber: e.target.value })
                                 }
                                 className={`w-full px-4 py-3 bg-transparent border-2 ${borderMain}
                font-bold font-mono uppercase focus:outline-none
                focus:bg-[rgba(255,255,255,0.05)] focus:border-[#ccff00]`}
                              />
                           </div>



                        </div>

                        {/* Transaction Type & Category */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Transaction Type （*CHOOSE）</label>
                              <div className={`flex border-2 ${borderMain} p-1 gap-1`}>
                                 <button
                                    type="button"
                                    onClick={() => setExtractedData({ ...extractedData, type: 'receivable' })}
                                    className={`flex-1 py-2 text-xs font-black uppercase transition-all ${extractedData.type === 'receivable' ? 'bg-[#ccff00] text-black' : `${textSecondary} hover:text-current`}`}
                                 >
                                    IN
                                 </button>
                                 <button
                                    type="button"
                                    onClick={() => setExtractedData({ ...extractedData, type: 'payable' })}
                                    className={`flex-1 py-2 text-xs font-black uppercase transition-all ${extractedData.type === 'payable' ? 'bg-[#ff3366] text-white' : `${textSecondary} hover:text-current`}`}
                                 >
                                    OUT
                                 </button>
                              </div>
                           </div>
                           <div>
                              <label className="text-[10px] font-black uppercase tracking-wider block mb-1">Category（*CHOOSE）</label>
                              <div className={`flex border-2 ${borderMain} p-1 gap-1`}>
                                 <button
                                    type="button"
                                    onClick={() => setCategory('fixed')}
                                    className={`flex-1 py-2 text-xs font-black uppercase transition-all ${category === 'fixed' ? (isDark ? 'bg-white text-black' : 'bg-black text-white') : `${textSecondary} hover:text-current`}`}
                                 >
                                    Fixed
                                 </button>
                                 <button
                                    type="button"
                                    onClick={() => setCategory('variable')}
                                    className={`flex-1 py-2 text-xs font-black uppercase transition-all ${category === 'variable' ? (isDark ? 'bg-white text-black' : 'bg-black text-white') : `${textSecondary} hover:text-current`}`}
                                 >
                                    Variable
                                 </button>
                              </div>
                           </div>
                        </div>
                     </div>

                     {/* Payment List */}
                     <div className={`border-t-2 ${borderMain} pt-4 border-dashed`}>
                        <h4 className={`text-xs font-black ${textSecondary} uppercase tracking-widest mb-3`}>Payment Schedule</h4>
                        <div className={`border-2 ${borderMain} p-3 space-y-2 bg-[rgba(0,0,0,0.02)]`}>


                           {/* ===== Header Row ===== */}
                           <div className={`flex items-center gap-2 px-2 pb-2 border-b-2 ${borderMain}`}>
                              <div className="flex-1 grid grid-cols-[11fr_5fr_4fr_4fr] gap-2">
                                 <div className={`text-xs font-black ${textSecondary} uppercase tracking-widest font-mono`}>ITEM</div>
                                 <div className={`text-xs font-black ${textSecondary} uppercase tracking-widest font-mono`}>AMOUNT</div>
                                 <div className={`text-xs font-black ${textSecondary} uppercase tracking-widest font-mono`}>DUE DATE</div>
                                 {/* <div className={`text-xs font-black ${textSecondary} uppercase tracking-widest font-mono`}>PAYMENT POLICY</div> */}
                                 <div className={`text-xs font-black ${textSecondary} uppercase tracking-widest font-mono`}>PAYMENT POLICY</div>








                              </div>
                              {/* 和右侧 X 对齐占位 */}
                              <div className="w-6" />
                           </div>


                           {extractedData.payments?.map((payment, idx) => (
                              <div key={idx} className={`flex items-center gap-2 p-2 border-2 ${borderMain} ${bgPanel}`}>
                                 <div className="flex-1 grid grid-cols-[11fr_5fr_4fr_4fr] gap-2">

                                    {/* 

                                    <div className="relative">
                                       <div className={`absolute left-2 top-1/2 -translate-y-1/2 ${textSecondary} pointer-events-none text-xs`}>$</div>
                                       <input
                                          type="number"
                                          value={payment.amount}
                                          onChange={(e) => {
                                             const newPayments = [...(extractedData.payments || [])];
                                             newPayments[idx] = { ...payment, amount: Number(e.target.value) };
                                             setExtractedData({ ...extractedData, payments: newPayments });
                                          }}
                                          className={`w-full pl-5 pr-2 py-1 bg-transparent border-b-2 ${borderMain} font-mono font-bold text-xs focus:outline-none`}
                                       />
                                    </div>
                                    <input
                                       type="date"
                                       value={payment.dueDate}
                                       onChange={(e) => {
                                          const newPayments = [...(extractedData.payments || [])];
                                          newPayments[idx] = { ...payment, dueDate: e.target.value };
                                          setExtractedData({ ...extractedData, payments: newPayments });
                                       }}
                                       className={`w-full px-2 py-1 bg-transparent border-b-2 ${borderMain} font-mono font-bold text-xs focus:outline-none`}
                                    />
                                 </div> */}

                                    {/* stage_name（最左列） */}
                                    <textarea
                                       value={payment.stage_name || ''}
                                       placeholder="Stage Name"
                                       onChange={(e) => {
                                          const newPayments = [...(extractedData.payments || [])];
                                          newPayments[idx] = { ...payment, stage_name: e.target.value };
                                          setExtractedData({ ...extractedData, payments: newPayments });
                                       }}
                                       rows={2}
                                       className={`w-full px-2 py-1 bg-transparent border-b-2 ${borderMain} font-mono font-bold text-xs focus:outline-none resize-none`}
                                       style={{ minHeight: '2.5rem' }}
                                    />

                                    {/* amount */}
                                    <div className="relative">
                                       <div className={`absolute left-2 top-1/2 -translate-y-1/2 ${textSecondary} pointer-events-none text-xs`}>$</div>
                                       <input
                                          type="number"
                                          value={payment.amount}
                                          onChange={(e) => {
                                             const newPayments = [...(extractedData.payments || [])];
                                             newPayments[idx] = { ...payment, amount: Number(e.target.value) };
                                             setExtractedData({ ...extractedData, payments: newPayments });
                                          }}
                                          className={`w-full pl-5 pr-2 py-1 bg-transparent border-b-2 ${borderMain} font-mono font-bold text-xs focus:outline-none`}
                                       />
                                    </div>

                                    {/* dueDate */}
                                    <input
                                       type="date"
                                       value={payment.dueDate}
                                       onChange={(e) => {
                                          const newPayments = [...(extractedData.payments || [])];
                                          newPayments[idx] = { ...payment, dueDate: e.target.value };
                                          setExtractedData({ ...extractedData, payments: newPayments });
                                       }}
                                       className={`w-full px-2 py-1 bg-transparent border-b-2 ${borderMain} font-mono font-bold text-xs focus:outline-none`}
                                    />
                                    {/* 第4列*/}
                                    {/* <div className={`w-full px-2 py-1 border-b-2 ${borderMain}`} /><select
                                       defaultValue=""
                                       className={`w-full px-2 py-1 bg-transparent border-b-2 ${borderMain}
              font-mono font-bold text-[11px] focus:outline-none`}
                                    >
                                       <option value="" disabled>
                                          CHOOSE
                                       </option>
                                       <option value="Due on Receipt">Due on Receipt</option>
                                       <option value="Net 7">Net 7</option>
                                       <option value="Net 15">Net 15</option>
                                       <option value="Net 30">Net 30</option>
                                       <option value="Net 60">Net 60</option>
                                       <option value="Next Month 20th">Next Month 20th</option>
                                       <option value="Not Applicable">Not Applicable</option>
                                    </select> */}
                                    <select
                                       value={(payment as any).payment_policy_id || ''}   // ✅ 受控 value
                                       onChange={(e) => {
                                          const policyId = e.target.value;
                                          const policy = POLICY_OPTIONS.find(p => p.id === policyId);

                                          const newPayments = [...(extractedData.payments || [])];
                                          newPayments[idx] = {
                                             ...payment,
                                             payment_policy_id: policyId,
                                             payment_policy_name: policy?.name || '',
                                          };
                                          setExtractedData({ ...extractedData, payments: newPayments });
                                       }}
                                       className={`w-full px-2 py-1 bg-transparent border-b-2 ${borderMain}
    font-mono font-bold text-[11px] focus:outline-none`}
                                    >
                                       <option value="" disabled>CHOOSE</option>
                                       {POLICY_OPTIONS.map(p => (
                                          <option key={p.id} value={p.id}>{p.name}</option>
                                       ))}
                                    </select>

                                 </div>



                                 <button
                                    onClick={() => {
                                       const newPayments = extractedData.payments?.filter((_, i) => i !== idx);
                                       setExtractedData({ ...extractedData, payments: newPayments });
                                    }}
                                    className="p-1 hover:bg-red-500 hover:text-white transition-colors border-2 border-transparent hover:border-black"
                                 >
                                    <X className="w-4 h-4" />
                                 </button>
                              </div>
                           ))}
                           <button
                              onClick={() => {
                                 const newPayments = [
                                    ...(extractedData.payments || []),
                                    { stage_name: '', amount: 0, dueDate: '', paidDate: undefined }
                                 ];
                                 setExtractedData({ ...extractedData, payments: newPayments });
                              }}
                              className={`text-xs font-black uppercase hover:text-[#ccff00] flex items-center mt-2 pl-1 ${textPrimary}`}
                           >
                              <Plus className="w-3 h-3 mr-1" /> Add Payment
                           </button>
                        </div>
                     </div>


                     {/* ================== Payment Terms Summary ================== */}
                     <div className="mt-6">
                        <div className="text-xs font-bold tracking-widest mb-2 text-gray-500">
                           PAYMENT TERMS SUMMARY
                        </div>

                        <div className="border rounded-md p-4 bg-gray-50">
                           <div className="flex items-start gap-2">
                              {/* 绿色小方块 */}
                              <div className="w-2 h-2 mt-2 bg-lime-400 flex-shrink-0" />

                              {/* 文本框 */}
                              <textarea
                                 rows={4}
                                 placeholder="Describe payment terms here..."
                                 value={extractedData.paymentTermsSummary || ''}
                                 onChange={(e) => {
                                    setExtractedData({
                                       ...extractedData,
                                       paymentTermsSummary: e.target.value
                                    });
                                 }}
                                 className={`w-full bg-transparent text-sm leading-relaxed font-mono font-bold ${textPrimary} focus:outline-none resize-none`}
                              />
                           </div>
                        </div>

                     </div>

                  </div>
               </div>
            </div>
         </div>
      );
   }

   // --- STANDARD UPLOAD VIEW ---
   return (
      <div className={`h-full ${bgMain} ${textPrimary} font-sans flex flex-col p-6 gap-6`}>

         {/* Header */}
         <div className={`border-b-4 ${borderMain} pb-6`}>
            <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter leading-none flex items-center gap-3">
               <Upload className={`w-8 h-8 md:w-10 md:h-10 ${isDark ? 'text-[#ccff00]' : 'text-black'}`} />
               Add Contract
            </h1>
            <p className={`font-mono font-bold text-sm ${textSecondary} mt-2 uppercase`}>// Upload a contract for AI extraction</p>
         </div>

         <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* LEFT COLUMN: Upload Area (Span 2) */}
            <div className="lg:col-span-2 h-[500px]">
               {step === 'processing' ? (
                  <div className={`flex flex-col items-center justify-center h-full ${bgPanel} border-2 ${borderMain} ${shadowStyle}`}>
                     <div className="relative">
                        <div className={`w-24 h-24 border-8 border-t-[#ccff00] border-r-[#ccff00] ${isDark ? 'border-b-[#333] border-l-[#333]' : 'border-b-gray-300 border-l-gray-300'} rounded-full animate-spin`}></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                           <Sparkles className="w-8 h-8 text-[#ccff00] animate-pulse" />
                        </div>
                     </div>
                     <h3 className="text-2xl font-black uppercase tracking-tight mt-8">Analyzing Document</h3>
                     <div className="mt-4 flex items-center gap-2 font-mono text-sm font-bold uppercase opacity-60">
                        <span className="w-2 h-2 bg-[#ccff00] animate-pulse"></span>
                        AI Extraction in progress...
                     </div>
                  </div>
               ) : (
                  <div className={`${bgPanel} border-2 ${borderMain} flex flex-col sm:flex-row overflow-hidden h-full ${shadowStyle}`}>

                     {/* Click / Drag Area */}
                     <div
                        className={`
                            flex-1 p-8 flex flex-col items-center justify-center cursor-pointer 
                            border-b-2 sm:border-b-0 sm:border-r-2 ${borderMain} relative group transition-colors
                            ${isDark ? 'hover:bg-[#1a1a1a]' : 'hover:bg-slate-50'}
                        `}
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
                        <div className={`
                            w-24 h-24 rounded-full border-4 ${borderMain} flex items-center justify-center mb-8 
                            group-hover:scale-110 transition-transform ${isDark ? 'bg-[#222] text-[#ccff00]' : 'bg-[#ccff00] text-black'}
                        `}>
                           <Upload className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-black uppercase tracking-tight mb-2 text-center">
                           Click to Upload
                        </h3>
                        <p className={`font-mono font-bold text-sm uppercase text-center ${textSecondary}`}>
                           Drag & drop PDF or Image <br /> (Auto-starts extraction)
                        </p>
                     </div>

                     {/* QR Code Area */}
                     <div className={`sm:w-80 ${isDark ? 'bg-[#0a0a0a]' : 'bg-slate-50'} p-8 flex flex-col items-center justify-center text-center`}>
                        <div className={`bg-white p-4 border-4 ${borderMain} mb-6`}>
                           {/* <QrCode className="w-32 h-32 text-black" /> */}
                           {qrValue ? (
                              <QRCodeCanvas value={qrValue} size={128} includeMargin />
                           ) : (
                              <div className="w-32 h-32 flex items-center justify-center text-xs font-mono">
                                 Loading...
                              </div>
                           )}
                        </div>
                        <p className={`mt-2 font-mono font-bold text-[10px] uppercase ${textSecondary}`}>
                           Status: {mobileStatus}
                        </p>


                        <div className={`flex items-center font-black uppercase tracking-wider mb-2 ${textPrimary}`}>
                           <Smartphone className="w-5 h-5 mr-2" /> Mobile Upload
                        </div>
                        <p className={`font-mono font-bold text-xs uppercase ${textSecondary}`}>Scan to upload via phone</p>
                     </div>
                  </div>
               )}
            </div>

            {/* RIGHT COLUMN: History (Span 1) */}
            <div className={`${bgPanel} border-2 ${borderMain} flex flex-col h-[500px] overflow-hidden ${shadowStyle}`}>
               <div className={`p-4 border-b-2 ${borderMain} ${isDark ? 'bg-[#1a1a1a]' : 'bg-slate-50'} flex items-center justify-between shrink-0`}>
                  <div className="flex items-center">
                     <History className={`w-4 h-4 mr-2 ${textSecondary}`} />
                     <h3 className="font-black uppercase tracking-wider text-sm">Recent Uploads</h3>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 border border-current ${textSecondary}`}>LAST 5</span>
               </div>
               <div className="overflow-y-auto flex-1 p-0">
                  {[1, 2, 3, 4, 5].map((i) => (
                     <div key={i} className={`
                        p-4 border-b-2 ${borderMain} flex items-center justify-between group cursor-pointer transition-colors
                        ${isDark ? 'hover:bg-[#ccff00] hover:text-black' : 'hover:bg-[#ccff00] hover:text-black'}
                    `}>
                        <div className="flex items-center overflow-hidden">
                           <div className={`
                               w-10 h-10 border-2 ${borderMain} flex items-center justify-center mr-4 shrink-0
                               ${isDark ? 'bg-[#222] text-[#ccff00] group-hover:bg-black group-hover:text-white' : 'bg-black text-white group-hover:bg-black group-hover:text-[#ccff00]'}
                           `}>
                              <FileText className="w-5 h-5" />
                           </div>
                           <div className="truncate">
                              <p className="text-sm font-black uppercase truncate leading-tight">Inv_2023_00{i}.pdf</p>
                              <p className={`text-[10px] font-mono font-bold mt-1 ${isDark ? 'text-[#888]' : 'text-slate-500'} group-hover:text-black`}>2 MINS AGO</p>
                           </div>
                        </div>
                        <CheckCircle className="w-5 h-5 text-green-500 shrink-0 ml-2 group-hover:text-black" />
                     </div>
                  ))}
               </div>
            </div>
         </div>

      </div>
   );
};