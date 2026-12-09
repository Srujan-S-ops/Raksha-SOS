"use client";
import React, { useRef, useState } from 'react';
import { evaluateExpression } from '@/lib/safeMath';

interface CalculatorModeProps {
  onExit: () => void;
  /** Called when 0 is tapped SILENT_SOS_TAPS times in a row. Must not show anything on screen. */
  onSilentSOS: () => void;
  /** True while an alert is already running, so repeated taps don't start a second one. */
  alertActive: boolean;
}

// Secret gesture: tap "0" this many times in a row, each within TAP_WINDOW_MS of the last.
const SILENT_SOS_TAPS = 5;
const TAP_WINDOW_MS = 1500;

export default function CalculatorMode({ onExit, onSilentSOS, alertActive }: CalculatorModeProps) {
  const [display, setDisplay] = useState('0');
  const zeroTaps = useRef({ count: 0, last: 0 });

  const trackZeroTap = (char: string, now: number) => {
    const t = zeroTaps.current;
    if (char !== '0') {
      t.count = 0;
      return;
    }
    t.count = now - t.last <= TAP_WINDOW_MS ? t.count + 1 : 1;
    t.last = now;
    if (t.count >= SILENT_SOS_TAPS) {
      t.count = 0;
      if (!alertActive) {
        onSilentSOS();
        // A tiny buzz that feels like normal key feedback: confirms the SOS without showing anything.
        navigator.vibrate?.(40);
      }
    }
  };

  const handleInput = (char: string) => {
    setDisplay((prev) => {
      // If we've reached 10 digits and they press a number, keep accumulating to check
      if ((prev === '0' && char !== '.') || prev === 'Error') {
        return char;
      }
      return prev + char;
    });
  };

  const handleClear = () => {
    setDisplay('0');
  };

  const handleEquals = () => {
    // If the entered display is exactly 10 digits (a standard Indian phone number)
    // we trigger the exit back to SOS dashboard.
    const digitsOnly = display.replace(/\D/g, '');
    if (digitsOnly.length >= 10) {
      onExit();
      return;
    }
    
    // Evaluate simple math just for show
    const result = evaluateExpression(display);
    setDisplay(result === null ? 'Error' : String(result));
  };

  const buttons = [
    ['C', '(', ')', '/'],
    ['7', '8', '9', '*'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '=']
  ];

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm flex flex-col items-center bg-neutral-900/90 border border-neutral-600/50 rounded-[2.5rem] p-6 shadow-[0_0_50px_rgba(0,0,0,0.5)] relative">
        
        {/* Calculator Display */}
        <div className="w-full h-40 flex flex-col justify-end text-right mb-6 bg-black/40 rounded-3xl p-4 border border-neutral-800">
          <div className="text-white text-5xl font-light tracking-wider break-all leading-tight overflow-hidden">
            {display}
          </div>
        </div>
        
        {/* Calculator Keypad */}
        <div className="w-full grid grid-cols-4 gap-3">
        {buttons.map((row, rIdx) => (
          <React.Fragment key={rIdx}>
            {row.map((btn, bIdx) => {
              const isZero = btn === '0';
              const isEquals = btn === '=';
              const isAction = ['/', '*', '-', '+', '='].includes(btn);
              const isClear = btn === 'C';
              
              return (
                <button
                  key={bIdx}
                  onClick={(e) => {
                    trackZeroTap(btn, e.timeStamp);
                    if (isEquals) handleEquals();
                    else if (isClear) handleClear();
                    else handleInput(btn);
                  }}
                  className={`
                    h-16 rounded-full text-2xl font-medium transition-colors active:opacity-70
                    ${isZero ? 'col-span-2' : 'col-span-1'}
                    ${isAction ? 'bg-orange-500 text-white' : 'bg-neutral-700 text-white'}
                    ${isClear ? 'bg-neutral-400 text-black' : ''}
                  `}
                >
                  {btn}
                </button>
              );
            })}
          </React.Fragment>
        ))}
        </div>
      </div>
    </div>
  );
}
