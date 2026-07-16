
import React, { useState, useCallback, useEffect } from 'react';
import JSZip from 'jszip';
import { CopyIcon, DownloadIcon, RefreshIcon, EditIcon, CheckIcon, PlusIcon, TrashIcon } from './icons';
import VideoPreview from './VideoPreview';
import { toast } from 'sonner';
import { translateText, type BrollScene } from '../services/geminiService';
import { nudgeSRT } from '../utils/srtUtils';

interface SubtitleDisplayProps {
  subtitles: string;
  script: string;
  brollImages: BrollScene[];
  voiceoverAudio: string;
  generatedVideo: string;
  videoFile: File | null;
  onUpdateSubtitles: (newSubtitles: string) => void;
  onUpdateScript: (newScript: string) => void;
  onRegenerateBroll: (index: number) => Promise<void>;
  onRegenerateAllBroll: () => Promise<void>;
  onRegenerateVoiceover: () => Promise<void>;
  onRegenerateVideo: () => Promise<void>;
  onDeleteBroll: (index: number) => void;
  onAddBroll: (scene: BrollScene) => void;
  onUpdateBroll: (index: number, updatedScene: BrollScene) => void;
  onReset: () => void;
}

type Tab = 'srt' | 'script' | 'broll' | 'preview' | 'voiceover' | 'video';

export interface SubtitleStyle {
  fontSize: number;
  textColor: string;
  bgColor: string;
  position: 'top' | 'bottom';
}

const TabButton: React.FC<{
  tabId: Tab;
  currentTab: Tab;
  onClick: (tabId: Tab) => void;
  children: React.ReactNode;
}> = ({ tabId, currentTab, onClick, children }) => {
  const isActive = tabId === currentTab;
  return (
    <button
      onClick={() => onClick(tabId)}
      className={`px-6 py-3 text-[10px] uppercase tracking-[0.2em] font-mono font-bold transition-all border-b-2 focus:outline-none ${
        isActive
          ? 'text-indigo-400 border-indigo-500 bg-indigo-500/5'
          : 'text-gray-500 border-transparent hover:text-gray-300 hover:bg-gray-800/30'
      }`}
    >
      {children}
    </button>
  );
};

const SubtitleDisplay: React.FC<SubtitleDisplayProps> = ({
  subtitles,
  script,
  brollImages,
  voiceoverAudio,
  generatedVideo,
  videoFile,
  onReset,
  onUpdateSubtitles,
  onUpdateScript,
  onRegenerateBroll,
  onRegenerateAllBroll,
  onRegenerateVoiceover,
  onRegenerateVideo,
  onDeleteBroll,
  onAddBroll,
  onUpdateBroll,
}) => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingScript, setIsEditingScript] = useState(false);
  const [editableSubtitles, setEditableSubtitles] = useState(subtitles);
  const [editableScript, setEditableScript] = useState(script);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [regeneratingIndex, setRegeneratingIndex] = useState<number | null>(null);
  const [isRegeneratingAll, setIsRegeneratingAll] = useState(false);
  const [isRegeneratingVoiceover, setIsRegeneratingVoiceover] = useState(false);
  const [isRegeneratingVideo, setIsRegeneratingVideo] = useState(false);
  const [isVoiceoverEnabled, setIsVoiceoverEnabled] = useState(false);
  const [isBrollOverlayEnabled, setIsBrollOverlayEnabled] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>({
    fontSize: 20,
    textColor: '#ffffff',
    bgColor: 'rgba(0, 0, 0, 0.7)',
    position: 'bottom',
  });
  
  const [brollDuration, setBrollDuration] = useState(3);
  
  const [isAddingBroll, setIsAddingBroll] = useState(false);
  const [editingSceneIndex, setEditingSceneIndex] = useState<number | null>(null);
  const [newBrollTimestamp, setNewBrollTimestamp] = useState(0);
  const [newBrollPrompt, setNewBrollPrompt] = useState('');

  const handleAddBrollSubmit = () => {
    onAddBroll({
      timestamp: newBrollTimestamp,
      prompt: newBrollPrompt,
      imageData: '' // Will need to be generated
    });
    setIsAddingBroll(false);
    setNewBrollTimestamp(0);
    setNewBrollPrompt('');
  };

  const handleEditBroll = (index: number) => {
    const scene = brollImages[index];
    setNewBrollTimestamp(scene.timestamp);
    setNewBrollPrompt(scene.prompt);
    setEditingSceneIndex(index);
  };

  const handleUpdateBrollSubmit = () => {
    if (editingSceneIndex !== null) {
      onUpdateBroll(editingSceneIndex, {
        ...brollImages[editingSceneIndex],
        timestamp: newBrollTimestamp,
        prompt: newBrollPrompt
      });
      setEditingSceneIndex(null);
      setNewBrollTimestamp(0);
      setNewBrollPrompt('');
    }
  };

  useEffect(() => {
    setEditableSubtitles(subtitles);
  }, [subtitles]);

  useEffect(() => {
    setEditableScript(script);
  }, [script]);

  const availableTabs = React.useMemo(() => {
    const tabs: Tab[] = [];
    if (subtitles && subtitles.trim() !== '') tabs.push('srt');
    if (videoFile && subtitles && subtitles.trim() !== '') tabs.push('preview');
    if (script && script.trim() !== '') tabs.push('script');
    if (brollImages && brollImages.length > 0) tabs.push('broll');
    if (voiceoverAudio && voiceoverAudio.trim() !== '') tabs.push('voiceover');
    if (generatedVideo && generatedVideo.trim() !== '') tabs.push('video');
    return tabs;
  }, [subtitles, videoFile, script, brollImages, voiceoverAudio, generatedVideo]);

  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const tabs: Tab[] = [];
    if (subtitles && subtitles.trim() !== '') tabs.push('srt');
    if (videoFile && subtitles && subtitles.trim() !== '') tabs.push('preview');
    if (script && script.trim() !== '') tabs.push('script');
    if (brollImages && brollImages.length > 0) tabs.push('broll');
    if (voiceoverAudio && voiceoverAudio.trim() !== '') tabs.push('voiceover');
    if (generatedVideo && generatedVideo.trim() !== '') tabs.push('video');
    return tabs.length > 0 ? tabs[0] : 'srt';
  });

  const hasSrt = subtitles && subtitles.trim() !== '';
  const hasScript = script && script.trim() !== '';
  const hasBroll = brollImages && brollImages.length > 0;
  const hasPreview = videoFile && hasSrt;
  const hasVoiceover = voiceoverAudio && voiceoverAudio.trim() !== '';
  const hasVideo = generatedVideo && generatedVideo.trim() !== '';

  // Ensure active tab is always valid if available tabs change
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.includes(activeTab)) {
      setActiveTab(availableTabs[0]);
    }
  }, [availableTabs, activeTab]);

  const handleCopy = useCallback((textToCopy: string, label: string = 'Content') => {
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopyStatus('copied');
      toast.success(`${label} copied to clipboard!`);
      setTimeout(() => setCopyStatus('idle'), 2000);
    });
  }, []);
  
  const handleDownloadSrt = useCallback(() => {
    const blob = new Blob([subtitles], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subtitles.srt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Subtitles downloaded!');
  }, [subtitles]);

  const handleDownloadScript = useCallback(() => {
    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'script.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Script downloaded!');
  }, [script]);

  const handleDownloadVoiceover = useCallback(() => {
    const link = document.createElement('a');
    link.href = voiceoverAudio.startsWith('data:') ? voiceoverAudio : `data:audio/mpeg;base64,${voiceoverAudio}`;
    link.download = `voiceover.mp3`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Voiceover downloaded!');
  }, [voiceoverAudio]);

  const handleDownloadVideo = useCallback(() => {
    const link = document.createElement('a');
    link.href = generatedVideo;
    link.download = `generated-video.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('AI Video downloaded!');
  }, [generatedVideo]);

  const handleDownloadImage = useCallback((base64: string, index: number) => {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${base64}`;
    link.download = `broll-image-${index + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Image ${index + 1} downloaded!`);
  }, []);

  const handleSaveSubtitles = () => {
    onUpdateSubtitles(editableSubtitles);
    setIsEditing(false);
    toast.success('Subtitles updated successfully!');
  };

  const handleSaveScript = () => {
    onUpdateScript(editableScript);
    setIsEditingScript(false);
    toast.success('Script updated successfully!');
  };

  const handleTranslate = async (type: 'srt' | 'script') => {
    const targetLang = prompt("Enter target language (e.g., English, Hindi, Gujarati):", "English");
    if (!targetLang) return;

    setIsTranslating(true);
    const toastId = toast.loading(`Translating ${type === 'srt' ? 'subtitles' : 'script'} to ${targetLang}...`);
    
    try {
      const textToTranslate = type === 'srt' ? subtitles : script;
      const translated = await translateText(textToTranslate, targetLang);
      
      if (type === 'srt') {
        onUpdateSubtitles(translated);
      } else {
        onUpdateScript(translated);
      }
      
      toast.success(`Translation to ${targetLang} complete!`, { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Translation failed.', { id: toastId });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleNudge = (offsetMs: number) => {
    const nudged = nudgeSRT(subtitles, offsetMs);
    onUpdateSubtitles(nudged);
    toast.success(`Subtitles nudged by ${offsetMs}ms`);
  };

  const handleDownloadAll = async () => {
    setIsDownloadingAll(true);
    const toastId = toast.loading('Preparing ZIP archive...');
    try {
      const zip = new JSZip();
      
      if (hasSrt) {
        zip.file("subtitles.srt", subtitles);
      }
      
      if (hasScript) {
        zip.file("script.txt", script);
      }
      
      if (hasVoiceover) {
        const base64Data = voiceoverAudio.includes('base64,') ? voiceoverAudio.split('base64,')[1] : voiceoverAudio;
        const audioBinary = atob(base64Data);
        const audioBytes = new Uint8Array(audioBinary.length);
        for (let i = 0; i < audioBinary.length; i++) {
          audioBytes[i] = audioBinary.charCodeAt(i);
        }
        zip.file("voiceover.mp3", audioBytes);
      }

      if (hasVideo) {
        const base64Data = generatedVideo.includes('base64,') ? generatedVideo.split('base64,')[1] : generatedVideo;
        const videoBinary = atob(base64Data);
        const videoBytes = new Uint8Array(videoBinary.length);
        for (let i = 0; i < videoBinary.length; i++) {
          videoBytes[i] = videoBinary.charCodeAt(i);
        }
        zip.file("ai-video.mp4", videoBytes);
      }
      
      if (hasBroll) {
        const brollFolder = zip.folder("broll-images");
        brollImages.forEach((scene, idx) => {
          if (scene.imageData) {
            const imgBinary = atob(scene.imageData);
            const imgBytes = new Uint8Array(imgBinary.length);
            for (let i = 0; i < imgBinary.length; i++) {
              imgBytes[i] = imgBinary.charCodeAt(i);
            }
            brollFolder?.file(`image-${idx + 1}.png`, imgBytes);
          }
        });
      }
      
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = "all-assets.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('All assets downloaded in ZIP!', { id: toastId });
    } catch (error) {
      console.error("Error generating ZIP:", error);
      toast.error('Failed to generate ZIP file.', { id: toastId });
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleRegenerateImage = async (index: number) => {
    setRegeneratingIndex(index);
    const toastId = toast.loading(`Regenerating image ${index + 1}...`);
    try {
      await onRegenerateBroll(index);
      toast.success(`Image ${index + 1} regenerated!`, { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error(`Failed to regenerate image ${index + 1}.`, { id: toastId });
    } finally {
      setRegeneratingIndex(null);
    }
  };

  const handleRegenerateAll = async () => {
    setIsRegeneratingAll(true);
    const toastId = toast.loading('Regenerating all B-roll images...');
    try {
      await onRegenerateAllBroll();
      toast.success('All B-roll images regenerated!', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to regenerate all images.', { id: toastId });
    } finally {
      setIsRegeneratingAll(false);
    }
  };

  const handleRegenerateVoiceover = async () => {
    setIsRegeneratingVoiceover(true);
    const toastId = toast.loading('Regenerating voiceover...');
    try {
      await onRegenerateVoiceover();
      toast.success('Voiceover regenerated!', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to regenerate voiceover.', { id: toastId });
    } finally {
      setIsRegeneratingVoiceover(false);
    }
  };

  const handleRegenerateVideo = async () => {
    setIsRegeneratingVideo(true);
    const toastId = toast.loading('Regenerating AI Video...');
    try {
      await onRegenerateVideo();
      toast.success('AI Video regenerated!', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to regenerate video.', { id: toastId });
    } finally {
      setIsRegeneratingVideo(false);
    }
  };



  return (
    <div className="w-full animate-in fade-in zoom-in-95 duration-500">
      <div className="bg-[#18181b]/80 backdrop-blur-xl border border-gray-800/50 rounded-2xl overflow-hidden shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)]">
        <div className="flex overflow-x-auto border-b border-gray-800/50 scrollbar-hide">
          {availableTabs.map((tab) => (
            <TabButton key={tab} tabId={tab} currentTab={activeTab} onClick={setActiveTab}>
              {tab === 'srt' ? 'Subtitles' : tab}
            </TabButton>
          ))}
        </div>

        <div className="min-h-[400px]">
          {activeTab === 'srt' && hasSrt && (
            <div>
              <div className="flex justify-between items-center px-6 py-3 bg-gray-900/50 border-b border-gray-800/50">
                <h3 className="font-mono text-[10px] uppercase tracking-widest text-gray-500">subtitles.srt</h3>
                <div className="flex items-center space-x-4">
                  {!isEditing ? (
                    <>
                      <button 
                        onClick={() => setIsEditing(true)} 
                        className="text-[10px] font-mono uppercase tracking-widest text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        [ Edit ]
                      </button>
                      <button onClick={() => handleCopy(subtitles, 'Subtitles')} className="flex items-center space-x-1.5 text-gray-500 hover:text-white transition-colors" title="Copy to clipboard">
                        <CopyIcon className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-mono uppercase tracking-widest">{copyStatus === 'idle' ? 'Copy' : 'Copied!'}</span>
                      </button>
                      <button onClick={handleDownloadSrt} className="flex items-center space-x-1.5 text-gray-500 hover:text-white transition-colors" title="Download .srt file">
                        <DownloadIcon className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-mono uppercase tracking-widest">Download</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button 
                        onClick={() => { setIsEditing(false); setEditableSubtitles(subtitles); }} 
                        className="text-[10px] font-mono uppercase tracking-widest text-gray-500 hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleSaveSubtitles} 
                        className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-mono uppercase tracking-widest rounded hover:bg-indigo-500 transition-colors"
                      >
                        Save
                      </button>
                    </>
                  )}
                </div>
              </div>
              {isEditing ? (
                <textarea
                  value={editableSubtitles}
                  onChange={(e) => setEditableSubtitles(e.target.value)}
                  className="w-full p-6 text-xs text-gray-300 bg-gray-950/50 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 h-96 font-mono resize-none leading-relaxed"
                />
              ) : (
                <pre className="p-6 text-xs text-gray-400 overflow-x-auto h-96 font-mono leading-relaxed selection:bg-indigo-500/30">{subtitles}</pre>
              )}
              <div className="flex justify-end p-6 bg-gray-900/30 border-t border-gray-800/50">
                <button 
                    onClick={() => handleTranslate('srt')}
                    disabled={isTranslating}
                    className="flex items-center space-x-2 px-4 py-2 bg-gray-800/50 text-gray-400 text-[10px] font-mono uppercase tracking-widest rounded-lg hover:bg-gray-800 hover:text-white transition-all disabled:opacity-50 border border-gray-700/50"
                >
                    <RefreshIcon className={`w-3.5 h-3.5 ${isTranslating ? 'animate-spin' : ''}`} />
                    <span>Translate Subtitles</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'preview' && hasPreview && (videoFile || generatedVideo) && (
            <div className={`p-6 sm:p-12 flex flex-col items-center transition-all duration-700 ${isTheaterMode ? 'bg-black/40' : ''}`}>
                <div className={`w-full mb-12 transition-all duration-700 ${isTheaterMode ? 'max-w-none' : 'max-w-3xl'}`}>
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">Video Preview</h3>
                        <button 
                            onClick={() => setIsTheaterMode(!isTheaterMode)}
                            className="text-[10px] font-mono uppercase tracking-widest text-indigo-400 hover:text-indigo-300 transition-colors"
                        >
                            {isTheaterMode ? '[ Exit Theater ]' : '[ Theater Mode ]'}
                        </button>
                    </div>
                    <div className="bg-black rounded-2xl overflow-hidden shadow-2xl border border-gray-800 ring-1 ring-white/5">
                        <VideoPreview 
                            videoFile={videoFile || undefined} 
                            generatedVideo={generatedVideo}
                            srt={editableSubtitles} 
                            style={subtitleStyle}
                            voiceoverAudio={isVoiceoverEnabled ? voiceoverAudio : undefined}
                            isVoiceoverEnabled={isVoiceoverEnabled}
                            brollImages={isBrollOverlayEnabled ? brollImages : undefined}
                            isBrollOverlayEnabled={isBrollOverlayEnabled}
                            brollDuration={brollDuration}
                            playbackRate={playbackRate}
                            isTheaterMode={isTheaterMode}
                        />
                    </div>
                </div>
                
                <div className="w-full max-w-3xl space-y-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {hasVoiceover && (
                            <div className="p-5 bg-gray-900/50 rounded-2xl border border-gray-800 flex items-center justify-between group hover:border-indigo-500/30 transition-all">
                                <div>
                                    <h4 className="text-xs font-bold text-white uppercase tracking-widest font-mono">Voiceover</h4>
                                    <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">AI Speech</p>
                                </div>
                                <button 
                                    onClick={() => setIsVoiceoverEnabled(!isVoiceoverEnabled)}
                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-all focus:outline-none ${isVoiceoverEnabled ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.4)]' : 'bg-gray-800'}`}
                                >
                                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${isVoiceoverEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>
                        )}

                        {hasBroll && (
                            <div className="p-5 bg-gray-900/50 rounded-2xl border border-gray-800 flex items-center justify-between group hover:border-indigo-500/30 transition-all">
                                <div>
                                    <h4 className="text-xs font-bold text-white uppercase tracking-widest font-mono">B-roll</h4>
                                    <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Overlay</p>
                                </div>
                                <button 
                                    onClick={() => setIsBrollOverlayEnabled(!isBrollOverlayEnabled)}
                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-all focus:outline-none ${isBrollOverlayEnabled ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.4)]' : 'bg-gray-800'}`}
                                >
                                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${isBrollOverlayEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>
                        )}

                        <div className="p-5 bg-gray-900/50 rounded-2xl border border-gray-800 flex items-center justify-between group hover:border-indigo-500/30 transition-all">
                            <div>
                                <h4 className="text-xs font-bold text-white uppercase tracking-widest font-mono">Speed</h4>
                                <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">{playbackRate}x</p>
                            </div>
                            <div className="flex items-center space-x-2">
                                {[0.5, 1, 1.5, 2].map(rate => (
                                    <button
                                        key={rate}
                                        onClick={() => setPlaybackRate(rate)}
                                        className={`w-6 h-6 rounded flex items-center justify-center text-[8px] font-mono border transition-all ${playbackRate === rate ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-gray-800 border-gray-700 text-gray-500 hover:text-gray-300'}`}
                                    >
                                        {rate}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="p-6 bg-gray-900/50 rounded-2xl border border-gray-800">
                        <div className="flex justify-between items-center mb-6">
                            <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] font-mono">Nudge Subtitles</h4>
                            <div className="flex items-center space-x-2">
                                <button onClick={() => handleNudge(-500)} className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-[10px] font-mono text-gray-300 rounded border border-gray-700">-500ms</button>
                                <button onClick={() => handleNudge(-100)} className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-[10px] font-mono text-gray-300 rounded border border-gray-700">-100ms</button>
                                <button onClick={() => handleNudge(100)} className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-[10px] font-mono text-gray-300 rounded border border-gray-700">+100ms</button>
                                <button onClick={() => handleNudge(500)} className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-[10px] font-mono text-gray-300 rounded border border-gray-700">+500ms</button>
                            </div>
                        </div>
                        
                        <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] font-mono mb-6">Preview Configuration</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 mb-10">
                            <div className="space-y-3">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Size: {subtitleStyle.fontSize}px</label>
                                <input 
                                    type="range" 
                                    min="12" 
                                    max="48" 
                                    value={subtitleStyle.fontSize} 
                                    onChange={(e) => setSubtitleStyle({...subtitleStyle, fontSize: parseInt(e.target.value)})}
                                    className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                />
                            </div>
                            <div className="space-y-3">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Position</label>
                                <select 
                                    value={subtitleStyle.position}
                                    onChange={(e) => setSubtitleStyle({...subtitleStyle, position: e.target.value as 'top' | 'bottom'})}
                                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-2 py-1.5 text-[10px] text-gray-300 font-mono uppercase tracking-widest focus:ring-1 focus:ring-indigo-500/50 outline-none"
                                >
                                    <option value="bottom">Bottom</option>
                                    <option value="top">Top</option>
                                </select>
                            </div>
                            <div className="space-y-3">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Text</label>
                                <div className="flex items-center space-x-3">
                                    <input 
                                        type="color" 
                                        value={subtitleStyle.textColor} 
                                        onChange={(e) => setSubtitleStyle({...subtitleStyle, textColor: e.target.value})}
                                        className="w-6 h-6 bg-transparent border-none cursor-pointer rounded-md overflow-hidden"
                                    />
                                    <span className="text-[10px] font-mono text-gray-500 uppercase">{subtitleStyle.textColor}</span>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Back</label>
                                <div className="flex items-center space-x-3">
                                    <input 
                                        type="color" 
                                        value={subtitleStyle.bgColor.startsWith('rgba') ? '#000000' : subtitleStyle.bgColor} 
                                        onChange={(e) => setSubtitleStyle({...subtitleStyle, bgColor: e.target.value})}
                                        className="w-6 h-6 bg-transparent border-none cursor-pointer rounded-md overflow-hidden"
                                    />
                                    <span className="text-[10px] font-mono text-gray-500 uppercase">{subtitleStyle.bgColor}</span>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">B-roll: {brollDuration}s</label>
                                <input 
                                    type="range" 
                                    min="1" 
                                    max="10" 
                                    step="0.5"
                                    value={brollDuration} 
                                    onChange={(e) => setBrollDuration(parseFloat(e.target.value))}
                                    className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                />
                            </div>
                        </div>

                        {/* Timeline Visualization */}
                        <div className="w-full">
                            <div className="flex justify-between items-center mb-3">
                                <h4 className="text-[10px] uppercase tracking-widest text-gray-500 font-mono">Scene Timeline</h4>
                                <span className="text-[10px] font-mono text-indigo-500/50 uppercase tracking-widest">{brollImages.length} Markers</span>
                            </div>
                            <div className="relative h-4 bg-gray-950 rounded-full border border-gray-800 overflow-hidden">
                                {[...Array(10)].map((_, i) => (
                                    <div key={i} className="absolute top-0 h-full w-[1px] bg-gray-800/30" style={{ left: `${(i + 1) * 10}%` }} />
                                ))}
                                {brollImages.map((scene, idx) => {
                                    const left = `${Math.min((scene.timestamp / 60) * 100, 98)}%`;
                                    return (
                                        <div 
                                            key={idx}
                                            className="absolute top-0 h-full w-1 bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)] group cursor-help"
                                            style={{ left }}
                                        >
                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50">
                                                <div className="bg-gray-900 text-[10px] text-white px-2 py-1 rounded-md shadow-2xl border border-gray-800 whitespace-nowrap font-mono uppercase tracking-widest">
                                                    Scene {idx + 1}: {Math.floor(scene.timestamp)}s
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                <p className="mt-12 text-[10px] text-gray-500 uppercase tracking-[0.2em] font-mono max-w-lg text-center leading-relaxed">
                    Live preview synchronized with system clock. Verify temporal alignment before final export.
                </p>
            </div>
          )}

          {activeTab === 'script' && hasScript && (
            <div className="p-6">
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">Script</h3>
                        <div className="flex items-center space-x-4">
                            {isEditingScript ? (
                                <button 
                                    onClick={handleSaveScript}
                                    className="flex items-center space-x-1.5 px-3 py-1 bg-indigo-600 text-white text-[10px] font-mono uppercase tracking-widest rounded hover:bg-indigo-500 transition-colors"
                                >
                                    <CheckIcon className="w-3.5 h-3.5" />
                                    <span>Save</span>
                                </button>
                            ) : (
                                <button 
                                    onClick={() => setIsEditingScript(true)}
                                    className="flex items-center space-x-1.5 text-gray-500 hover:text-white transition-colors"
                                >
                                    <EditIcon className="w-3.5 h-3.5" />
                                    <span className="text-[10px] font-mono uppercase tracking-widest">Edit</span>
                                </button>
                            )}
                            <button onClick={() => handleCopy(script, 'Script')} className="flex items-center space-x-1.5 text-gray-500 hover:text-white transition-colors">
                                <CopyIcon className="w-3.5 h-3.5" />
                                <span className="text-[10px] font-mono uppercase tracking-widest">{copyStatus === 'idle' ? 'Copy' : 'Copied!'}</span>
                            </button>
                            <button onClick={handleDownloadScript} className="flex items-center space-x-1.5 text-gray-500 hover:text-white transition-colors">
                                <DownloadIcon className="w-3.5 h-3.5" />
                                <span className="text-[10px] font-mono uppercase tracking-widest">Download</span>
                            </button>
                        </div>
                    </div>
                    {isEditingScript ? (
                        <textarea
                            value={editableScript}
                            onChange={(e) => setEditableScript(e.target.value)}
                            className="w-full p-6 text-sm text-gray-300 bg-gray-950/50 border border-indigo-500/30 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500/50 h-96 font-sans resize-none leading-relaxed"
                        />
                    ) : (
                        <div className="p-6 bg-gray-950/50 rounded-xl max-h-96 overflow-y-auto text-gray-400 text-sm leading-relaxed whitespace-pre-wrap border border-gray-800/50 selection:bg-indigo-500/30">
                            {script}
                        </div>
                    )}
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-6 border-t border-gray-800/50">
                    <p className="text-[10px] text-gray-500 uppercase tracking-widest font-mono max-w-sm">
                        Note: Script changes propagate to voiceover and video generation.
                    </p>
                    <button 
                        onClick={() => handleTranslate('script')}
                        disabled={isTranslating}
                        className="flex items-center space-x-2 px-4 py-2 bg-gray-800/50 text-gray-400 text-[10px] font-mono uppercase tracking-widest rounded-lg hover:bg-gray-800 hover:text-white transition-all disabled:opacity-50 border border-gray-700/50"
                    >
                        <RefreshIcon className={`w-3.5 h-3.5 ${isTranslating ? 'animate-spin' : ''}`} />
                        <span>Translate Script</span>
                    </button>
                </div>
            </div>
          )}

          {activeTab === 'broll' && hasBroll && (
            <div className="p-6">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">Generated B-roll</h3>
                    <button 
                        onClick={handleRegenerateAll}
                        disabled={isRegeneratingAll || regeneratingIndex !== null}
                        className="flex items-center space-x-2 px-4 py-2 bg-gray-800/50 text-gray-400 text-[10px] font-mono uppercase tracking-widest rounded-lg hover:bg-gray-800 hover:text-white transition-all disabled:opacity-50 border border-gray-700/50"
                    >
                        <RefreshIcon className={`w-3.5 h-3.5 ${isRegeneratingAll ? 'animate-spin' : ''}`} />
                        <span>{isRegeneratingAll ? 'Regenerating...' : 'Regenerate All'}</span>
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
                    {brollImages.map((scene, idx) => (
                        <div key={idx} className="relative group aspect-[9/16] bg-gray-950 rounded-xl overflow-hidden border border-gray-800/50 shadow-lg">
                            {scene.imageData ? (
                                <>
                                    <img 
                                        src={`data:image/png;base64,${scene.imageData}`} 
                                        alt={`B-roll ${idx + 1}`} 
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                        referrerPolicy="no-referrer"
                                    />
                                    <div className="absolute top-3 left-3 px-2 py-1 bg-black/80 backdrop-blur-md rounded-md text-[10px] font-mono text-indigo-400 border border-indigo-500/30">
                                        {Math.floor(scene.timestamp / 60)}:{(scene.timestamp % 60).toString().padStart(2, '0')}
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300 flex flex-col items-center justify-end p-4">
                                        <p className="text-[10px] text-gray-300 text-center line-clamp-4 mb-4 font-sans leading-relaxed">{scene.prompt}</p>
                                        <div className="flex space-x-3 mb-2">
                                            <button 
                                                onClick={() => handleDownloadImage(scene.imageData!, idx)}
                                                className="p-2 bg-white/10 hover:bg-indigo-500 rounded-full text-white transition-all border border-white/10"
                                                title="Download"
                                            >
                                                <DownloadIcon className="w-4 h-4" />
                                            </button>
                                            <button 
                                                onClick={() => handleRegenerateImage(idx)}
                                                disabled={regeneratingIndex !== null}
                                                className="p-2 bg-white/10 hover:bg-indigo-500 rounded-full text-white transition-all border border-white/10 disabled:opacity-50"
                                                title="Regenerate this image"
                                            >
                                                <RefreshIcon className={`w-4 h-4 ${regeneratingIndex === idx ? 'animate-spin' : ''}`} />
                                            </button>
                                            <button 
                                                onClick={() => handleEditBroll(idx)}
                                                className="p-2 bg-white/10 hover:bg-indigo-500 rounded-full text-white transition-all border border-white/10"
                                                title="Edit scene details"
                                            >
                                                <EditIcon className="w-4 h-4" />
                                            </button>
                                            <button 
                                                onClick={() => onDeleteBroll(idx)}
                                                className="p-2 bg-white/10 hover:bg-red-500 rounded-full text-white transition-all border border-white/10"
                                                title="Delete scene"
                                            >
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gray-900/50">
                                    <RefreshIcon className="w-6 h-6 text-indigo-500/30 animate-spin" />
                                </div>
                            )}
                        </div>
                    ))}
                    
                    {/* Add Scene Card */}
                    {isAddingBroll ? (
                        <div className="relative aspect-[9/16] bg-gray-900 rounded-xl border border-indigo-500/30 p-4 flex flex-col space-y-4">
                            <h4 className="text-[10px] font-mono uppercase tracking-widest text-indigo-400">Add Scene</h4>
                            <div className="space-y-2">
                                <label className="block text-[8px] uppercase tracking-widest text-gray-500 font-mono">Timestamp (s)</label>
                                <input 
                                    type="number" 
                                    value={newBrollTimestamp}
                                    onChange={(e) => setNewBrollTimestamp(parseFloat(e.target.value))}
                                    className="w-full bg-gray-950 border border-gray-800 rounded px-2 py-1 text-[10px] text-gray-300 font-mono"
                                />
                            </div>
                            <div className="flex-grow space-y-2">
                                <label className="block text-[8px] uppercase tracking-widest text-gray-500 font-mono">Prompt</label>
                                <textarea 
                                    value={newBrollPrompt}
                                    onChange={(e) => setNewBrollPrompt(e.target.value)}
                                    className="w-full h-32 bg-gray-950 border border-gray-800 rounded px-2 py-1 text-[10px] text-gray-300 font-sans resize-none"
                                    placeholder="Describe the scene..."
                                />
                            </div>
                            <div className="flex space-x-2">
                                <button 
                                    onClick={() => setIsAddingBroll(false)}
                                    className="flex-1 py-2 bg-gray-800 text-[10px] font-mono uppercase tracking-widest text-gray-400 rounded hover:bg-gray-700"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleAddBrollSubmit}
                                    className="flex-1 py-2 bg-indigo-600 text-[10px] font-mono uppercase tracking-widest text-white rounded hover:bg-indigo-500"
                                >
                                    Add
                                </button>
                            </div>
                        </div>
                    ) : (
                        <button 
                            onClick={() => setIsAddingBroll(true)}
                            className="relative aspect-[9/16] bg-gray-900/30 rounded-xl border border-dashed border-gray-800 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all flex flex-col items-center justify-center space-y-3 group"
                        >
                            <div className="p-3 bg-gray-800 rounded-full group-hover:bg-indigo-500/20 transition-colors">
                                <PlusIcon className="w-6 h-6 text-gray-500 group-hover:text-indigo-400" />
                            </div>
                            <span className="text-[10px] font-mono uppercase tracking-widest text-gray-500 group-hover:text-indigo-400">Add Scene</span>
                        </button>
                    )}
                </div>

                {/* Edit Scene Modal */}
                {editingSceneIndex !== null && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
                        <div className="w-full max-w-md bg-[#18181b] border border-gray-800 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
                            <div className="px-6 py-4 border-b border-gray-800 flex justify-between items-center bg-gray-900/50">
                                <h3 className="text-xs font-bold text-white uppercase tracking-[0.2em] font-mono">Edit Scene {editingSceneIndex + 1}</h3>
                                <button onClick={() => setEditingSceneIndex(null)} className="text-gray-500 hover:text-white transition-colors">
                                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                </button>
                            </div>
                            <div className="p-6 space-y-6">
                                <div className="space-y-2">
                                    <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Timestamp (seconds)</label>
                                    <input 
                                        type="number" 
                                        step="0.1"
                                        value={newBrollTimestamp}
                                        onChange={(e) => setNewBrollTimestamp(parseFloat(e.target.value))}
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-300 font-mono focus:ring-1 focus:ring-indigo-500/50 outline-none"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-mono">Prompt / Description</label>
                                    <textarea 
                                        value={newBrollPrompt}
                                        onChange={(e) => setNewBrollPrompt(e.target.value)}
                                        className="w-full h-40 bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-300 font-sans focus:ring-1 focus:ring-indigo-500/50 outline-none resize-none leading-relaxed"
                                        placeholder="Describe what this B-roll should show..."
                                    />
                                </div>
                            </div>
                            <div className="px-6 py-4 bg-gray-900/50 border-t border-gray-800 flex space-x-3">
                                <button 
                                    onClick={() => setEditingSceneIndex(null)}
                                    className="flex-1 py-3 bg-gray-800 text-[10px] font-mono uppercase tracking-widest text-gray-400 rounded-xl hover:bg-gray-700 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleUpdateBrollSubmit}
                                    className="flex-1 py-3 bg-indigo-600 text-[10px] font-mono uppercase tracking-widest text-white rounded-xl hover:bg-indigo-500 transition-colors shadow-lg shadow-indigo-500/20"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
          )}

          {activeTab === 'voiceover' && hasVoiceover && (
            <div className="p-12 flex flex-col items-center">
                <div className="w-full flex justify-between items-center mb-10">
                    <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">Generated Voiceover</h3>
                    <button 
                        onClick={handleRegenerateVoiceover}
                        disabled={isRegeneratingVoiceover}
                        className="flex items-center space-x-2 px-3 py-1.5 bg-gray-800 text-gray-300 text-[10px] font-mono uppercase tracking-widest rounded hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                        <RefreshIcon className={`w-3.5 h-3.5 ${isRegeneratingVoiceover ? 'animate-spin' : ''}`} />
                        <span>{isRegeneratingVoiceover ? 'Regenerating...' : 'Regenerate'}</span>
                    </button>
                </div>
                <div className="w-full max-w-md p-6 bg-gray-900/50 rounded-2xl border border-gray-800 flex flex-col items-center">
                    <audio 
                        src={voiceoverAudio.startsWith('data:') ? voiceoverAudio : `data:audio/mpeg;base64,${voiceoverAudio}`} 
                        className="w-full mb-8" 
                        controls 
                    />
                    <button 
                        onClick={handleDownloadVoiceover}
                        className="flex items-center space-x-2 px-8 py-3 bg-indigo-600 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-500/20"
                    >
                        <DownloadIcon className="w-4 h-4" />
                        <span>Download Audio</span>
                    </button>
                </div>
            </div>
          )}

          {activeTab === 'video' && hasVideo && (
            <div className="p-12 flex flex-col items-center">
                <div className="w-full flex justify-between items-center mb-10">
                    <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em] font-mono">AI Generated Video</h3>
                    <button 
                        onClick={handleRegenerateVideo}
                        disabled={isRegeneratingVideo}
                        className="flex items-center space-x-2 px-3 py-1.5 bg-gray-800 text-gray-300 text-[10px] font-mono uppercase tracking-widest rounded hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                        <RefreshIcon className={`w-3.5 h-3.5 ${isRegeneratingVideo ? 'animate-spin' : ''}`} />
                        <span>{isRegeneratingVideo ? 'Regenerating...' : 'Regenerate'}</span>
                    </button>
                </div>
                <div className="w-full max-w-md p-6 bg-gray-900/50 rounded-2xl border border-gray-800 flex flex-col items-center">
                    <video 
                        src={generatedVideo} 
                        className="w-full rounded-xl shadow-2xl mb-8 border border-gray-800" 
                        controls 
                    />
                    <button 
                        onClick={handleDownloadVideo}
                        className="flex items-center space-x-2 px-8 py-3 bg-indigo-600 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-500/20"
                    >
                        <DownloadIcon className="w-4 h-4" />
                        <span>Download Video</span>
                    </button>
                </div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <button 
          onClick={handleDownloadAll} 
          disabled={isDownloadingAll}
          className="px-6 py-2 flex items-center space-x-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors disabled:bg-gray-700 disabled:cursor-not-allowed"
        >
          <DownloadIcon className="w-5 h-5" />
          <span>{isDownloadingAll ? 'Preparing ZIP...' : 'Download All (.zip)'}</span>
        </button>
        <button onClick={onReset} className="px-6 py-2 flex items-center space-x-2 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 transition-colors">
          <RefreshIcon className="w-5 h-5" />
          <span>Generate Another</span>
        </button>
      </div>
    </div>
  );
};

export default SubtitleDisplay;
