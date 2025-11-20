import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { FileAttachment, Suggestion } from "../types";

// Initialize the client
// API Key is guaranteed to be in process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Models
const MODEL_FAST = 'gemini-2.5-flash';
const MODEL_SMART = 'gemini-3-pro-preview';
const MODEL_IMAGE = 'gemini-2.5-flash-image';

export const generateDraft = async (
  prompt: string, 
  attachments: FileAttachment[]
): Promise<string> => {
  try {
    const parts: any[] = [];
    
    // Add attachments if any
    attachments.forEach(file => {
      parts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.data
        }
      });
    });

    // Add prompt
    parts.push({
      text: `You are a world-class writing assistant. 
      Your task is to write high-quality content based on the user's request.
      Return ONLY the content, no conversational filler.
      
      User Request: ${prompt}`
    });

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_SMART,
      contents: { parts },
      config: {
        systemInstruction: "You are an expert writer and editor. You produce clean, well-structured, and engaging text.",
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Error generating draft:", error);
    throw error;
  }
};

export const refineSelection = async (
  selection: string,
  fullContext: string,
  instruction: string
): Promise<string> => {
  try {
    const prompt = `
    I have a specific text selection I want you to rewrite or improve.
    
    Full Document Context (for tone and reference):
    ---
    ${fullContext}
    ---

    Selected Text to Change:
    "${selection}"

    Instruction for change:
    ${instruction}

    Return ONLY the rewritten text for the selection. Do not include quotes unless they are part of the text.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_FAST, // Use flash for quick edits
      contents: prompt,
    });

    return response.text || selection;
  } catch (error) {
    console.error("Error refining selection:", error);
    throw error;
  }
};

export const analyzeAndSuggest = async (text: string): Promise<Suggestion[]> => {
  if (!text.trim()) return [];

  try {
    const response = await ai.models.generateContent({
      model: MODEL_FAST,
      contents: `Analyze the following text and provide up to 3 specific suggestions for improvement. 
      Focus on flow, clarity, tone, or impact. 
      
      Text to analyze:
      ${text}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              originalText: { type: Type.STRING, description: "The specific sentence or phrase from the text being targeted" },
              suggestion: { type: Type.STRING, description: "The rewritten version" },
              reason: { type: Type.STRING, description: "Why this change is recommended" },
              type: { type: Type.STRING, enum: ["improvement", "grammar", "tone"] }
            },
            required: ["id", "originalText", "suggestion", "reason", "type"]
          }
        }
      }
    });

    const jsonStr = response.text?.trim();
    if (!jsonStr) return [];
    return JSON.parse(jsonStr) as Suggestion[];
  } catch (error) {
    console.error("Error analyzing text:", error);
    return [];
  }
};

export const chatWithPartner = async (
  history: { role: string; parts: { text: string }[] }[],
  newMessage: string,
  currentDocContext: string
) => {
  try {
    const chat = ai.chats.create({
      model: MODEL_FAST,
      history: [
        {
          role: 'user',
          parts: [{ text: `Current Document Context:\n${currentDocContext}\n\n(Use this context to answer questions, but don't repeat it back unless asked)` }]
        },
        {
          role: 'model',
          parts: [{ text: "Understood. I have the document context loaded. How can I help you with your writing?" }]
        },
        ...history
      ],
      config: {
        systemInstruction: "You are a helpful, encouraging, and insightful writing partner. Be concise and conversational.",
      }
    });

    const result = await chat.sendMessage({ message: newMessage });
    return result.text || "";
  } catch (error) {
    console.error("Chat error:", error);
    throw error;
  }
};

export const generateAnimeImage = async (promptContext: string): Promise<string | null> => {
  if (!promptContext.trim()) return null;

  try {
    // 1. Generate the image directly using the text context as inspiration
    const response = await ai.models.generateContent({
      model: MODEL_IMAGE,
      contents: {
        parts: [
          {
            text: `Create a high-quality anime style illustration based on this description: "${promptContext}". 
            The image should be colorful, cinematic, and highly detailed.` 
          }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1" // Square for the grid
        }
      }
    });

    // Iterate through parts to find the image
    if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const base64EncodeString = part.inlineData.data;
          return `data:image/png;base64,${base64EncodeString}`;
        }
      }
    }
    
    return null;
  } catch (error) {
    console.error("Error generating image:", error);
    return null;
  }
};