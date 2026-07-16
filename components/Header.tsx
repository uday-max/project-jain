
import React from 'react';

export const Header: React.FC = () => (
  <header className="text-center w-full max-w-3xl mx-auto space-y-2">
    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] uppercase tracking-widest font-mono mb-4">
      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
      <span>AI Video Suite v2.1</span>
    </div>
    <h1 className="text-5xl sm:text-6xl font-bold tracking-tighter text-white flex items-center justify-center">
      SRT Maker<span className="text-indigo-500">.</span>
      <span className="ml-3 px-2 py-0.5 rounded bg-indigo-500 text-white text-[10px] uppercase tracking-widest font-black align-middle">PRO</span>
    </h1>
    <p className="text-sm text-gray-400 max-w-md mx-auto leading-relaxed">
      Professional-grade subtitle generation and video enhancement powered by advanced multimodal AI.
    </p>
  </header>
);
