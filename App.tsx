
import React, { useState, useCallback } from 'react';
import FileUpload from './components/FileUpload';
import SubtitleDisplay from './components/SubtitleDisplay';
import Loader from './components/Loader';
import { generateSubtitles, generateScript, generateBrollImages, generateVoiceover, generateSingleBrollImage, generateVideo, type BrollScene } from './services/geminiService';
import { Header } from './components/Header';
import { fileToBase64 } from './utils/fileUtils';
import { Toaster, toast } from 'sonner';

type AppState = 'idle' | 'loading' | 'success' | 'error';

export interface Features {
  script: boolean;
  srt: boolean;
  broll: boolean;
  brollStyle: string;
  voiceover: boolean;
  voiceName: string;
  targetLanguage: string;
  video: boolean;
}

export interface HistoryItem {
  id: number;
  date: string;
  fileName: string;
  subtitles: string;
  script: string;
  brollImages: BrollScene[];
  voiceoverAudio?: string;
  generatedVideo?: string;
}

const App: React.FC = () => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [subtitles, setSubtitles] = useState<string>('');
  const [script, setScript] = useState<string>('');
  const [brollImages, setBrollImages] = useState<BrollScene[]>([]);
  const [voiceoverAudio, setVoiceoverAudio] = useState<string>('');
  const [generatedVideo, setGeneratedVideo] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [appState, setAppState] = useState<AppState>('idle');
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('srt_maker_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [features, setFeatures] = useState<Features>({
    script: false,
    srt: false,
    broll: false,
    brollStyle: 'cinematic',
    voiceover: false,
    voiceName: 'Zephyr',
    targetLanguage: 'mixed-gujarati-english',
    video: false,
  });


  const handleFileSelect = (file: File) => {
    setVideoFile(file);
    // Reset features when a new file is selected
    setFeatures({ script: false, srt: false, broll: false, brollStyle: 'cinematic', voiceover: false, voiceName: 'Zephyr', targetLanguage: 'mixed-gujarati-english', video: false });
  };

  const handleSubmit = useCallback(async () => {
    if (!videoFile) {
      setError('Please select a video file first.');
      setAppState('error');
      return;
    }
    if (!features.script && !features.srt && !features.broll) {
      setError('Please select at least one asset to generate.');
      setAppState('error');
      return;
    }

    setAppState('loading');
    setError('');
    setSubtitles('');
    setScript('');
    setBrollImages([]);
    setGeneratedVideo('');
    setProgress(0);

    try {
      // Check for API key if video generation is selected
      if (features.video && window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
          toast.info("Please select a paid API key for video generation.");
          await window.aistudio.openSelectKey();
          // After opening the dialog, we assume the user will select a key and proceed.
          // The instructions say: "assume the key selection was successful after triggering openSelectKey() and proceed to the app."
        }
      }

      const videoBase64 = await fileToBase64(videoFile);
      const mimeType = videoFile.type;
      
      let currentScript = '';
      let generatedSrt = '';
      let images: BrollScene[] = [];
      let audio = '';
      let video = '';
      
      const totalSteps = (features.script || features.broll || features.video ? 1 : 0) + 
                         (features.srt ? 1 : 0) + 
                         (features.broll ? 1 : 0) + 
                         (features.voiceover ? 1 : 0) +
                         (features.video ? 1 : 0);
      let completedSteps = 0;

      const updateProgress = (message: string) => {
        setLoadingMessage(message);
        const percent = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;
        setProgress(percent);
      };

      if (features.script || features.broll || features.video) {
        updateProgress('Generating script...');
        currentScript = await generateScript(videoBase64, mimeType, features.targetLanguage);
        setScript(currentScript);
        completedSteps++;
      }

      if (features.srt) {
        updateProgress('Generating subtitles...');
        generatedSrt = await generateSubtitles(videoBase64, mimeType, features.targetLanguage);
        setSubtitles(generatedSrt);
        completedSteps++;
      }

      if (features.broll) {
        updateProgress('Generating B-roll images...');
        images = await generateBrollImages(currentScript, features.brollStyle);
        setBrollImages(images);
        completedSteps++;
      }

      if (features.voiceover) {
        updateProgress('Generating voiceover...');
        audio = await generateVoiceover(currentScript || script, features.voiceName);
        setVoiceoverAudio(audio);
        completedSteps++;
      }

      if (features.video) {
        updateProgress('Generating AI Video (this may take a few minutes)...');
        video = await generateVideo(currentScript || script);
        setGeneratedVideo(video);
        completedSteps++;
      }
      
      setProgress(100);
      setAppState('success');

      // Save to history
      const historyItem = {
        id: Date.now(),
        date: new Date().toISOString(),
        fileName: videoFile.name,
        subtitles: generatedSrt || subtitles,
        script: currentScript || script,
        brollImages: images || brollImages,
        voiceoverAudio: audio || voiceoverAudio,
        generatedVideo: video || generatedVideo
      };
      setHistory(prev => {
        const updated = [historyItem, ...prev].slice(0, 10);
        localStorage.setItem('srt_maker_history', JSON.stringify(updated));
        return updated;
      });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred during generation.');
      setAppState('error');
    }
  }, [videoFile, features, script, subtitles, brollImages, voiceoverAudio, generatedVideo]);

  const handleReset = () => {
    setVideoFile(null);
    setSubtitles('');
    setScript('');
    setBrollImages([]);
    setVoiceoverAudio('');
    setGeneratedVideo('');
    setError('');
    setAppState('idle');
    setLoadingMessage('');
    setFeatures({ script: false, srt: false, broll: false, brollStyle: 'cinematic', voiceover: false, voiceName: 'Zephyr', targetLanguage: 'mixed-gujarati-english', video: false });
  };

  const handleRegenerateBroll = async (index: number) => {
    try {
      const newImageData = await generateSingleBrollImage(script, features.brollStyle, brollImages[index].prompt);
      setBrollImages(prev => {
        const updated = [...prev];
        updated[index] = { ...updated[index], imageData: newImageData };
        return updated;
      });
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleRegenerateAllBroll = async () => {
    try {
      const images = await generateBrollImages(script, features.brollStyle);
      setBrollImages(images);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleRegenerateVoiceover = async () => {
    try {
      const audio = await generateVoiceover(script, features.voiceName);
      setVoiceoverAudio(audio);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleRegenerateVideo = async () => {
    try {
      const video = await generateVideo(script);
      setGeneratedVideo(video);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };
  
  const handleDeleteBroll = (index: number) => {
    setBrollImages(prev => prev.filter((_, i) => i !== index));
    toast.success('B-roll scene removed');
  };

  const handleAddBroll = async (scene: BrollScene) => {
    // Add with empty image first
    setBrollImages(prev => [...prev, scene].sort((a, b) => a.timestamp - b.timestamp));
    toast.success('B-roll scene added. Generating image...');
    
    try {
      const imageData = await generateSingleBrollImage(script, features.brollStyle, scene.prompt);
      setBrollImages(prev => {
        return prev.map(s => s.timestamp === scene.timestamp && s.prompt === scene.prompt ? { ...s, imageData } : s);
      });
      toast.success('B-roll image generated!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate image for new scene.');
    }
  };

  const handleUpdateBroll = async (index: number, updatedScene: BrollScene) => {
    const oldScene = brollImages[index];
    const needsRegen = oldScene.prompt !== updatedScene.prompt;
    
    setBrollImages(prev => {
      const updated = [...prev];
      updated[index] = updatedScene;
      return updated.sort((a, b) => a.timestamp - b.timestamp);
    });
    
    if (needsRegen) {
      toast.info('Prompt changed. Regenerating image...');
      try {
        const imageData = await generateSingleBrollImage(script, features.brollStyle, updatedScene.prompt);
        setBrollImages(prev => {
          const updated = [...prev];
          // Find the new index as it might have moved due to sort
          const newIdx = updated.findIndex(s => s.timestamp === updatedScene.timestamp && s.prompt === updatedScene.prompt);
          if (newIdx !== -1) updated[newIdx] = { ...updated[newIdx], imageData };
          return updated;
        });
        toast.success('B-roll image updated!');
      } catch (err) {
        console.error(err);
        toast.error('Failed to regenerate image.');
      }
    } else {
      toast.success('B-roll scene updated');
    }
  };

  const loadFromHistory = (item: HistoryItem) => {
    setSubtitles(item.subtitles);
    setScript(item.script);
    setBrollImages(item.brollImages);
    setVoiceoverAudio(item.voiceoverAudio || '');
    setGeneratedVideo(item.generatedVideo || '');
    setAppState('success');
    toast.success(`Loaded project: ${item.fileName}`);
  };

  const handleClearHistory = () => {
    setHistory([]);
    localStorage.removeItem('srt_maker_history');
    toast.success('History cleared');
  };

  const handleDeleteHistoryItem = (id: number) => {
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('srt_maker_history', JSON.stringify(updated));
      return updated;
    });
    toast.success('Project removed from history');
  };

  const renderContent = () => {
    switch (appState) {
      case 'loading':
        return <Loader message={loadingMessage} progress={progress} />;
      case 'success':
        return (
          <SubtitleDisplay 
            subtitles={subtitles} 
            script={script} 
            brollImages={brollImages} 
            voiceoverAudio={voiceoverAudio} 
            generatedVideo={generatedVideo}
            videoFile={videoFile} 
            onReset={handleReset}
            onUpdateSubtitles={setSubtitles}
            onUpdateScript={setScript}
            onRegenerateBroll={handleRegenerateBroll}
            onRegenerateAllBroll={handleRegenerateAllBroll}
            onRegenerateVoiceover={handleRegenerateVoiceover}
            onRegenerateVideo={handleRegenerateVideo}
            onDeleteBroll={handleDeleteBroll}
            onAddBroll={handleAddBroll}
            onUpdateBroll={handleUpdateBroll}
          />
        );
      case 'error':
        return (
          <div className="text-center p-8 bg-red-900/20 border border-red-500 rounded-lg">
            <h3 className="text-xl font-bold text-red-400 mb-2">Generation Failed</h3>
            <p className="text-red-300 mb-6">{error}</p>
            <button
              onClick={handleReset}
              className="px-6 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        );
      case 'idle':
      default:
        return (
          <FileUpload 
            onFileSelect={handleFileSelect} 
            onSubmit={handleSubmit} 
            selectedFile={videoFile} 
            features={features} 
            onFeaturesChange={setFeatures}
            history={history}
            onLoadHistory={loadFromHistory}
            onClearHistory={handleClearHistory}
            onDeleteHistoryItem={handleDeleteHistoryItem}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col items-center p-4 sm:p-6 lg:p-8 selection:bg-indigo-500/30">
      <Toaster richColors position="top-center" />
      <Header />
      <main className="w-full max-w-5xl flex-grow flex flex-col items-center justify-center mt-12 relative">
        {/* Subtle decorative elements */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-indigo-500/10 blur-[120px] rounded-full -z-10 pointer-events-none" />
        
        <div className="w-full">
          {renderContent()}
        </div>
      </main>
      <footer className="w-full max-w-5xl border-t border-gray-800/50 py-8 flex flex-col sm:flex-row justify-between items-center text-[10px] uppercase tracking-widest text-gray-500 font-mono mt-16">
        <p>© 2026 SRT MAKER PRO</p>
        <div className="flex space-x-6 mt-4 sm:mt-0">
          <p>ENGINE: GEMINI 2.0 FLASH</p>
          <p>STATUS: OPERATIONAL</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
