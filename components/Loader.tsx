
import React from 'react';

interface LoaderProps {
  message?: string;
  progress?: number;
}

const Loader: React.FC<LoaderProps> = ({ message = "Processing...", progress }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center w-full max-w-md mx-auto bg-gray-900/50 border border-gray-800 rounded-2xl backdrop-blur-sm">
      <div className="relative flex items-center justify-center mb-10">
        <div className="w-24 h-24 border border-gray-800 rounded-full"></div>
        <div className="absolute w-24 h-24 border-2 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
        <div className="absolute w-16 h-16 border border-indigo-500/20 rounded-full animate-pulse"></div>
        {progress !== undefined && (
            <span className="absolute text-[10px] font-mono font-bold text-indigo-400 uppercase tracking-widest">{Math.round(progress)}%</span>
        )}
      </div>
      
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">{message}</h2>
        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-mono">System executing multimodal task...</p>
      </div>
      
      {progress !== undefined && (
        <div className="w-full mt-8 bg-gray-950 rounded-full h-1 overflow-hidden border border-gray-800">
          <div 
            className="bg-indigo-500 h-full transition-all duration-700 ease-in-out shadow-[0_0_10px_rgba(99,102,241,0.5)]"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      )}
    </div>
  );
};

export default Loader;
