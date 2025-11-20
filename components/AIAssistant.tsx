import React, { useState, useRef, useEffect } from 'react';
import { Message, Suggestion, FileAttachment } from '../types';
import { Spinner } from './ui/Spinner';
import { Send, Paperclip, Sparkles, MessageSquare, X } from 'lucide-react';
import { chatWithPartner, generateDraft } from '../services/geminiService';

interface AIAssistantProps {
  documentContent: string;
  onInsertText: (text: string) => void;
  suggestions: Suggestion[];
  onApplySuggestion: (suggestion: Suggestion) => void;
  onDiscardSuggestion: (id: string) => void;
}

export const AIAssistant: React.FC<AIAssistantProps> = ({
  documentContent,
  onInsertText,
  suggestions,
  onApplySuggestion,
  onDiscardSuggestion
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'suggestions'>('chat');
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'model', content: "Hi! I'm your writing partner. Need help drafting or refining ideas?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, activeTab]);

  // Switch to suggestions tab if new ones arrive
  useEffect(() => {
    if (suggestions.length > 0) {
      setActiveTab('suggestions');
    }
  }, [suggestions.length]);

  const handleSend = async () => {
    if (!input.trim() && attachments.length === 0) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Determine intent roughly: if attachments exist, it's likely a draft request
      if (attachments.length > 0 || input.toLowerCase().startsWith('write') || input.toLowerCase().startsWith('draft')) {
         const draft = await generateDraft(userMsg.content, attachments);
         setMessages(prev => [...prev, { 
           id: (Date.now() + 1).toString(), 
           role: 'model', 
           content: "I've drafted some content for you based on your request." 
         }]);
         onInsertText(draft);
         setAttachments([]);
      } else {
        // Chat conversation
        // Convert internal messages to Gemini format
        const history = messages.slice(1).map(m => ({
            role: m.role,
            parts: [{ text: m.content }]
        }));
        
        const response = await chatWithPartner(history, userMsg.content, documentContent);
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', content: response }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', content: "Sorry, I encountered an error processing that." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const base64String = (event.target.result as string).split(',')[1];
          setAttachments(prev => [...prev, {
            name: file.name,
            mimeType: file.type,
            data: base64String
          }]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-stone-200 shadow-xl w-96 max-w-full transition-all duration-300">
      {/* Header Tabs */}
      <div className="flex border-b border-stone-200">
        <button 
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-4 text-sm font-medium text-center transition-colors ${activeTab === 'chat' ? 'text-stone-900 border-b-2 border-stone-900' : 'text-stone-500 hover:text-stone-700'}`}
        >
          <div className="flex items-center justify-center gap-2">
            <MessageSquare size={16} />
            Chat
          </div>
        </button>
        <button 
          onClick={() => setActiveTab('suggestions')}
          className={`flex-1 py-4 text-sm font-medium text-center transition-colors relative ${activeTab === 'suggestions' ? 'text-stone-900 border-b-2 border-stone-900' : 'text-stone-500 hover:text-stone-700'}`}
        >
          <div className="flex items-center justify-center gap-2">
            <Sparkles size={16} />
            Suggestions
            {suggestions.length > 0 && (
              <span className="absolute top-3 right-8 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 bg-stone-50">
        {activeTab === 'chat' ? (
          <div className="flex flex-col gap-4">
            {messages.map(msg => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-3 rounded-lg text-sm leading-relaxed shadow-sm ${
                  msg.role === 'user' 
                    ? 'bg-stone-800 text-white rounded-br-none' 
                    : 'bg-white text-stone-800 border border-stone-200 rounded-bl-none'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
             {isLoading && (
               <div className="flex justify-start">
                 <div className="bg-white border border-stone-200 p-3 rounded-lg rounded-bl-none shadow-sm">
                   <Spinner className="w-4 h-4 text-stone-400" />
                 </div>
               </div>
             )}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {suggestions.length === 0 ? (
              <div className="text-center text-stone-400 mt-10 text-sm">
                <p className="mb-2">No suggestions yet.</p>
                <p>Keep writing! I'll let you know if I spot anything.</p>
              </div>
            ) : (
              suggestions.map(sugg => (
                <div key={sugg.id} className="bg-white p-4 rounded-lg border border-stone-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium uppercase tracking-wide ${
                      sugg.type === 'improvement' ? 'bg-blue-100 text-blue-700' :
                      sugg.type === 'grammar' ? 'bg-red-100 text-red-700' : 'bg-purple-100 text-purple-700'
                    }`}>
                      {sugg.type}
                    </span>
                    <button onClick={() => onDiscardSuggestion(sugg.id)} className="text-stone-400 hover:text-stone-600">
                      <X size={14} />
                    </button>
                  </div>
                  <div className="mb-3">
                    <p className="text-xs text-stone-500 mb-1">Original:</p>
                    <p className="text-sm line-through text-stone-400 bg-stone-50 p-1 rounded">{sugg.originalText}</p>
                  </div>
                  <div className="mb-3">
                    <p className="text-xs text-stone-500 mb-1">Better:</p>
                    <p className="text-sm font-medium text-stone-900 bg-stone-50 p-1 rounded">{sugg.suggestion}</p>
                  </div>
                  <p className="text-xs text-stone-500 italic mb-3">{sugg.reason}</p>
                  <button 
                    onClick={() => onApplySuggestion(sugg)}
                    className="w-full py-2 bg-stone-900 text-white text-xs font-medium rounded hover:bg-stone-700 transition-colors"
                  >
                    Apply Change
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Input Area (Only for Chat) */}
      {activeTab === 'chat' && (
        <div className="p-4 bg-white border-t border-stone-200">
           {attachments.length > 0 && (
            <div className="flex gap-2 mb-2 overflow-x-auto">
              {attachments.map((file, i) => (
                <div key={i} className="flex items-center gap-1 bg-stone-100 px-2 py-1 rounded text-xs text-stone-600 truncate max-w-[120px]">
                  <span className="truncate">{file.name}</span>
                  <button onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))}><X size={12}/></button>
                </div>
              ))}
            </div>
          )}
          <div className="relative flex items-center gap-2">
             <label className="p-2 text-stone-400 hover:text-stone-600 cursor-pointer transition-colors rounded-full hover:bg-stone-100">
              <input type="file" className="hidden" onChange={handleFileSelect} />
              <Paperclip size={20} />
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask to write or edit..."
              disabled={isLoading}
              className="flex-1 bg-stone-50 text-stone-900 text-sm rounded-full px-4 py-3 focus:outline-none focus:ring-1 focus:ring-stone-300 border-transparent"
            />
            <button 
              onClick={handleSend} 
              disabled={isLoading || (!input.trim() && attachments.length === 0)}
              className="p-2 bg-stone-900 text-white rounded-full hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};