
export interface SubtitleEntry {
  id: number;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  text: string;
}

export const parseSRT = (srt: string): SubtitleEntry[] => {
  const entries: SubtitleEntry[] = [];
  const blocks = srt.trim().split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.split('\n');
    if (lines.length < 3) continue;

    const id = parseInt(lines[0].trim());
    const timeMatch = lines[1].match(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/);
    
    if (timeMatch) {
      const startTime = timeToSeconds(timeMatch[1]);
      const endTime = timeToSeconds(timeMatch[2]);
      const text = lines.slice(2).join('\n').trim();

      entries.push({ id, startTime, endTime, text });
    }
  }

  return entries;
};

const timeToSeconds = (timeStr: string): number => {
  const [time, ms] = timeStr.split(',');
  const [hours, minutes, seconds] = time.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds + parseInt(ms) / 1000;
};

export const secondsToTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
};

export const serializeSRT = (entries: SubtitleEntry[]): string => {
  return entries.map(entry => {
    return `${entry.id}\n${secondsToTime(entry.startTime)} --> ${secondsToTime(entry.endTime)}\n${entry.text}`;
  }).join('\n\n');
};

export const nudgeSRT = (srt: string, offsetMs: number): string => {
  const entries = parseSRT(srt);
  const offsetSecs = offsetMs / 1000;
  
  const nudgedEntries = entries.map(entry => ({
    ...entry,
    startTime: Math.max(0, entry.startTime + offsetSecs),
    endTime: Math.max(0, entry.endTime + offsetSecs)
  }));
  
  return serializeSRT(nudgedEntries);
};
