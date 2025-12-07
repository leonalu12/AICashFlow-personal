
import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Maximize2, Minimize2 } from 'lucide-react';
import { sendMessageToGemini } from '../services/geminiService';

interface Message {
  role: 'user' | 'ai';
  text: string;
}

interface HomeChatWidgetProps {
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
}

export const HomeChatWidget: React.FC<HomeChatWidgetProps> = ({ isFullScreen, onToggleFullScreen }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', text: 'Hello! I can analyze this chart data for you. What would you like to know?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (text: string) => {
    if (!text.trim()) return;
    
    setMessages(prev => [...prev, { role: 'user', text }]);
    setInput('');
    setIsLoading(true);

    const response = await sendMessageToGemini(text);

    setIsLoading(false);
    setMessages(prev => [...prev, { role: 'ai', text: response }]);
  };

  const sampleQuestions = [
    "Explain the trend",
    "Predict next month",
    "Why the dip?"
  ];

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden h-full transition-all duration-300 
        ${isFullScreen 
            ? 'rounded-l-none rounded-r-2xl border border-l-0 border-slate-200 shadow-2xl' 
            : ''
        }`}>
       {/* Header */}
       <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-2">
             <div className="bg-blue-100 p-1.5 rounded-lg">
                <Sparkles className="w-4 h-4 text-blue-600" />
             </div>
             <h3 className="font-bold text-slate-800 text-sm">AI Assistant</h3>
          </div>
          <button onClick={onToggleFullScreen} className="text-slate-400 hover:text-blue-600 transition-colors p-1 hover:bg-white rounded-md" title={isFullScreen ? "Exit Full Screen" : "Full Screen View"}>
             {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
       </div>

       {/* Messages */}
       <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white scrollbar-thin scrollbar-thumb-slate-200">
          {messages.map((msg, i) => (
             <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-700 rounded-bl-none'}`}>
                   {msg.text}
                </div>
             </div>
          ))}
          {isLoading && (
             <div className="flex justify-start">
               <div className="bg-slate-100 rounded-2xl rounded-bl-none px-3 py-2">
                 <div className="flex gap-1">
                   <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></div>
                   <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-75"></div>
                   <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-150"></div>
                 </div>
               </div>
             </div>
          )}
          <div ref={messagesEndRef} />
       </div>

       {/* Sample Questions */}
       {messages.length < 3 && !isLoading && (
         <div className="px-4 pb-2">
           <p className="text-[10px] text-slate-400 font-bold mb-2 uppercase tracking-wider">Quick Ask</p>
           <div className="flex flex-wrap gap-2">
             {sampleQuestions.map((q, i) => (
               <button 
                 key={i} 
                 onClick={() => handleSend(q)}
                 className="text-xs bg-slate-50 border border-slate-200 text-slate-600 px-2 py-1.5 rounded-lg hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition-colors"
               >
                 {q}
               </button>
             ))}
           </div>
         </div>
       )}

       {/* Input */}
       <div className="p-3 border-t border-slate-100 bg-slate-50">
          <div className="relative">
             <input 
               value={input}
               onChange={e => setInput(e.target.value)}
               onKeyDown={e => e.key === 'Enter' && handleSend(input)}
               placeholder="Ask about data..."
               className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white"
             />
             <button 
               onClick={() => handleSend(input)}
               disabled={!input.trim() || isLoading}
               className="absolute right-1.5 top-1.5 p-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
             >
               <Send className="w-3.5 h-3.5" />
             </button>
          </div>
       </div>
    </div>
  );
};
