'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export function PinModal({
  open,
  onSuccess,
  onClose,
}: {
  open: boolean;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const expectedPin = process.env.NEXT_PUBLIC_PARENTAL_PIN || '1234';

  useEffect(() => {
    if (open) {
      setPin('');
      setError(false);
    }
  }, [open]);

  if (!open) return null;

  const pressDigit = (d: string) => {
    const next = pin + d;
    setPin(next);
    if (next.length === expectedPin.length) {
      if (next === expectedPin) {
        onSuccess();
      } else {
        setError(true);
        setTimeout(() => {
          setPin('');
          setError(false);
        }, 600);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-8 w-full max-w-sm text-center">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-white">Enter Parent PIN</h3>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className={`text-3xl tracking-[0.5em] font-mono py-3 mb-6 rounded-xl bg-slate-800 ${error ? 'text-rose-500' : 'text-white'}`}>
          {'•'.repeat(pin.length).padEnd(expectedPin.length, '○')}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, i) => {
            if (!key) return <div key={i} />;
            return (
              <button
                key={key}
                onClick={() => (key === '⌫' ? setPin(pin.slice(0, -1)) : pressDigit(key))}
                className="py-5 bg-slate-800 active:bg-blue-600 text-white text-2xl font-bold rounded-2xl"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function BurnInScreensaver({ active, onWake }: { active: boolean; onWake: () => void }) {
  const [currentDateTime, setCurrentDateTime] = useState({ date: '', time: '' });

  useEffect(() => {
    if (!active) return;
    const update = () => {
      const now = new Date();
      setCurrentDateTime({
        date: now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
        time: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      });
    };
    update();
    const interval = setInterval(update, 15000);
    return () => clearInterval(interval);
  }, [active]);

  if (!active) return null;

  return (
    <div
      onClick={onWake}
      className="fixed inset-0 z-50 bg-black bg-contain bg-no-repeat bg-center cursor-none select-none"
      style={{
        backgroundImage:
          "linear-gradient(rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.3)), url('/family-screensaver.jpg')",
      }}
    >
      <div className="absolute bottom-8 right-8 text-right text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
        <div className="text-5xl font-bold">{currentDateTime.time}</div>
        <div className="mt-1 text-xl">{currentDateTime.date}</div>
      </div>
    </div>
  );
}
