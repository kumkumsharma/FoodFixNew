import React, { useState, useRef } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Image as ImageIcon, 
  RotateCcw, 
  AlertCircle, 
  CheckCircle, 
  User, 
  Sparkles,
  Shield,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ChatMessage {
  text: string;
  type: 'user' | 'bot' | 'system';
  image?: string;
  isImageReviewQuestion?: boolean;
  agentNote?: string;
  recommendedAction?: string;
  issueType?: string;
  severity?: string;
}

export const SupportChat = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: 'Hi! How can I help you today?', type: 'bot' }
  ]);
  const [chatHistory, setChatHistory] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [pendingImageQuery, setPendingImageQuery] = useState<string | null>(null);
  const [isChatEnded, setIsChatEnded] = useState(false);
  const [activeTab, setActiveTab] = useState<'customer' | 'agent'>('customer');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToEnd = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleRestart = () => {
    setMessages([{ text: 'Hi! How can I help you today?', type: 'bot' }]);
    setChatHistory([]);
    setInput('');
    setPendingImageQuery(null);
    setIsChatEnded(false);
    setActiveTab('customer');
  };

  const handleSend = async (text: string = input, image?: { base64: string, mimeType: string }) => {
    if (!text.trim() && !image) return;
    
    // Check for "exit", "quit", "stop" to end the conversation
    const trimmedInput = text.trim();
    if (!image && trimmedInput) {
      const lower = trimmedInput.toLowerCase();
      if (['exit', 'quit', 'stop'].includes(lower)) {
        setMessages(prev => [
          ...prev, 
          { text: trimmedInput, type: 'user' },
          { text: 'Chat ended. Thank you for utilizing FoodFix Support!', type: 'system' }
        ]);
        setInput('');
        setIsChatEnded(true);
        scrollToEnd();
        return;
      }
    }

    if (!image) {
      setMessages(prev => [...prev, { text: trimmedInput, type: 'user' }]);
      setInput('');
      scrollToEnd();
    }

    try {
      if (image) {
        const response = await fetch('/api/image-query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            customer_query: pendingImageQuery || 'Uploaded complaint image.', 
            chat_history: chatHistory, 
            image_base64: image.base64, 
            mime_type: image.mimeType 
          }),
        });
        const data = await response.json();
        
        setMessages(prev => [
          ...prev, 
          { 
            text: data.customer_reply, 
            type: 'bot',
            agentNote: data.agent_note,
            recommendedAction: data.recommended_action
          }
        ]);

        // Append user prompt and final assistant response to history
        setChatHistory(prev => [
          ...prev, 
          pendingImageQuery || 'Food quality complaint with image.', 
          `Customer Reply: ${data.customer_reply}\nAgent Note: ${data.agent_note}\nRecommended Action: ${data.recommended_action}`
        ]);

        setPendingImageQuery(null);
        scrollToEnd();
      } else {
        const response = await fetch('/api/text-query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            customer_query: trimmedInput, 
            chat_history: chatHistory 
          }),
        });
        const data = await response.json();
        
        setMessages(prev => [
          ...prev, 
          { 
            text: data.customer_reply, 
            type: 'bot',
            issueType: data.issue_type,
            severity: data.severity
          }
        ]);

        // Append user input and reply to chat_history
        setChatHistory(prev => [
          ...prev, 
          trimmedInput, 
          data.customer_reply
        ]);
        
        if (data.image_needed) {
          setPendingImageQuery(trimmedInput);
          setMessages(prev => [
            ...prev, 
            { 
              text: 'Image review can help here to verify the issue. Do you want to upload an image of the food?', 
              type: 'bot', 
              isImageReviewQuestion: true 
            }
          ]);
        }
        scrollToEnd();
      }
    } catch (e) {
      setMessages(prev => [...prev, { text: 'Sorry, I encountered an issue connecting to our support service.', type: 'bot' }]);
      scrollToEnd();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const imageBase64 = (event.target?.result as string).split(',')[1];
        const mimeType = e.target.files![0].type;
        setMessages(prev => [...prev, { text: 'Uploaded food quality image for review', type: 'user', image: event.target?.result as string }]);
        handleSend('', { base64: imageBase64, mimeType });
      }
      reader.readAsDataURL(e.target.files[0]);
    }
  }

  // Get current active support recommendations
  const lastBotMessage = [...messages].reverse().find(m => m.type === 'bot' && (m.agentNote || m.recommendedAction || m.issueType));

  return (
    <>
      {!isOpen && (
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => { setIsOpen(true); scrollToEnd(); }}
          className="fixed bottom-6 right-6 bg-orange-500 text-white px-6 py-4 rounded-full shadow-2xl flex items-center gap-3 hover:bg-orange-600 transition font-bold z-40 cursor-pointer"
        >
          <MessageSquare size={22} />
          <span className="text-sm">Support chat</span>
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
          </span>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            className="fixed bottom-6 right-6 w-[450px] h-[650px] bg-white rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-slate-100 flex flex-col z-50 overflow-hidden font-sans"
          >
            {/* Header */}
            <div className="p-4 bg-slate-900 flex justify-between items-center text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center font-bold text-white text-lg">
                  FF
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">FoodFix Assistant</h3>
                  <p className="text-[10px] text-slate-400">Powered by Gemini 3.5-Flash</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleRestart}
                  title="Reset conversation"
                  className="p-1.5 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition"
                >
                  <RotateCcw size={16} />
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Sim Mode Tabs (To preview user chat OR agent telemetry) */}
            <div className="flex border-b border-rose-100 bg-orange-50/40 text-[11px] font-bold">
              <button 
                onClick={() => setActiveTab('customer')}
                className={`flex-1 py-2 text-center transition border-b-2 items-center justify-center flex gap-1.5 ${activeTab === 'customer' ? 'border-orange-500 text-orange-600 bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
              >
                <User size={13} />
                CUSTOMER CHAT
              </button>
              <button 
                onClick={() => setActiveTab('agent')}
                className={`flex-1 py-2 text-center transition border-b-2 items-center justify-center flex gap-1.5 ${activeTab === 'agent' ? 'border-orange-500 text-orange-600 bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
              >
                <Shield size={13} />
                AGENT NOTEPAD
                {lastBotMessage?.recommendedAction && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>
            </div>

            {activeTab === 'customer' ? (
              <>
                {/* Chat Message Box */}
                <div className="flex-grow p-4 overflow-y-auto space-y-4 bg-slate-50 flex flex-col">
                  {messages.map((m, i) => (
                    <div key={i} className="flex flex-col">
                      {m.type === 'system' ? (
                        <div className="self-center bg-red-50 text-red-600 border border-red-100 px-4 py-2.5 rounded-2xl text-[11px] text-center my-2 max-w-[90%] font-semibold shadow-sm flex items-center gap-2">
                          <AlertCircle size={14} />
                          {m.text}
                        </div>
                      ) : (
                        <div className={`p-3.5 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                          m.type === 'user' 
                            ? 'bg-orange-500 text-white self-end ml-auto rounded-tr-none shadow-md font-medium' 
                            : 'bg-white text-slate-800 self-start shadow-sm border border-slate-100 rounded-tl-none font-normal'
                        }`}>
                          <div>{m.text}</div>
                          {m.image && (
                            <div className="mt-3 overflow-hidden rounded-xl border border-slate-100 shadow-sm max-w-[170px]">
                              <img src={m.image} alt="upload" className="w-full h-auto object-cover max-h-40" />
                            </div>
                          )}
                          
                          {/* Rich analysis inside customer view for demonstration */}
                          {(m.issueType || m.severity) && (
                            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-medium">
                              <span>Issue: <strong>{m.issueType}</strong></span>
                              <span>Severity: <strong className={m.severity === 'High' ? 'text-rose-500' : 'text-orange-500'}>{m.severity}</strong></span>
                            </div>
                          )}

                          {m.isImageReviewQuestion && (
                            <div className="mt-3.5 flex gap-2">
                              <button 
                                onClick={() => { 
                                  setMessages(prev => [...prev, {text: 'Yes', type: 'user'}]); 
                                  fileInputRef.current?.click(); 
                                }} 
                                className="bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-1.5 rounded-xl font-bold transition shadow-sm cursor-pointer"
                              >
                                Yes, upload
                              </button>
                              <button 
                                onClick={() => { 
                                  setMessages(prev => [...prev, {text: 'No', type: 'user'}]); 
                                  handleSend('No'); 
                                }} 
                                className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-3.5 py-1.5 rounded-xl font-semibold transition cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-slate-100 flex items-center gap-2 bg-white">
                  <input 
                    type="file" 
                    accept="image/*"
                    className="hidden" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    disabled={isChatEnded}
                  />
                  <button 
                    disabled={isChatEnded}
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-2.5 rounded-xl transition ${isChatEnded ? 'text-slate-300' : 'text-slate-400 hover:text-orange-500 hover:bg-orange-50'}`}
                    title="Upload image"
                  >
                    <ImageIcon size={20} />
                  </button>
                  <input 
                    value={input} 
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSend(input)}
                    placeholder={isChatEnded ? "Chat ended (click reset to restart)..." : "Type a message... (type 'exit' to end)"} 
                    className="flex-grow text-xs border border-slate-200 bg-slate-50 p-3 rounded-xl focus:outline-none focus:border-orange-400 focus:bg-white transition"
                    disabled={isChatEnded}
                  />
                  <button 
                    disabled={isChatEnded || !input.trim()}
                    onClick={() => handleSend(input)} 
                    className={`p-3 text-white rounded-xl transition shadow-md ${isChatEnded || !input.trim() ? 'bg-slate-300 cursor-not-allowed shadow-none' : 'bg-orange-500 hover:bg-orange-600 cursor-pointer'}`}
                  >
                    <Send size={16} />
                  </button>
                </div>
              </>
            ) : (
              /* Agent Notepad tab showing recommendations and ticket parameters */
              <div className="flex-grow p-5 bg-slate-900 text-slate-300 overflow-y-auto space-y-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                  <Shield className="text-orange-500" size={20} />
                  <div>
                    <h4 className="font-bold text-xs text-slate-100">Live Support Agent Cockpit</h4>
                    <p className="text-[10px] text-slate-500">Continuous policy assessment & visual verification logs</p>
                  </div>
                </div>

                {lastBotMessage?.recommendedAction || lastBotMessage?.agentNote ? (
                  <div className="space-y-4 animate-fadeIn">
                    <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-800 text-xs">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Recommended Action</div>
                      <div className="flex items-center gap-2 text-slate-100 font-bold mb-2">
                        <CheckCircle size={16} className="text-emerald-400" />
                        {lastBotMessage.recommendedAction}
                      </div>
                      <div className="text-slate-400 text-[11px] leading-relaxed">
                        The AI suggests this action based strictly on the photographic analysis of the customer's complaint.
                      </div>
                    </div>

                    <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-800 text-xs">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Internal Agent summary note</div>
                      <div className="text-slate-200 leading-relaxed font-mono text-[11px] whitespace-pre-line bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                        {lastBotMessage.agentNote}
                      </div>
                    </div>

                    {lastBotMessage?.issueType && (
                      <div className="grid grid-cols-2 gap-3.5">
                        <div className="bg-slate-800/50 p-3 rounded-lg text-center border border-slate-800">
                          <div className="text-[9px] text-slate-400 font-bold uppercase mb-0.5">Issue category</div>
                          <div className="text-xs font-bold text-slate-200">{lastBotMessage.issueType}</div>
                        </div>
                        <div className="bg-slate-800/50 p-3 rounded-lg text-center border border-slate-800">
                          <div className="text-[9px] text-slate-400 font-bold uppercase mb-0.5">Priority / severity</div>
                          <div className={`text-xs font-bold ${lastBotMessage.severity === 'High' ? 'text-red-400' : 'text-orange-400'}`}>
                            {lastBotMessage.severity || 'Medium'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-500">
                      <HelpCircle size={22} />
                    </div>
                    <div>
                      <h5 className="font-bold text-xs text-slate-400">No active triage event</h5>
                      <p className="text-[10px] text-slate-600 mt-1 max-w-[240px] mx-auto">
                        Once the customer submits a query or visual image complaint, the AI will build live telemetry notes here.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
