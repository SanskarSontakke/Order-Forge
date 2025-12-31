import React, { useRef, useEffect, useState } from 'react';
import { Send, User, Sparkles, Paperclip, X, Scan, AlertCircle, CheckCircle2, SlidersHorizontal, Mic, MicOff, Upload, Palette, MousePointer2, Captions, Camera, PenTool, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Message } from '../types';
import MarkdownRenderer from './MarkdownRenderer';
import { objectDetectionService, DetectedObject } from '../services/objectDetectionService';
import { geminiService } from '../services/geminiService';

interface ChatInterfaceProps {
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (text: string, image?: { base64: string, mimeType: string }) => void;
  onGenerateImage: (prompt: string, style: string) => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, isLoading, onSendMessage, onGenerateImage }) => {
  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<{ base64: string, mimeType: string, url: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStyle, setGenerationStyle] = useState<'photorealistic' | 'cartoonish' | 'blueprint'>('photorealistic');
  
  // Object Detection State
  const [isScanning, setIsScanning] = useState(false);
  const [detections, setDetections] = useState<DetectedObject[]>([]);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.60);
  const [scanError, setScanError] = useState<string | null>(null);
  // Track indices of detections manually removed by the user
  const [removedIndices, setRemovedIndices] = useState<Set<number>>(new Set());
  
  // Caption State
  const [caption, setCaption] = useState<string | null>(null);
  const [isCaptioning, setIsCaptioning] = useState(false);

  // Voice Input State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imagePreviewRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, selectedImage, isScanning]);

  // Redraw detections whenever relevant state changes
  useEffect(() => {
    if (!isScanning) {
      drawDetections();
    }
  }, [detections, confidenceThreshold, isScanning, removedIndices]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !selectedImage) || isLoading || isScanning) return;
    
    if (isGenerating && input.trim()) {
      onGenerateImage(input, generationStyle);
      setInput('');
      setIsGenerating(false);
      return;
    }

    onSendMessage(
      input, 
      selectedImage ? { base64: selectedImage.base64, mimeType: selectedImage.mimeType } : undefined
    );
    
    // Reset state
    setInput('');
    resetImageState();
  };

  const resetImageState = () => {
    setSelectedImage(null);
    setDetections([]);
    setRemovedIndices(new Set());
    setScanError(null);
    setIsScanning(false);
    setConfidenceThreshold(0.60);
    setCaption(null);
    setIsCaptioning(false);
  };

  const processFile = (file: File) => {
    if (isGenerating) return; // Disable upload in generation mode

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      const base64 = result.split(',')[1];
      setSelectedImage({
        base64,
        mimeType: file.type,
        url: result
      });
      // Trigger scan
      setIsScanning(true);
      setScanError(null);
      setDetections([]);
      setRemovedIndices(new Set());
      setCaption(null);
    };
    reader.readAsDataURL(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (isGenerating) return;

    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        if (file) processFile(file);
        e.preventDefault();
        break; 
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (isGenerating) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.continuous = true; 

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let newTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            newTranscript += event.results[i][0].transcript + ' ';
          }
        }
        
        if (newTranscript) {
          setInput(prev => {
              const trimmed = prev.trim();
              return trimmed + (trimmed ? ' ' : '') + newTranscript;
          });
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (err) {
      console.error("Failed to start speech recognition", err);
      setIsListening(false);
    }
  };

  const onImageLoad = async () => {
    if (!imagePreviewRef.current || !selectedImage) return;

    try {
      const results = await objectDetectionService.detect(imagePreviewRef.current);
      setDetections(results);
      // drawDetections is handled by useEffect
    } catch (err) {
      console.error(err);
      setScanError("Scanner offline. Visual processing unavailable.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleGenerateCaption = async () => {
    if (!selectedImage) return;
    setIsCaptioning(true);
    try {
        const result = await geminiService.generateImageCaption(selectedImage.base64, selectedImage.mimeType);
        setCaption(result);
    } catch (e) {
        console.error(e);
    } finally {
        setIsCaptioning(false);
    }
  };

  const drawDetections = () => {
    const img = imagePreviewRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Match canvas size to image display size
    canvas.width = img.width;
    canvas.height = img.height;
    
    // Calculate scale factor if image is natural size vs displayed size
    const scaleX = canvas.width / img.naturalWidth;
    const scaleY = canvas.height / img.naturalHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Iterate through all detections to draw them if valid
    detections.forEach((prediction, index) => {
      // Skip if score too low OR if manually removed
      if (prediction.score < confidenceThreshold || removedIndices.has(index)) return;

      const [x, y, width, height] = prediction.bbox;
      
      const scaledX = x * scaleX;
      const scaledY = y * scaleY;
      const scaledWidth = width * scaleX;
      const scaledHeight = height * scaleY;

      // Draw Box with Glow
      ctx.strokeStyle = '#60a5fa'; // blue-400
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(96, 165, 250, 0.5)'; // blue-400 with opacity
      ctx.shadowBlur = 4;
      ctx.strokeRect(scaledX, scaledY, scaledWidth, scaledHeight);
      ctx.shadowBlur = 0; // Reset shadow for text

      // Prepare Text
      const text = `${prediction.class.toUpperCase()} ${Math.round(prediction.score * 100)}%`;
      ctx.font = 'bold 11px Inter, sans-serif';
      const textPadding = 6;
      const textMetrics = ctx.measureText(text);
      const bgWidth = textMetrics.width + (textPadding * 2);
      const bgHeight = 20;

      // Calculate Label Position (Smart positioning)
      let labelX = scaledX;
      let labelY = scaledY - bgHeight;

      // Prevent top clipping: draw inside/below top edge if needed
      if (labelY < 0) {
        labelY = scaledY;
      }
      
      // Prevent right clipping
      if (labelX + bgWidth > canvas.width) {
        labelX = canvas.width - bgWidth;
      }
      
      // Prevent left clipping
      if (labelX < 0) labelX = 0;

      // Draw Label Background
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.fillRect(labelX, labelY, bgWidth, bgHeight);
      
      // Draw Label Border (optional tech accent)
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX, labelY, bgWidth, bgHeight);

      // Draw Text
      ctx.fillStyle = '#60a5fa';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, labelX + textPadding, labelY + (bgHeight / 2));
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const img = imagePreviewRef.current;
    if (!canvas || !img || isScanning) return;

    // 1. Get click coordinates relative to the canvas/displayed image
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // 2. Calculate scale factors (Same as in drawDetections)
    const scaleX = canvas.width / img.naturalWidth;
    const scaleY = canvas.height / img.naturalHeight;

    // 3. Find if click intersects with any visible box
    // Iterate backwards to hit top-most items first (z-index logic)
    for (let i = detections.length - 1; i >= 0; i--) {
      // Skip invalid items
      if (detections[i].score < confidenceThreshold || removedIndices.has(i)) continue;

      const [rawX, rawY, rawW, rawH] = detections[i].bbox;
      
      const boxX = rawX * scaleX;
      const boxY = rawY * scaleY;
      const boxW = rawW * scaleX;
      const boxH = rawH * scaleY;

      // Check collision
      if (clickX >= boxX && clickX <= boxX + boxW && clickY >= boxY && clickY <= boxY + boxH) {
        // Remove this item
        setRemovedIndices(prev => {
          const next = new Set(prev);
          next.add(i);
          return next;
        });
        return; // Only remove one at a time
      }
    }
  };

  const removeDetection = (index: number) => {
    setRemovedIndices(prev => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
  };

  // Filter visible detections for the UI list
  const visibleDetections = detections.map((d, i) => ({ ...d, originalIndex: i }))
    .filter(d => d.score >= confidenceThreshold && !removedIndices.has(d.originalIndex));

  return (
    <div 
      className="flex flex-col h-full bg-slate-950 border border-slate-800 overflow-hidden relative"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r opacity-20 ${isGenerating ? 'from-purple-900 to-purple-400' : 'from-blue-900 to-blue-400'}`}></div>

      {/* Drag Overlay */}
      {isDragging && !isLoading && !isGenerating && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center border-2 border-dashed border-blue-400 m-4 rounded-lg">
          <div className="flex flex-col items-center gap-4 animate-pulse">
            <div className="p-4 rounded-full bg-blue-900/50 text-blue-400">
              <Upload size={48} />
            </div>
            <h3 className="text-2xl font-bold text-blue-400 tracking-widest uppercase">
              Drop Image to Analyze
            </h3>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center gap-3">
        {isGenerating ? <Palette className="w-5 h-5 text-purple-400" /> : <Sparkles className="w-5 h-5 text-blue-400" />}
        <h2 className={`font-bold uppercase tracking-wider text-sm ${isGenerating ? 'text-purple-400' : 'text-white'}`}>
          {isGenerating ? 'Inspiration Generator' : 'System Output'}
        </h2>
        {isLoading && <span className={`text-xs animate-pulse ml-auto ${isGenerating ? 'text-purple-400' : 'text-blue-400'}`}>PROCESSING...</span>}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-hide">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div className={`
              w-8 h-8 flex items-center justify-center flex-shrink-0 border 
              ${msg.role === 'user' 
                ? 'bg-white text-black border-white' 
                : isGenerating 
                  ? 'bg-slate-950 text-purple-400 border-purple-400 shadow-[0_0_10px_rgba(192,132,252,0.2)]'
                  : 'bg-slate-950 text-blue-400 border-blue-400 shadow-[0_0_10px_rgba(56,189,248,0.2)]'}
            `}>
              {msg.role === 'user' ? <User size={16} /> : (isGenerating ? <Palette size={16} /> : <Sparkles size={16} />)}
            </div>
            
            <div className={`
              max-w-[85%] relative group flex flex-col gap-2
              ${msg.role === 'user' 
                ? 'items-end' 
                : 'items-start'
              }
            `}>
              {/* Image attachment in message */}
              {msg.image && (
                <div className={`
                   relative overflow-hidden border p-1 bg-slate-950
                   ${msg.role === 'user' ? 'border-slate-700' : (isGenerating ? 'border-purple-400' : 'border-blue-400')}
                `}>
                  <img 
                    src={msg.image} 
                    alt="Content" 
                    className="max-w-full sm:max-w-md max-h-80 object-contain" 
                  />
                </div>
              )}

              {/* Text content */}
              {msg.text && (
                <div className={`
                  p-4 w-full
                  ${msg.role === 'user' 
                    ? 'bg-slate-900 text-white border border-slate-700' 
                    : `bg-slate-950 text-white border-l-2 pl-4 ${isGenerating ? 'border-purple-400' : 'border-blue-400'}`
                  }
                `}>
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap font-medium">{msg.text}</p>
                  ) : (
                    <MarkdownRenderer content={msg.text} />
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
            <div className="flex gap-4">
                 <div className={`w-8 h-8 bg-slate-950 border flex items-center justify-center flex-shrink-0 ${isGenerating ? 'border-purple-400 text-purple-400 shadow-[0_0_10px_rgba(192,132,252,0.2)]' : 'border-blue-400 text-blue-400 shadow-[0_0_10px_rgba(56,189,248,0.2)]'}`}>
                    {isGenerating ? <Palette size={16} /> : <Sparkles size={16} />}
                 </div>
                 <div className={`bg-slate-950 border-l-2 p-4 flex items-center gap-1 ${isGenerating ? 'border-purple-400' : 'border-blue-400'}`}>
                    <div className={`w-1.5 h-1.5 animate-pulse ${isGenerating ? 'bg-purple-400' : 'bg-blue-400'}`} style={{ animationDelay: '0ms' }}></div>
                    <div className={`w-1.5 h-1.5 animate-pulse ${isGenerating ? 'bg-purple-400' : 'bg-blue-400'}`} style={{ animationDelay: '150ms' }}></div>
                    <div className={`w-1.5 h-1.5 animate-pulse ${isGenerating ? 'bg-purple-400' : 'bg-blue-400'}`} style={{ animationDelay: '300ms' }}></div>
                 </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className={`p-4 bg-slate-950 border-t transition-colors ${isGenerating ? 'border-purple-900/50' : 'border-slate-800'} relative`}>
        
        {/* Style Selector for Generation Mode */}
        {isGenerating && (
            <div className="flex gap-2 mb-3 animate-in fade-in slide-in-from-bottom-1">
              {(['photorealistic', 'cartoonish', 'blueprint'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setGenerationStyle(style)}
                  className={`
                    px-3 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-widest border transition-all flex items-center gap-2
                    ${generationStyle === style
                      ? 'bg-purple-500/20 text-purple-200 border-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                      : 'bg-slate-900 text-slate-500 border-slate-800 hover:border-purple-400 hover:text-purple-400'
                    }
                  `}
                >
                  {style === 'photorealistic' && <Camera size={12} />}
                  {style === 'cartoonish' && <ImageIcon size={12} />}
                  {style === 'blueprint' && <PenTool size={12} />}
                  {style}
                </button>
              ))}
            </div>
        )}
        
        {/* Image Scanning & Preview Area */}
        {selectedImage && !isGenerating && (
          <div className="mb-4 bg-slate-900/50 border border-slate-800 p-3 rounded-sm animate-in fade-in slide-in-from-bottom-2">
             <div className="flex gap-4">
                {/* Image Container */}
                <div className="relative border border-blue-900/50 group shrink-0">
                  <img 
                    ref={imagePreviewRef}
                    src={selectedImage.url} 
                    alt="Analysis Target" 
                    onLoad={onImageLoad}
                    className={`h-32 w-auto object-contain transition-opacity duration-500 ${isScanning ? 'opacity-50' : 'opacity-100'}`}
                  />
                  {/* Canvas Overlay for Bounding Boxes */}
                  <canvas 
                    ref={canvasRef}
                    onClick={handleCanvasClick}
                    className={`absolute top-0 left-0 w-full h-full ${visibleDetections.length > 0 ? 'cursor-pointer' : 'cursor-default'}`}
                    title={visibleDetections.length > 0 ? "Click boxes to remove" : ""}
                  />
                  
                  {/* Scanning Overlay Effect */}
                  {isScanning && (
                    <div className="absolute inset-0 overflow-hidden pointer-events-none">
                      <div className="absolute top-0 left-0 w-full h-0.5 bg-blue-400 shadow-[0_0_15px_rgba(56,189,248,1)] animate-[scan_2s_ease-in-out_infinite]"></div>
                      <div className="absolute inset-0 bg-blue-400/10 animate-pulse"></div>
                    </div>
                  )}

                  <button 
                    onClick={resetImageState}
                    className="absolute -top-2 -right-2 bg-slate-950 border border-blue-400 text-blue-400 rounded-full p-0.5 hover:bg-blue-400 hover:text-white transition-colors z-10"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Analysis Info Panel */}
                <div className="flex-1 flex flex-col gap-2 min-w-0">
                   <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-xs font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                        {isScanning ? (
                          <>
                             <Scan size={14} className="animate-spin-slow" />
                             Scanning Target...
                          </>
                        ) : (
                          <>
                             <CheckCircle2 size={14} />
                             Analysis Complete
                          </>
                        )}
                      </h4>
                      {!isScanning && !scanError && (
                        <button 
                          onClick={handleGenerateCaption}
                          disabled={isCaptioning || !!caption}
                          className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-900 border border-slate-800 rounded-sm text-[10px] font-bold text-slate-400 hover:text-blue-400 hover:border-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Generate Visual Description"
                        >
                          {isCaptioning ? (
                            <Loader2 size={12} className="animate-spin text-blue-400" />
                          ) : (
                            <Captions size={12} className={caption ? "text-blue-400" : ""} />
                          )}
                          {isCaptioning ? "GENERATING..." : "CAPTION"}
                        </button>
                      )}
                   </div>

                   <div className="flex-1 overflow-y-auto max-h-24 scrollbar-hide">
                      {caption && (
                        <div className="mb-3 animate-in fade-in slide-in-from-top-2">
                          <div className="p-2 bg-slate-900/80 border-l-2 border-blue-400 text-[10px] text-slate-300 italic leading-relaxed">
                            <span className="text-blue-400 font-bold not-italic mr-1">ANALYSIS:</span>
                            {caption}
                          </div>
                        </div>
                      )}

                      {isScanning ? (
                        <div className="space-y-1">
                          <div className="h-2 w-3/4 bg-slate-800 animate-pulse rounded"></div>
                          <div className="h-2 w-1/2 bg-slate-800 animate-pulse rounded"></div>
                        </div>
                      ) : scanError ? (
                        <p className="text-xs text-red-400 flex items-center gap-1">
                          <AlertCircle size={12} /> {scanError}
                        </p>
                      ) : visibleDetections.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {visibleDetections.map((d, i) => (
                            <button 
                              key={i} 
                              onClick={() => removeDetection(d.originalIndex)}
                              className="group text-[10px] uppercase font-mono bg-blue-950 text-blue-300 border border-blue-900 px-1.5 py-0.5 rounded-sm hover:bg-red-950 hover:border-red-900 hover:text-red-300 transition-colors flex items-center gap-1"
                              title="Click to remove"
                            >
                              {d.class}
                              <X size={8} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          {removedIndices.size > 0 ? "All detections filtered." : "No specific objects identified at this threshold."}
                        </p>
                      )}
                   </div>
                   
                   {!isScanning && !scanError && (
                     <div className="mt-auto pt-2 border-t border-slate-800">
                       {/* Confidence Threshold Slider */}
                       <div className="flex items-center gap-2">
                          <SlidersHorizontal size={12} className="text-slate-500" />
                          <input 
                            type="range" 
                            min="0" 
                            max="0.95" 
                            step="0.05" 
                            value={confidenceThreshold}
                            onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                            className="flex-1 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:bg-blue-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:hover:scale-125 transition-all"
                            title="Filter confidence"
                          />
                          <span className="text-[10px] font-mono text-blue-400 w-8 text-right">
                            {Math.round(confidenceThreshold * 100)}%
                          </span>
                       </div>
                       
                       <div className="text-[10px] text-slate-500 font-mono mt-1 flex justify-between items-center">
                          <span>ENTITIES: {visibleDetections.length}</span>
                          {visibleDetections.length > 0 && (
                            <span className="flex items-center gap-1 text-blue-600 animate-pulse">
                              <MousePointer2 size={10} /> CLICK TO REMOVE
                            </span>
                          )}
                       </div>
                     </div>
                   )}
                </div>
             </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="relative flex items-center gap-3">
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*"
          />
          
          {/* Upload Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || isScanning || isGenerating}
            className={`p-3 bg-slate-900 border text-slate-400 transition-colors disabled:opacity-50 ${isGenerating ? 'border-slate-800' : 'border-slate-700 hover:text-blue-400 hover:border-blue-400'}`}
            title="Upload image"
          >
            <Paperclip size={20} />
          </button>

          {/* Voice Button */}
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={isLoading || isScanning}
            className={`p-3 border transition-colors disabled:opacity-50 ${
              isListening 
                ? 'bg-red-900/50 border-red-500 text-red-500 animate-pulse' 
                : isGenerating 
                  ? 'bg-slate-900 border-slate-800 text-slate-500 hover:text-purple-400 hover:border-purple-400' 
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-blue-400 hover:border-blue-400'
            }`}
            title={isListening ? "Stop Listening" : "Start Voice Input"}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {/* Generate Mode Button */}
          <button
            type="button"
            onClick={() => {
              setIsGenerating(!isGenerating);
              setInput('');
              resetImageState();
            }}
            disabled={isLoading || isScanning}
            className={`p-3 border transition-colors disabled:opacity-50 ${
              isGenerating 
                ? 'bg-purple-900/20 border-purple-400 text-purple-400 shadow-[0_0_15px_rgba(192,132,252,0.3)]' 
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-purple-400 hover:border-purple-400'
            }`}
            title="Design/Generate Inspiration"
          >
            <Palette size={20} />
          </button>

          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={handlePaste}
              placeholder={
                isListening 
                  ? "LISTENING..." 
                  : isGenerating
                    ? "ENTER STYLE KEYWORDS (e.g. Modern Minimalist, Industrial)..."
                    : selectedImage 
                      ? (isScanning ? "SCANNING..." : "ADD CONTEXT...") 
                      : "ENTER COMMAND, PASTE, OR DROP IMAGE..."
              }
              disabled={isLoading || isScanning}
              className={`w-full pl-4 pr-12 py-3 bg-gradient-to-r border focus:outline-none focus:ring-1 transition-all duration-300 placeholder:text-slate-500 disabled:opacity-50 uppercase text-sm font-mono tracking-wide ${
                isGenerating 
                  ? 'from-slate-900 to-purple-950/20 border-slate-700 focus:border-purple-400 focus:ring-purple-400/50 text-purple-50 focus:shadow-[0_0_15px_rgba(192,132,252,0.3)]' 
                  : 'from-slate-900 to-slate-950 border-slate-700 focus:border-blue-400 focus:ring-blue-400/50 text-blue-50 focus:shadow-[0_0_15px_rgba(56,189,248,0.3)]'
              }`}
            />
            
            <button
              type="submit"
              disabled={(!input.trim() && !selectedImage && !isGenerating) || isLoading || isScanning}
              className={`absolute right-1.5 top-1.5 bottom-1.5 px-3 text-white disabled:opacity-50 transition-all duration-200 shadow-lg flex items-center justify-center font-bold ${
                isGenerating
                  ? 'bg-purple-400 hover:bg-purple-300 disabled:hover:bg-purple-400 hover:shadow-purple-400/50 text-black'
                  : 'bg-blue-500 hover:bg-blue-400 disabled:hover:bg-blue-500 hover:shadow-blue-500/50 text-white'
              }`}
            >
              <Send size={16} strokeWidth={2.5} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;