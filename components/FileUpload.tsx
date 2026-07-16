
import React, { useState, useCallback, useRef } from 'react';
import { UploadIcon, VideoIcon, HistoryIcon, TrashIcon } from './icons';
import type { Features, HistoryItem } from '../App';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onSubmit: () => void;
  selectedFile: File | null;
  features: Features;
  onFeaturesChange: (features: Features) => void;
  history: HistoryItem[];
  onLoadHistory: (item: HistoryItem) => void;
  onClearHistory: () => void;
  onDeleteHistoryItem: (id: number) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ 
  onFileSelect, 
  onSubmit, 
  selectedFile, 
  features, 
  onFeaturesChange,
  history,
  onLoadHistory,
  onClearHistory,
  onDeleteHistoryItem
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('video/') || file.type.startsWith('audio/')) {
        onFileSelect(file);
      } else {
        alert('Please drop a valid video or audio file.');
      }
    }
  }, [onFileSelect]);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
       const file = e.target.files[0];
       if (file.type.startsWith('video/') || file.type.startsWith('audio/')) {
         onFileSelect(file);
       } else {
         alert('Please select a valid video or audio file.');
       }
    }
  };

  const handleUploadClick = () => {
    if (!selectedFile) {
        fileInputRef.current?.click();
    }
  };

  const handleFeatureChange = (feature: keyof Features) => {
    const newFeatures = { ...features, [feature]: !features[feature] };
    onFeaturesChange(newFeatures);
  };

  const isGenerateDisabled = !selectedFile || (!features.script && !features.srt && !features.broll && !features.video);

  const videoPreviewUrl = selectedFile && selectedFile.type.startsWith('video/') ? URL.createObjectURL(selectedFile) : null;

  return (
    <div className="w-full max-w-2xl text-center p-4">
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleUploadClick}
        className={`relative flex flex-col items-center justify-center w-full p-8 border border-dashed rounded-xl transition-all duration-500 group
        ${isDragging ? 'border-indigo-500 bg-indigo-500/5' : 'border-gray-800 bg-gray-900/50'}
        ${selectedFile ? 'border-indigo-500/30 bg-gray-900/80' : 'cursor-pointer hover:border-indigo-500/50 hover:bg-gray-800/50'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
        {!selectedFile ? (
            <div className="flex flex-col items-center text-gray-500 py-12">
                <div className="w-16 h-16 mb-6 rounded-2xl bg-gray-800 flex items-center justify-center group-hover:scale-110 group-hover:bg-indigo-500/10 transition-all duration-500">
                    <UploadIcon className="w-8 h-8 group-hover:text-indigo-400 transition-colors" />
                </div>
                <p className="font-medium text-lg text-gray-200 mb-1">Drop source file here</p>
                <p className="text-xs uppercase tracking-widest font-mono">Video or Audio (Max 50MB)</p>
            </div>
        ) : (
          <div className="w-full">
            <div className="flex flex-col items-center mb-8">
              {videoPreviewUrl ? (
                <div className="relative w-full max-h-64 rounded-xl overflow-hidden shadow-2xl border border-gray-800 mb-6">
                    <video src={videoPreviewUrl} className="w-full h-full object-contain bg-black" controls />
                </div>
              ) : (
                <div className="w-20 h-20 mb-4 rounded-2xl bg-indigo-500/10 flex items-center justify-center">
                    <VideoIcon className="w-10 h-10 text-indigo-400" />
                </div>
              )}
              <div className="space-y-1">
                <p className="font-semibold text-lg text-white">{selectedFile.name}</p>
                <p className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">
                    SIZE: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • TYPE: {selectedFile.type.split('/')[1].toUpperCase()}
                </p>
              </div>
              <button 
                onClick={(e) => { e.stopPropagation(); onFileSelect(null as unknown as File); }}
                className="mt-4 text-[10px] uppercase tracking-widest font-mono text-red-500 hover:text-red-400 transition-colors"
              >
                [ Reset Source ]
              </button>
            </div>

            <div className="mt-4 w-full max-w-md mx-auto text-left space-y-4">
              <div className="flex items-center space-x-2 mb-6">
                <div className="h-[1px] flex-1 bg-gray-800" />
                <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-mono">Generation Parameters</h3>
                <div className="h-[1px] flex-1 bg-gray-800" />
              </div>
              
              <div className="p-4 bg-gray-950/50 rounded-xl border border-gray-800/50">
                <p className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-3">Target Language</p>
                <select 
                  value={features.targetLanguage}
                  onChange={(e) => onFeaturesChange({ ...features, targetLanguage: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                >
                  <option value="mixed-gujarati-english">Mixed Gujarati-English</option>
                  <option value="english">English</option>
                  <option value="gujarati">Gujarati</option>
                  <option value="hindi">Hindi</option>
                  <option value="spanish">Spanish</option>
                  <option value="french">French</option>
                  <option value="german">German</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${features.script ? 'bg-indigo-500/5 border-indigo-500/30 text-white' : 'bg-gray-950/50 border-gray-800/50 text-gray-500 hover:border-gray-700'}`}>
                    <input type="checkbox" checked={features.script} onChange={() => handleFeatureChange('script')} className="hidden"/>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center mr-3 transition-colors ${features.script ? 'bg-indigo-500 border-indigo-500' : 'border-gray-700'}`}>
                        {features.script && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className="text-xs font-medium uppercase tracking-wider">Script</span>
                </label>

                <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${features.video ? 'bg-indigo-500/5 border-indigo-500/30 text-white' : 'bg-gray-950/50 border-gray-800/50 text-gray-500 hover:border-gray-700'}`}>
                    <input type="checkbox" checked={features.video} onChange={() => handleFeatureChange('video')} className="hidden"/>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center mr-3 transition-colors ${features.video ? 'bg-indigo-500 border-indigo-500' : 'border-gray-700'}`}>
                        {features.video && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className="text-xs font-medium uppercase tracking-wider">AI Video</span>
                </label>

                <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${features.srt ? 'bg-indigo-500/5 border-indigo-500/30 text-white' : 'bg-gray-950/50 border-gray-800/50 text-gray-500 hover:border-gray-700'}`}>
                    <input type="checkbox" checked={features.srt} onChange={() => handleFeatureChange('srt')} className="hidden"/>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center mr-3 transition-colors ${features.srt ? 'bg-indigo-500 border-indigo-500' : 'border-gray-700'}`}>
                        {features.srt && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className="text-xs font-medium uppercase tracking-wider">Subtitles</span>
                </label>

                <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${features.broll ? 'bg-indigo-500/5 border-indigo-500/30 text-white' : 'bg-gray-950/50 border-gray-800/50 text-gray-500 hover:border-gray-700'}`}>
                    <input type="checkbox" checked={features.broll} onChange={() => handleFeatureChange('broll')} className="hidden"/>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center mr-3 transition-colors ${features.broll ? 'bg-indigo-500 border-indigo-500' : 'border-gray-700'}`}>
                        {features.broll && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className="text-xs font-medium uppercase tracking-wider">B-roll</span>
                </label>
              </div>

              {features.broll && (
                <div className="p-4 bg-gray-950/50 rounded-xl border border-gray-800/50 animate-in fade-in slide-in-from-top-2">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-3">Image Style</p>
                  <select 
                    value={features.brollStyle}
                    onChange={(e) => onFeaturesChange({ ...features, brollStyle: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  >
                    <option value="cinematic">Cinematic</option>
                    <option value="photorealistic">Photorealistic</option>
                    <option value="anime">Anime / Manga</option>
                    <option value="digital art">Digital Art</option>
                    <option value="abstract">Abstract / Metaphorical</option>
                    <option value="3d render">3D Render</option>
                  </select>
                </div>
              )}

              <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${features.voiceover ? 'bg-indigo-500/5 border-indigo-500/30 text-white' : 'bg-gray-950/50 border-gray-800/50 text-gray-500 hover:border-gray-700'}`}>
                <input type="checkbox" checked={features.voiceover} onChange={() => handleFeatureChange('voiceover')} className="hidden"/>
                <div className={`w-4 h-4 rounded border flex items-center justify-center mr-3 transition-colors ${features.voiceover ? 'bg-indigo-500 border-indigo-500' : 'border-gray-700'}`}>
                    {features.voiceover && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
                <span className="text-xs font-medium uppercase tracking-wider">Voiceover</span>
              </label>

              {features.voiceover && (
                <div className="p-4 bg-gray-950/50 rounded-xl border border-gray-800/50 animate-in fade-in slide-in-from-top-2">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-3">Select Voice</p>
                  <select 
                    value={features.voiceName}
                    onChange={(e) => onFeaturesChange({ ...features, voiceName: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  >
                    <option value="Zephyr">Zephyr (Neutral)</option>
                    <option value="Puck">Puck (Cheerful)</option>
                    <option value="Charon">Charon (Deep)</option>
                    <option value="Kore">Kore (Soft)</option>
                    <option value="Fenrir">Fenrir (Strong)</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      <button
        onClick={onSubmit}
        disabled={isGenerateDisabled}
        className="mt-12 px-12 py-4 w-full sm:w-auto text-sm font-bold uppercase tracking-[0.2em] text-white bg-indigo-600 rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.3)] transition-all duration-500 ease-out
        hover:bg-indigo-500 hover:shadow-[0_0_30px_rgba(79,70,229,0.5)] hover:-translate-y-1 active:translate-y-0
        disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0"
      >
        Initialize Generation
      </button>

      {history.length > 0 && !selectedFile && (
        <div className="mt-16 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <HistoryIcon className="w-4 h-4 text-gray-500" />
              <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-mono">Recent Projects</h3>
            </div>
            <button 
              onClick={onClearHistory}
              className="text-[9px] font-mono uppercase tracking-widest text-red-500/50 hover:text-red-500 transition-colors"
            >
              [ Clear All ]
            </button>
          </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {history.map((item) => (
                <div key={item.id} className="relative group">
                  <button
                    onClick={() => onLoadHistory(item)}
                    className="w-full flex flex-col items-start p-4 bg-gray-900/30 border border-gray-800/50 rounded-xl hover:border-indigo-500/30 hover:bg-indigo-500/5 transition-all text-left"
                  >
                    <p className="text-xs font-medium text-gray-200 mb-1 group-hover:text-indigo-400 transition-colors line-clamp-1">{item.fileName}</p>
                    <p className="text-[9px] font-mono text-gray-500 uppercase tracking-widest">
                      {new Date(item.date).toLocaleDateString()} • {item.brollImages?.length || 0} Scenes
                    </p>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDeleteHistoryItem(item.id); }}
                    className="absolute top-2 right-2 p-1.5 text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                    title="Delete project"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
        </div>
      )}
    </div>
  );
};

export default FileUpload;
