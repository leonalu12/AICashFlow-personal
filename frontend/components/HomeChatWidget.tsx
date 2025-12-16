
import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Maximize2, Minimize2, MessageSquare } from 'lucide-react';
import { sendMessageToGemini } from '../services/geminiService';
import { Theme } from '../types';

interface Message {
  role: 'user' | 'ai';
  text: string;
}

interface HomeChatWidgetProps {
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
  theme?: Theme;
}

export const HomeChatWidget: React.FC<HomeChatWidgetProps> = ({ isFullScreen, onToggleFullScreen, theme = 'light' }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', text: 'HELLO! I CAN ANALYZE THIS CHART DATA FOR YOU. WHAT WOULD YOU LIKE TO KNOW?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isDark = theme === 'dark';
  const bgPanel = isDark ? 'bg-[#111]' : 'bg-white';
  const borderMain = isDark ? 'border-[#333]' : 'border-black';
  const textPrimary = isDark ? 'text-white' : 'text-black';
  const textSecondary = isDark ? 'text-[#888]' : 'text-slate-600';
  const shadowStyle = isDark ? '' : 'shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]';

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
    setMessages(prev => [...prev, { role: 'ai', text: response.toUpperCase() }]);
  };

  const sampleQuestions = [
    "EXPLAIN TREND",
    "PREDICT NEXT MONTH",
    "WHY THE DIP?"
  ];

  return (
    <div className={`
        ${bgPanel} border-2 ${borderMain} flex flex-col overflow-hidden h-full transition-all duration-300 
        ${isFullScreen
        ? `border-l-0 shadow-none`
        : `${shadowStyle}`
      }`}>

      {/* Header */}
      <div className={`p-4 border-b-2 ${borderMain} flex justify-between items-center ${isDark ? 'bg-[#1a1a1a]' : 'bg-slate-50'}`}>
        <div className="flex items-center gap-3">
          <div className={`p-1.5 border-2 ${borderMain} ${isDark ? 'bg-[#ccff00] text-black' : 'bg-black text-[#ccff00]'}`}>
            <MessageSquare className="w-4 h-4" />
          </div>
          <h3 className="font-black uppercase tracking-wider text-sm">AI Assistant</h3>
        </div>
        <button
          onClick={onToggleFullScreen}
          className={`p-1.5 border-2 border-transparent hover:border-current transition-all ${textSecondary} hover:${textPrimary}`}
          title={isFullScreen ? "Exit Full Screen" : "Full Screen View"}
        >
          {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${bgPanel} scrollbar-thin scrollbar-thumb-current`}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`
                    max-w-[85%] p-3 text-xs font-bold font-mono uppercase border-2 ${borderMain}
                    ${msg.role === 'user'
                ? `bg-blue-600 text-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]`
                : `${isDark ? 'bg-[#222] text-[#ccc]' : 'bg-slate-100 text-slate-800'}`
              }
                `}>
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className={`px-3 py-2 border-2 ${borderMain} ${isDark ? 'bg-[#222]' : 'bg-slate-100'}`}>
              <div className="flex gap-1">
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${isDark ? 'bg-white' : 'bg-black'}`}></div>
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce delay-75 ${isDark ? 'bg-white' : 'bg-black'}`}></div>
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce delay-150 ${isDark ? 'bg-white' : 'bg-black'}`}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Sample Questions */}
      {messages.length < 3 && !isLoading && (
        <div className={`px-4 pb-2 ${bgPanel}`}>
          <p className={`text-[10px] font-black uppercase tracking-wider mb-2 ${textSecondary}`}>Quick Ask</p>
          <div className="flex flex-wrap gap-2">
            {sampleQuestions.map((q, i) => (
              <button
                key={i}
                onClick={() => handleSend(q)}
                className={`
                    text-[10px] font-bold uppercase px-2 py-1.5 border-2 ${borderMain}
                    hover:bg-blue-600 hover:text-white transition-colors
                    ${isDark ? 'bg-[#222] text-[#ccc]' : 'bg-slate-50 text-slate-600'}
                 `}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className={`p-3 border-t-2 ${borderMain} ${isDark ? 'bg-[#1a1a1a]' : 'bg-slate-50'}`}>
        <div className="relative">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend(input)}
            placeholder="ASK ABOUT DATA..."
            className={`
                    w-full pl-3 pr-10 py-3 border-2 ${borderMain} 
                    font-mono text-xs font-bold uppercase focus:outline-none 
                    focus:bg-[rgba(255,255,255,0.05)]
                    ${isDark ? 'bg-[#111] text-white placeholder:text-[#444]' : 'bg-white text-black placeholder:text-slate-400'}
               `}
          />
          <button
            onClick={() => handleSend(input)}
            disabled={!input.trim() || isLoading}
            className={`
                    absolute right-1.5 top-1.5 p-1.5 border-2 ${borderMain}
                    active:translate-y-0.5 active:shadow-none
                    disabled:opacity-50 disabled:cursor-not-allowed transition-all
                    ${isDark ? 'bg-[#ccff00] text-black hover:bg-white' : 'bg-black text-white hover:bg-[#ccff00] hover:text-black'}
               `}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
