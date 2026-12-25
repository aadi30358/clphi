import React from 'react';
import { Scissors } from 'lucide-react';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconBox = size === 'sm' ? 'h-7 w-7 rounded-lg' : size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-8 w-8 rounded-xl';
  const textCls = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className={`${iconBox} bg-gradient-to-br from-brand-500 via-brand-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-brand-500/25`}>
        <Scissors className="h-4 w-4 text-white -rotate-45" strokeWidth={2.5} />
      </span>
      <span className={`${textCls} font-display font-extrabold tracking-tight text-ink`}>
        Cut<span className="text-brand-500">Pulse</span>
      </span>
    </span>
  );
}
