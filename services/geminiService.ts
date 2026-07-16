
import { GoogleGenAI, Type, Modality } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

const getAPIKey = (): string => {
    return process.env.GEMINI_API_KEY || process.env.API_KEY || (typeof window !== 'undefined' ? (window as unknown as { GEMINI_API_KEY?: string }).GEMINI_API_KEY : '') || '';
};

const getAI = (): GoogleGenAI => {
    if (!aiInstance) {
        const key = getAPIKey();
        if (!key) {
            throw new Error("Gemini API key is not configured. Please set your GEMINI_API_KEY or select a key in Settings.");
        }
        aiInstance = new GoogleGenAI({ apiKey: key });
    }
    return aiInstance;
};

// ... (existing instructions)

export const generateVoiceover = async (text: string, voiceName: string = 'Zephyr'): Promise<string> => {
    try {
        const response = await getAI().models.generateContent({
            model: "gemini-3.1-flash-tts-preview",
            contents: [{ parts: [{ text: `Read this script naturally: ${text}` }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName },
                    },
                },
            },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
            throw new Error("The API returned no audio data.");
        }
        return base64Audio;
    } catch (error) {
        console.error("Error generating voiceover:", error);
        throw new Error("Failed to generate voiceover. Please check the console for details.", { cause: error });
    }
};

const getScriptSystemInstruction = (targetLanguage: string) => {
    const languageInstruction = targetLanguage === 'mixed-gujarati-english' 
        ? `1.  **Language:** Transcribe the video's audio accurately in a mix of Gujarati and English, reflecting the spoken content.
2.  **English Words:** Keep all English words exactly as they are spelled in English (e.g., Mother, Baby, Brain development). Do not transliterate them into Gujarati script.
3.  **Gujarati Words:** All other words must be written in Gujarati script (Unicode).`
        : `1.  **Language:** Transcribe the video's audio accurately into ${targetLanguage}. Ensure the translation is natural and culturally appropriate.`;

    return `You are an expert audio transcriber. Your task is to accurately transcribe the audio from the provided video file into a single block of text.

Follow these rules strictly:
${languageInstruction}
4.  **Formatting:** Format the output as a clean, readable script. Do not include timestamps or speaker labels.
5.  **Output:** Provide ONLY the transcribed text. Do not include any extra notes, explanations, or markdown formatting.`;
};

export const generateScript = async (videoBase64: string, mimeType: string, targetLanguage: string = 'mixed-gujarati-english'): Promise<string> => {
    try {
        const response = await getAI().models.generateContent({
            model: 'gemini-3.5-flash',
            contents: {
                parts: [{
                    inlineData: {
                        data: videoBase64,
                        mimeType: mimeType
                    }
                }]
            },
            config: {
                systemInstruction: getScriptSystemInstruction(targetLanguage),
            },
        });
        
        const text = response.text;
        if (!text) {
            throw new Error("The API returned an empty response for script generation.");
        }
        return text.trim();
    } catch (error) {
        console.error("Error calling Gemini API for script:", error);
        throw new Error("Failed to generate script. Please check the console for more details.", { cause: error });
    }
};

const getSrtSystemInstruction = (targetLanguage: string) => {
    const languageInstruction = targetLanguage === 'mixed-gujarati-english'
        ? `1.  **Language:** Transcribe the video's audio accurately in a mix of Gujarati and English.
2.  **English Words:** Keep all English words exactly as they are spelled in English (e.g., Mother, Baby, Brain development). Do not transliterate them into Gujarati script.
3.  **Gujarati Words:** All other words must be written in Gujarati script (Unicode).`
        : `1.  **Language:** Transcribe the video's audio accurately into ${targetLanguage}. Ensure the translation is natural and culturally appropriate.`;

    return `You are an expert subtitle generator. Your task is to generate very short subtitles in proper .srt format from the audio of the provided video file.

Follow these rules strictly:
${languageInstruction}
4.  **Line Length:** Each subtitle line must be short, containing a maximum of 3 to 5 words.
5.  **Line Breaks:** Break longer sentences into multiple short lines based on natural pauses or meaning.
6.  **SRT Formatting:** Adhere strictly to the SRT format. Each entry must have a sequential number, a timestamp, and the subtitle text on a new line.
    Example:
    1
    00:00:01,000 --> 00:00:03,000
    Hello world

7.  **Timestamps:**
    *   Each subtitle line must have its own unique timestamp range.
    *   Timestamps must be continuous and not overlap.
    *   Estimate timestamps based on typical speech patterns, with each short phrase lasting approximately 1.5 to 2.5 seconds.
8.  **Output:** Provide ONLY the subtitles in valid .srt format. Do not include any extra notes, explanations, translations, or markdown formatting like \`\`\`srt. Your entire response should be the raw SRT content.`;
};

export const generateSubtitles = async (videoBase64: string, mimeType: string, targetLanguage: string = 'mixed-gujarati-english'): Promise<string> => {
    try {
        const response = await getAI().models.generateContent({
            model: 'gemini-3.5-flash',
            contents: {
                parts: [{
                    inlineData: {
                        data: videoBase64,
                        mimeType: mimeType
                    }
                }]
            },
            config: {
                systemInstruction: getSrtSystemInstruction(targetLanguage),
            },
        });
        
        const text = response.text;
        if (!text) {
            throw new Error("The API returned an empty response.");
        }
        return text.trim();
    } catch (error) {
        console.error("Error calling Gemini API for subtitles:", error);
        throw new Error("Failed to generate subtitles. Please check the console for more details.", { cause: error });
    }
};

export interface BrollScene {
    prompt: string;
    timestamp: number; // in seconds
    imageData?: string;
}

export const generateBrollImages = async (script: string, style: string = 'cinematic'): Promise<BrollScene[]> => {
    try {
        // Step 1: Generate image prompts and suggested timestamps
        const promptGenResponse = await getAI().models.generateContent({
            model: 'gemini-3.5-flash',
            contents: `You are a visual director. Based on the following script, generate 6 visually compelling image prompts for B-roll cutaways.
            For each prompt, also suggest a timestamp (in seconds) where this visual would be most relevant in a video.
            
            **Requirements:**
            1.  **Style:** ${style}
            2.  **Cinematic:** Describe high-quality, cinematic scenes.
            3.  **Relevance:** Captures key visual themes of the script.
            4.  **Format:** Each prompt MUST end with ", 9:16 aspect ratio".
            
            **Script:**
            "${script.slice(0, 4000)}"
            
            **Output:**
            Provide a JSON array of objects, each with "prompt" (string) and "timestamp" (number).`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            prompt: { type: Type.STRING },
                            timestamp: { type: Type.NUMBER }
                        },
                        required: ["prompt", "timestamp"]
                    }
                }
            }
        });

        const promptsText = promptGenResponse.text.trim();
        const scenes: BrollScene[] = JSON.parse(promptsText);

        if (!Array.isArray(scenes) || scenes.length === 0) {
            throw new Error("Failed to generate valid image prompts.");
        }

        // Step 2: Generate images for each prompt in parallel
        const imagePromises = scenes.slice(0, 6).map(async (scene) => {
            const response = await getAI().models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ text: scene.prompt }] },
                config: {
                    imageConfig: {
                        aspectRatio: "9:16",
                    }
                }
            });
            
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    return { ...scene, imageData: part.inlineData.data };
                }
            }
            throw new Error(`Image generation failed for prompt: ${scene.prompt}`);
        });
        
        const completedScenes = await Promise.all(imagePromises);
        return completedScenes;

    } catch (error) {
        console.error("Error generating b-roll images:", error);
        throw new Error("Failed to generate b-roll images.", { cause: error });
    }
};

export const generateSingleBrollImage = async (script: string, style: string = 'cinematic', customPrompt?: string): Promise<string> => {
    try {
        let prompt = customPrompt;

        if (!prompt) {
            // Step 1: Generate 1 image prompt from the script
            const promptGenResponse = await getAI().models.generateContent({
                model: 'gemini-3.5-flash',
                contents: `You are a creative assistant. Based on the following script, generate a single visually compelling prompt for an AI image generator.
                
                The desired visual style is: "${style}".
                
                **Requirements:**
                1.  **Attention-Grabbing:** The prompt must create a dramatic, high-impact visual.
                2.  **Relevance:** It should capture a key moment or theme from the script.
                3.  **Format:** The prompt MUST end with ", 9:16 aspect ratio".
                
                **Script:**
                "${script.slice(0, 2000)}"
                
                **Output:**
                Provide ONLY the prompt string. Do not include any other text.`,
            });

            prompt = promptGenResponse.text.trim();
        }

        // Step 2: Generate the image
        const imageResponse = await getAI().models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: prompt }] },
            config: {
                imageConfig: {
                    aspectRatio: "9:16",
                }
            }
        });

        for (const part of imageResponse.candidates[0].content.parts) {
            if (part.inlineData) {
                return part.inlineData.data;
            }
        }
        throw new Error("Image generation failed.");

    } catch (error) {
        console.error("Error generating single b-roll image:", error);
        throw new Error("Failed to regenerate image.", { cause: error });
    }
};

export const generateVideo = async (script: string): Promise<string> => {
    try {
        // Step 1: Generate a video prompt from the script
        const promptGenResponse = await getAI().models.generateContent({
            model: 'gemini-3.5-flash',
            contents: `You are a creative assistant. Based on the following script, generate a single visually compelling prompt for an AI video generator.
            
            **Requirements:**
            1.  **Cinematic:** The prompt must describe a high-quality, cinematic scene.
            2.  **Relevance:** It should capture the most important visual theme of the script.
            3.  **Concise:** Keep the prompt descriptive but under 100 words.
            
            **Script:**
            "${script.slice(0, 2000)}"
            
            **Output:**
            Provide ONLY the prompt string. Do not include any other text.`,
        });

        const prompt = promptGenResponse.text.trim();

        // Step 2: Start video generation
        let operation = await getAI().models.generateVideos({
            model: 'veo-3.1-lite-generate-preview',
            prompt: prompt,
            config: {
                numberOfVideos: 1,
                resolution: '1080p',
                aspectRatio: '9:16'
            }
        });

        // Step 3: Poll for completion
        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 10000));
            operation = await getAI().operations.getVideosOperation({ operation: operation });
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (!downloadLink) {
            throw new Error("Video generation failed - no download link returned.");
        }

        // Step 4: Fetch the video using the API key
        const response = await fetch(downloadLink, {
            method: 'GET',
            headers: {
                'x-goog-api-key': getAPIKey(),
            },
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch generated video: ${response.statusText}`);
        }

        const blob = await response.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });

    } catch (error) {
        console.error("Error generating video:", error);
        throw new Error("Failed to generate video. Please ensure you have selected a valid paid API key.", { cause: error });
    }
};

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
    try {
        const response = await getAI().models.generateContent({
            model: 'gemini-3.5-flash',
            contents: `You are a professional translator. Translate the following text into ${targetLanguage}. 
            Maintain the original formatting, tone, and context. 
            If it's an SRT file, keep the timestamps and structure exactly the same.
            
            **Text to translate:**
            ${text}
            
            **Output:**
            Provide ONLY the translated text. Do not include any other text or explanations.`,
        });

        return response.text.trim();
    } catch (error) {
        console.error("Error translating text:", error);
        throw new Error("Failed to translate text.", { cause: error });
    }
};
