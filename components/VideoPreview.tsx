
import React, { useState, useEffect, useRef } from 'react';
import { parseSRT } from '../utils/srtUtils';
import type { SubtitleStyle } from './SubtitleDisplay';
import type { BrollScene } from '../services/geminiService';
import { motion, AnimatePresence } from 'motion/react';

interface VideoPreviewProps {
  videoFile?: File;
  generatedVideo?: string;
  srt: string;
  style: SubtitleStyle;
  voiceoverAudio?: string;
  isVoiceoverEnabled?: boolean;
  brollImages?: BrollScene[];
  isBrollOverlayEnabled?: boolean;
  brollDuration?: number;
  playbackRate?: number;
  isTheaterMode?: boolean;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({ 
  videoFile, 
  generatedVideo,
  srt, 
  style, 
  voiceoverAudio,
  isVoiceoverEnabled = false,
  brollImages = [],
  isBrollOverlayEnabled = false,
  brollDuration = 3,
  playbackRate = 1,
  isTheaterMode = false
}) => {
  const videoUrl = React.useMemo(() => {
    if (generatedVideo) {
      return generatedVideo.startsWith('data:') ? generatedVideo : `data:video/mp4;base64,${generatedVideo}`;
    }
    if (videoFile) {
      return URL.createObjectURL(videoFile);
    }
    return '';
  }, [videoFile, generatedVideo]);

  const voiceoverUrl = React.useMemo(() => {
    if (!voiceoverAudio) return null;
    return voiceoverAudio.startsWith('data:') ? voiceoverAudio : `data:audio/mpeg;base64,${voiceoverAudio}`;
  }, [voiceoverAudio]);

  const subtitles = React.useMemo(() => parseSRT(srt), [srt]);
  const [currentSubtitle, setCurrentSubtitle] = useState<string>('');
  const [currentBroll, setCurrentBroll] = useState<BrollScene | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    return () => {
      if (videoUrl && videoUrl.startsWith('blob:')) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  // Sync audio with video
  useEffect(() => {
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video || !audio || !isVoiceoverEnabled) return;

    const handlePlay = () => audio.play();
    const handlePause = () => audio.pause();
    const handleSeeking = () => {
      audio.currentTime = video.currentTime;
    };
    const handleRateChange = () => {
      audio.playbackRate = video.playbackRate;
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeking', handleSeeking);
    video.addEventListener('ratechange', handleRateChange);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeking', handleSeeking);
      video.removeEventListener('ratechange', handleRateChange);
    };
  }, [isVoiceoverEnabled]);

  // Handle playback rate
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const currentTime = videoRef.current.currentTime;
      
      // Sync audio if it drifts
      if (audioRef.current && isVoiceoverEnabled && !audioRef.current.paused) {
        if (Math.abs(audioRef.current.currentTime - currentTime) > 0.3) {
          audioRef.current.currentTime = currentTime;
        }
      }

      // Handle Subtitles
      const activeSubtitle = subtitles.find(
        (s) => currentTime >= s.startTime && currentTime <= s.endTime
      );
      setCurrentSubtitle(activeSubtitle ? activeSubtitle.text : '');

      // Handle B-roll Overlay
      if (isBrollOverlayEnabled && brollImages.length > 0) {
        // Find the scene that should be active at this time
        const activeScene = brollImages.find(scene => 
          currentTime >= scene.timestamp && currentTime <= scene.timestamp + brollDuration
        );
        setCurrentBroll(activeScene || null);
      } else {
        setCurrentBroll(null);
      }
    }
  };

  const handleFullScreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className={`relative w-full transition-all duration-700 ease-in-out bg-black rounded-lg overflow-hidden shadow-2xl group ${isTheaterMode ? 'max-w-none aspect-video' : 'max-w-2xl'}`}>
      <video
        ref={videoRef}
        src={videoUrl}
        className="w-full h-full object-contain"
        controls
        onTimeUpdate={handleTimeUpdate}
        muted={isVoiceoverEnabled}
      />
      <button 
        onClick={handleFullScreen}
        className="absolute top-4 right-4 p-2 bg-black/50 hover:bg-black/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-50"
        title="Full Screen"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2">
          <path d="M15 3h6v6M9 21H3v-6M21 15v6h-6M3 9V3h6" />
        </svg>
      </button>
      {voiceoverUrl && isVoiceoverEnabled && (
        <audio ref={audioRef} src={voiceoverUrl} />
      )}
      
      <AnimatePresence mode="wait">
        {isBrollOverlayEnabled && currentBroll && currentBroll.imageData && (
          <motion.div 
            key={currentBroll.timestamp}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 z-10 bg-black pointer-events-none"
          >
            <img 
              src={currentBroll.imageData.startsWith('data:') ? currentBroll.imageData : `data:image/png;base64,${currentBroll.imageData}`} 
              alt="B-roll Overlay" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-black/20" />
          </motion.div>
        )}
      </AnimatePresence>

      {currentSubtitle && (
        <div className={`absolute left-0 right-0 flex justify-center px-4 pointer-events-none ${style.position === 'top' ? 'top-12' : 'bottom-12'}`}>
          <div 
            className="px-4 py-2 rounded-md text-center shadow-lg border border-white/20"
            style={{ 
                fontSize: `${style.fontSize}px`, 
                color: style.textColor, 
                backgroundColor: style.bgColor,
                fontWeight: 'bold'
            }}
          >
            {currentSubtitle}
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoPreview;
