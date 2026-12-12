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
    <div className="min-h-screen pb-32">
      <PageHeader title="SMS backup message" back />
      <div className="max-w-lg mx-auto px-4 pt-2 space-y-6">

      <div className="card p-5 rounded-2xl mb-8 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <MessageSquareWarning className="w-6 h-6 text-warn" />
          <h2 className="font-semibold">Custom Emergency Message</h2>
        </div>
        
        <p className="text-secondary text-sm mb-6 leading-relaxed">
          If you lose internet connection, Raksha can open your phone&apos;s SMS app as a fallback. 
          Configure the default message that will be sent to your trusted contacts. <br/><br/>
          <em>(We will automatically attach a Google Maps tracking link to the end of this message when triggered).</em>
        </p>
        
        <textarea 
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="field rounded-xl px-4 py-3 text-[16px] w-full resize-none mb-4"
          placeholder="Enter your emergency message..."
        />
        
        <button 
          onClick={handleSave}
          className="bg-ink text-on-ink hover:opacity-90 font-semibold py-4 rounded-2xl flex justify-center items-center gap-2"
        >
          <Save className="w-5 h-5" />
          {saved ? 'Saved!' : 'Save Message'}
        </button>
      </div>

      </div>
    </div>
  );
}
