import React, { useState, useCallback } from 'react';
import { Loader2, ArrowLeft, LayoutDashboard, Sparkles, Anvil } from 'lucide-react';
import UploadZone from './components/UploadZone';
import ChatInterface from './components/ChatInterface';
import { geminiService } from './services/geminiService';
import { Message } from './types';

const App: React.FC = () => {
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const handleImageSelected = useCallback(async (base64: string, mimeType: string) => {
    // 1. Set Image to view
    setCurrentImage(`data:${mimeType};base64,${base64}`);
    setIsAnalyzing(true);
    setMessages([]); // Clear previous chat

    // 2. Add initial placeholder message for the analysis
    const initialMsgId = Date.now().toString();
    const initialMessage: Message = {
      id: initialMsgId,
      role: 'model',
      text: '', // Will be filled by stream
      timestamp: Date.now(),
      isStreaming: true
    };
    setMessages([initialMessage]);

    try {
      // 3. Start Gemini Analysis
      await geminiService.startChatWithImage(base64, mimeType, (chunk) => {
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMsg = newMessages.find(m => m.id === initialMsgId);
          if (lastMsg) {
            lastMsg.text += chunk;
          }
          return newMessages;
        });
      });
    } catch (error) {
      console.error("Analysis failed", error);
      setMessages(prev => [
        ...prev.filter(m => m.id !== initialMsgId),
        {
          id: Date.now().toString(),
          role: 'model',
          text: "I'm sorry, I encountered an error analyzing your image. Please try again.",
          timestamp: Date.now()
        }
      ]);
    } finally {
      setIsAnalyzing(false);
      setMessages(prev => {
         const newMessages = [...prev];
         const lastMsg = newMessages.find(m => m.id === initialMsgId);
         if (lastMsg) lastMsg.isStreaming = false;
         return newMessages;
      });
    }
  }, []);

  const handleSendMessage = useCallback(async (text: string, image?: { base64: string, mimeType: string }) => {
    setIsSending(true);
    const userMsgId = Date.now().toString();
    const userMsg: Message = {
      id: userMsgId,
      role: 'user',
      text: text,
      timestamp: Date.now(),
      image: image ? `data:${image.mimeType};base64,${image.base64}` : undefined
    };

    const modelMsgId = (Date.now() + 1).toString();
    const modelMsg: Message = {
      id: modelMsgId,
      role: 'model',
      text: '',
      timestamp: Date.now() + 1,
      isStreaming: true
    };

    setMessages(prev => [...prev, userMsg, modelMsg]);

    try {
      await geminiService.sendMessage(text, image, (chunk) => {
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMsg = newMessages.find(m => m.id === modelMsgId);
          if (lastMsg) {
            lastMsg.text += chunk;
          }
          return newMessages;
        });
      });
    } catch (error) {
      console.error("Message sending failed", error);
       setMessages(prev => {
          const newMessages = [...prev];
          const lastMsg = newMessages.find(m => m.id === modelMsgId);
          if(lastMsg) lastMsg.text = "I'm sorry, I couldn't process your request. Please try again.";
          return newMessages;
       });
    } finally {
      setIsSending(false);
      setMessages(prev => {
         const newMessages = [...prev];
         const lastMsg = newMessages.find(m => m.id === modelMsgId);
         if (lastMsg) lastMsg.isStreaming = false;
         return newMessages;
      });
    }
  }, []);

  const handleGenerateImage = useCallback(async (prompt: string, style: string) => {
    setIsSending(true);
    // Add user message
    const userMsgId = Date.now().toString();
    setMessages(prev => [...prev, {
      id: userMsgId,
      role: 'user',
      text: `Generate ${style} inspiration: ${prompt}`,
      timestamp: Date.now()
    }]);

    // Add loading placeholder
    const modelMsgId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: modelMsgId,
      role: 'model',
      text: 'Dreaming up a new space...',
      timestamp: Date.now() + 1,
      isStreaming: true
    }]);

    try {
      const base64Image = await geminiService.generateInspirationalImage(prompt, style);
      setMessages(prev => {
        const newMessages = [...prev];
        const msg = newMessages.find(m => m.id === modelMsgId);
        if (msg) {
          msg.text = `Here is a ${style} concept based on "${prompt}":`;
          msg.image = base64Image;
          msg.isStreaming = false;
        }
        return newMessages;
      });
    } catch (err) {
      setMessages(prev => {
        const newMessages = [...prev];
        const msg = newMessages.find(m => m.id === modelMsgId);
        if (msg) {
          msg.text = "Sorry, I couldn't generate an image at this time. Please try a different prompt.";
          msg.isStreaming = false;
        }
        return newMessages;
      });
    } finally {
      setIsSending(false);
    }
  }, []);

  const resetApp = () => {
    setCurrentImage(null);
    setMessages([]);
    setIsAnalyzing(false);
  };

  const isLanding = !currentImage;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans h-screen">
      {/* Header */}
      <header className="bg-slate-950 border-b border-slate-800 sticky top-0 z-50 flex-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer group" onClick={resetApp}>
            <div className="bg-blue-500 p-2 text-white transition-transform group-hover:scale-110">
               <Anvil size={20} strokeWidth={2.5} />
            </div>
            <h1 className="text-xl font-bold text-white tracking-widest uppercase group-hover:text-blue-400 transition-colors">
              Order Forge
            </h1>
          </div>
          {currentImage && (
            <button 
              onClick={resetApp}
              className="flex items-center gap-2 text-sm font-bold text-slate-300 hover:text-blue-400 transition-colors uppercase tracking-wide border border-slate-700 hover:border-blue-400 px-3 py-1 bg-slate-900/50 hover:bg-slate-900"
            >
              <ArrowLeft size={16} />
              Forge New Room
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 w-full mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 h-[calc(100vh-64px)] ${isLanding ? 'overflow-y-auto' : 'overflow-hidden'}`}>
        {isLanding ? (
          // Landing / Upload View
          <div className="min-h-full flex flex-col items-center justify-center animate-fade-in py-8">
            <div className="text-center max-w-2xl mb-12">
              <h2 className="text-5xl font-black text-white mb-6 tracking-tighter uppercase leading-none">
                Forge <span className="text-blue-400">Order</span><br/>From Chaos
              </h2>
              <p className="text-lg text-slate-400 font-light max-w-md mx-auto">
                Upload your cluttered space. Our AI will analyze, deconstruct, and help you rebuild your environment.
              </p>
            </div>
            
            <div className="w-full max-w-xl">
              <UploadZone onImageSelected={handleImageSelected} />
            </div>

            {/* Features Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 text-center w-full max-w-4xl">
              <div className="p-6 border border-slate-800 hover:border-blue-400/50 transition-colors bg-slate-900/40 group">
                <div className="w-12 h-12 bg-slate-950 border border-slate-700 group-hover:border-blue-400 text-blue-400 flex items-center justify-center mx-auto mb-4 rounded-none transition-colors">
                  <Sparkles size={24} />
                </div>
                <h3 className="font-bold text-white mb-2 uppercase tracking-wide">Analysis</h3>
                <p className="text-sm text-slate-500 group-hover:text-slate-300">Instant clutter identification.</p>
              </div>
              <div className="p-6 border border-slate-800 hover:border-blue-400/50 transition-colors bg-slate-900/40 group">
                <div className="w-12 h-12 bg-slate-950 border border-slate-700 group-hover:border-blue-400 text-blue-400 flex items-center justify-center mx-auto mb-4 rounded-none transition-colors">
                  <LayoutDashboard size={24} />
                </div>
                <h3 className="font-bold text-white mb-2 uppercase tracking-wide">Blueprint</h3>
                <p className="text-sm text-slate-500 group-hover:text-slate-300">Step-by-step reconstruction plan.</p>
              </div>
              <div className="p-6 border border-slate-800 hover:border-blue-400/50 transition-colors bg-slate-900/40 group">
                 <div className="w-12 h-12 bg-slate-950 border border-slate-700 group-hover:border-blue-400 text-blue-400 flex items-center justify-center mx-auto mb-4 rounded-none transition-colors">
                  <Loader2 size={24} />
                </div>
                <h3 className="font-bold text-white mb-2 uppercase tracking-wide">Intelligence</h3>
                <p className="text-sm text-slate-500 group-hover:text-slate-300">Real-time guidance system.</p>
              </div>
            </div>
          </div>
        ) : (
          // Analysis Dashboard
          <div className="h-full flex flex-col lg:grid lg:grid-cols-2 gap-6">
            
            {/* Left Column: Image Preview */}
            <div className="flex-none h-[35vh] lg:h-full lg:flex flex-col gap-4 overflow-hidden min-h-[250px]">
              <div className="bg-slate-950 border border-slate-800 p-2 h-full flex flex-col relative group">
                <div className="absolute top-0 left-0 w-2 h-2 border-l-2 border-t-2 border-blue-400"></div>
                <div className="absolute top-0 right-0 w-2 h-2 border-r-2 border-t-2 border-blue-400"></div>
                <div className="absolute bottom-0 left-0 w-2 h-2 border-l-2 border-b-2 border-blue-400"></div>
                <div className="absolute bottom-0 right-0 w-2 h-2 border-r-2 border-b-2 border-blue-400"></div>

                 <div className="flex-1 relative overflow-hidden bg-slate-900/30 flex items-center justify-center">
                    <img 
                      src={currentImage} 
                      alt="Room analysis" 
                      className="max-h-full max-w-full object-contain"
                    />
                 </div>
                 <div className="p-3 text-center border-t border-slate-800">
                    <p className="text-xs text-blue-400 font-bold uppercase tracking-[0.2em]">Source Input</p>
                 </div>
              </div>
            </div>

            {/* Right Column: Chat Interface */}
            <div className="flex-1 h-full overflow-hidden min-h-0">
              <ChatInterface 
                messages={messages} 
                isLoading={isAnalyzing || isSending} 
                onSendMessage={handleSendMessage}
                onGenerateImage={handleGenerateImage}
              />
            </div>

          </div>
        )}
      </main>
    </div>
  );
};

export default App;