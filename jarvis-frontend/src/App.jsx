import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Camera, Upload, FileText, Monitor, Send, X, Loader2 } from 'lucide-react';
import { api } from './api/client';

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeMode, setActiveMode] = useState('text');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // const handleSendMessage = async () => {
  //   if (!input.trim() && uploadedFiles.length === 0) return;

  //   const newMessage = {
  //     id: Date.now(),
  //     type: 'user',
  //     content: input,
  //     files: [...uploadedFiles],
  //     timestamp: new Date().toLocaleTimeString()
  //   };

  //   setMessages(prev => [...prev, newMessage]);
  //   setInput('');
  //   setUploadedFiles([]);
  //   setIsProcessing(true);

  //   // Simulate AI response
  //   setTimeout(() => {
  //     const aiResponse = {
  //       id: Date.now() + 1,
  //       type: 'ai',
  //       content: generateAIResponse(newMessage),
  //       timestamp: new Date().toLocaleTimeString()
  //     };
  //     setMessages(prev => [...prev, aiResponse]);
  //     setIsProcessing(false);
  //   }, 1500);
  // };

  const handleSendMessage = async () => {
  if (!input.trim() && uploadedFiles.length === 0) return;

  const newMessage = {
    id: Date.now(),
    type: 'user',
    content: input,
    files: [...uploadedFiles],
    timestamp: new Date().toLocaleTimeString()
  };

  setMessages(prev => [...prev, newMessage]);
  setInput('');
  setUploadedFiles([]);
  setIsProcessing(true);

  try {
    let aiResponseText = "";

    // 📌 Case 1: Text chat
    if (uploadedFiles.length === 0 && activeMode === "text") {
      const res = await api.chat(newMessage.content, messages);
       aiResponseText = res.response; 
    }

    // 📌 Case 2: File upload (image/pdf/audio)
    else if (uploadedFiles.length > 0) {
      const file = uploadedFiles[0]; // take first file for demo
      if (file.type === "image") {
        const res = await api.analyzeImage(file.raw, "Analyze this image");
        aiResponseText = res.result || JSON.stringify(res);
      } else if (file.type === "application/pdf") {
        const res = await api.processPDF(file.raw, "Summarize this PDF");
        aiResponseText = res.result || JSON.stringify(res);
      } else if (file.type === "audio") {
        const res = await api.transcribeAudio(file.raw);
        aiResponseText = res.text || JSON.stringify(res);
      }
    }

    // 📌 Case 3: Screen capture
    else if (activeMode === "screen") {
      const res = await api.captureScreen();
      aiResponseText = res.result || "Screen captured and analyzed.";
    }

    const aiResponse = {
      id: Date.now() + 1,
      type: 'ai',
      content: aiResponseText,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(prev => [...prev, aiResponse]);
  } catch (error) {
    setMessages(prev => [...prev, {
      id: Date.now() + 1,
      type: 'ai',
      content: `⚠️ Error: ${error.message || "Something went wrong"}`,
      timestamp: new Date().toLocaleTimeString()
    }]);
  } finally {
    setIsProcessing(false);
  }
};

  const handleVoiceToggle = () => {
    setIsListening(!isListening);
    if (!isListening) {
      // Voice recognition would be implemented here
      setActiveMode('voice');
    } else {
      setActiveMode('text');
    }
  };

 const handleFileUpload = (e) => {
  const files = Array.from(e.target.files);
  const fileData = files.map(file => ({
    name: file.name,
    size: (file.size / 1024).toFixed(2) + ' KB',
    type: file.type.startsWith('image') ? "image" 
         : file.type === "application/pdf" ? "application/pdf"
         : file.type.startsWith('audio') ? "audio"
         : "document",
    raw: file // ✅ keep the real File object for API
  }));
  setUploadedFiles(prev => [...prev, ...fileData]);
};


  const removeFile = (idx) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const handleScreenRecord = () => {
    setActiveMode('screen');
    setMessages(prev => [...prev, {
      id: Date.now(),
      type: 'system',
      content: 'Screen recording mode activated. I can now see your screen and assist with what you\'re working on.',
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 text-white">
      {/* Header */}
      <div className="bg-black bg-opacity-50 backdrop-blur-md border-b border-blue-500/30 p-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center animate-pulse">
              <div className="w-3 h-3 bg-white rounded-full"></div>
            </div>
            <div>
              <h1 className="text-xl font-bold">JARVIS</h1>
              <p className="text-xs text-blue-300">Multimodal AI Companion</p>
            </div>
          </div>
          <div className="flex gap-2">
            <span className={`px-3 py-1 rounded-full text-xs ${activeMode === 'screen' ? 'bg-red-500' : 'bg-blue-500/30'}`}>
              {activeMode === 'screen' ? '🔴 Recording' : activeMode.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12 space-y-4">
              <div className="text-6xl mb-4">🤖</div>
              <h2 className="text-2xl font-bold">Hello, I'm JARVIS</h2>
              <p className="text-gray-400">Your multimodal AI companion powered by Groq</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8 max-w-2xl mx-auto">
                <div className="bg-blue-500/10 p-4 rounded-lg border border-blue-500/30">
                  <FileText className="w-6 h-6 mb-2 mx-auto" />
                  <p className="text-sm">Documents</p>
                </div>
                <div className="bg-blue-500/10 p-4 rounded-lg border border-blue-500/30">
                  <Camera className="w-6 h-6 mb-2 mx-auto" />
                  <p className="text-sm">Images</p>
                </div>
                <div className="bg-blue-500/10 p-4 rounded-lg border border-blue-500/30">
                  <Mic className="w-6 h-6 mb-2 mx-auto" />
                  <p className="text-sm">Voice</p>
                </div>
                <div className="bg-blue-500/10 p-4 rounded-lg border border-blue-500/30">
                  <Monitor className="w-6 h-6 mb-2 mx-auto" />
                  <p className="text-sm">Screen</p>
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-2xl ${msg.type === 'system' ? 'w-full text-center' : ''}`}>
                {msg.type === 'system' ? (
                  <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-lg p-3 text-sm">
                    {msg.content}
                  </div>
                ) : (
                  <div className={`rounded-2xl p-4 ${
                    msg.type === 'user' 
                      ? 'bg-blue-600 ml-auto' 
                      : 'bg-gray-800 border border-gray-700'
                  }`}>
                    {msg.files && msg.files.length > 0 && (
                      <div className="mb-2 space-y-1">
                        {msg.files.map((file, idx) => (
                          <div key={idx} className="bg-black/30 rounded px-2 py-1 text-xs flex items-center gap-2">
                            <FileText className="w-3 h-3" />
                            <span>{file.name}</span>
                            <span className="text-gray-400">({file.size})</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    <p className="text-xs text-gray-400 mt-2">{msg.timestamp}</p>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isProcessing && (
            <div className="flex justify-start">
              <div className="bg-gray-800 border border-gray-700 rounded-2xl p-4 flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Processing...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* File Upload Preview */}
      {uploadedFiles.length > 0 && (
        <div className="bg-gray-800/50 backdrop-blur-md border-t border-gray-700 p-3">
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-wrap gap-2">
              {uploadedFiles.map((file, idx) => (
                <div key={idx} className="bg-gray-700 rounded-lg px-3 py-2 flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4" />
                  <span>{file.name}</span>
                  <button onClick={() => removeFile(idx)} className="text-red-400 hover:text-red-300">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="bg-black bg-opacity-50 backdrop-blur-md border-t border-blue-500/30 p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-2">
            {/* Action Buttons */}
            <div className="flex gap-1">
              <button
                onClick={handleVoiceToggle}
                className={`p-3 rounded-xl transition-all ${
                  isListening 
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse' 
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
                title="Voice Input"
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-3 rounded-xl bg-gray-700 hover:bg-gray-600 transition-all"
                title="Upload Files"
              >
                <Upload className="w-5 h-5" />
              </button>

              <button
                onClick={handleScreenRecord}
                className={`p-3 rounded-xl transition-all ${
                  activeMode === 'screen' 
                    ? 'bg-red-500 hover:bg-red-600' 
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
                title="Screen Recording"
              >
                <Monitor className="w-5 h-5" />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {/* Text Input */}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Ask me anything..."
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-500 transition-all"
              disabled={isListening}
            />

            {/* Send Button */}
            <button
              onClick={handleSendMessage}
              disabled={!input.trim() && uploadedFiles.length === 0}
              className="p-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed transition-all"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}