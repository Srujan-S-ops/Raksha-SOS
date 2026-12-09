"use client";
import { PageHeader } from '@/components/ui';
import React, { useState, useEffect } from 'react';
import { MessageSquareWarning, Save } from 'lucide-react';

export default function SMSConfigPage() {
  const [message, setMessage] = useState("HELP! I am in danger. Track my location here:");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const savedMsg = localStorage.getItem('customSmsMessage');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a saved preference
    if (savedMsg) setMessage(savedMsg);
  }, []);

  const handleSave = () => {
    localStorage.setItem('customSmsMessage', message);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="SMS backup message" back />
      <div className="max-w-lg mx-auto px-4 pt-2 space-y-6">

      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl mb-8 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <MessageSquareWarning className="w-6 h-6 text-orange-500" />
          <h2 className="text-white font-medium">Custom Emergency Message</h2>
        </div>
        
        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
          If you lose internet connection, Raksha can open your phone&apos;s SMS app as a fallback. 
          Configure the default message that will be sent to your trusted contacts. <br/><br/>
          <em>(We will automatically attach a Google Maps tracking link to the end of this message when triggered).</em>
        </p>
        
        <textarea 
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 w-full resize-none mb-4"
          placeholder="Enter your emergency message..."
        />
        
        <button 
          onClick={handleSave}
          className="bg-orange-600 hover:bg-orange-500 text-white font-bold py-4 rounded-xl transition flex justify-center items-center gap-2"
        >
          <Save className="w-5 h-5" />
          {saved ? 'Saved!' : 'Save Message'}
        </button>
      </div>

      </div>
    </div>
  );
}
