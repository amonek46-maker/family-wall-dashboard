'use client';

import { useState, useEffect } from 'react';
import { Delete, CornerDownLeft, X } from 'lucide-react';

interface TouchKeyboardProps {
  visible: boolean;
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export function TouchKeyboard({ visible, value, onChange, onSubmit, onClose }: TouchKeyboardProps) {
  const [caps, setCaps] = useState(true);

  useEffect(() => {
    if (!visible) setCaps(true);
  }, [visible]);

  if (!visible) return null;

  const handleKey = (char: string) => {
    const formatted = caps ? char.toUpperCase() : char.toLowerCase();
    onChange(value + formatted);
    if (caps) setCaps(false);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur-md p-4 border-t border-slate-700 shadow-2xl select-none">
      <div className="max-w-4xl mx-auto flex flex-col gap-2">
        <div className="flex justify-between items-center mb-1">
          <span className="text-slate-400 text-sm font-mono truncate max-w-xl">
            Typing: <strong className="text-white">{value || '...'}</strong>
          </span>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); onClose(); }}
            className="p-2 bg-slate-800 text-slate-300 rounded-lg active:bg-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-2">
            {idx === 3 && (
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); setCaps(!caps); }}
                className={`px-4 py-3 rounded-xl font-bold text-lg ${
                  caps ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-200'
                }`}
              >
                Shift
              </button>
            )}
            {row.map((key) => (
              <button
                key={key}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); handleKey(key); }}
                className="flex-1 max-w-[68px] py-3.5 bg-slate-800 hover:bg-slate-700 active:bg-blue-600 text-white rounded-xl text-xl font-semibold shadow"
              >
                {caps ? key : key.toLowerCase()}
              </button>
            ))}
            {idx === 3 && (
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); onChange(value.slice(0, -1)); }}
                className="px-4 py-3 bg-rose-700 active:bg-rose-600 text-white rounded-xl flex items-center justify-center"
              >
                <Delete className="w-6 h-6" />
              </button>
            )}
          </div>
        ))}

        <div className="flex justify-center gap-2 mt-1">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); onChange(value + ' '); }}
            className="w-1/2 py-3.5 bg-slate-800 active:bg-slate-700 text-slate-300 rounded-xl font-semibold text-lg"
          >
            Space
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); onSubmit(); }}
            className="w-1/4 py-3.5 bg-emerald-600 active:bg-emerald-500 text-white rounded-xl font-bold text-lg flex items-center justify-center gap-2"
          >
            <CornerDownLeft className="w-5 h-5" /> Done
          </button>
        </div>
      </div>
    </div>
  );
}
