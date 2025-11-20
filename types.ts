export interface Message {
  role: 'user' | 'model';
  content: string;
  id: string;
}

export interface Suggestion {
  id: string;
  originalText: string;
  suggestion: string;
  reason: string;
  type: 'improvement' | 'grammar' | 'tone';
}

export interface EditorState {
  content: string;
  selectionStart: number;
  selectionEnd: number;
}

export interface FileAttachment {
  name: string;
  mimeType: string;
  data: string; // base64
}

export interface StoryImage {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
}

export enum AIActionType {
  DRAFT = 'DRAFT',
  REFINE = 'REFINE',
  CRITIQUE = 'CRITIQUE'
}