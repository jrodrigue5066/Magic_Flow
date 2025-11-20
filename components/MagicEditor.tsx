import React, { useState, useRef, useEffect } from 'react';
import { EditorState } from '../types';
import { Sparkles, Wand2, Check } from 'lucide-react';
import { refineSelection } from '../services/geminiService';
import { Spinner } from './ui/Spinner';

interface MagicEditorProps {
  content: string;
  onChange: (newContent: string) => void;
  onSelectionChange: (start: number, end: number) => void;
}

export const MagicEditor: React.FC<MagicEditorProps> = ({ content, onChange, onSelectionChange }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [showFloatingMenu, setShowFloatingMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [refining, setRefining] = useState(false);
  const [refineInput, setRefineInput] = useState('');
  const [showRefineInput, setShowRefineInput] = useState(false);

  // Handle text selection
  const handleSelect = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    onSelectionChange(start, end);

    if (start !== end) {
      setSelection({ start, end });
      // Simple approximation for menu position near the selection (centering horizontally)
      // Since we can't easily get x/y of text in textarea without canvas hacks or shadow divs,
      // we will position it fixed at the bottom center or follow mouse slightly. 
      // A robust method uses a library, but here we stick to a "Context Bar" approach 
      // or a simple heuristic if mouse up occurred.
      
      // Let's stick the menu near the mouse cursor if possible, or just above the selected text area conceptually.
      // To be safe and clean, let's center it at the bottom of the screen or top of selection if we tracked mouse.
      setShowFloatingMenu(true);
    } else {
      setSelection(null);
      setShowFloatingMenu(false);
      setShowRefineInput(false);
    }
  };

  // Track mouse up to position menu near cursor
  const handleMouseUp = (e: React.MouseEvent) => {
    if (window.getSelection()?.toString().length && textareaRef.current?.contains(e.target as Node)) {
       // Position nicely above the cursor
       const rect = textareaRef.current.getBoundingClientRect();
       // Clamp to editor bounds
       const left = Math.min(Math.max(e.clientX, rect.left + 150), rect.right - 150); 
       setMenuPosition({ 
         top: e.clientY - 50, 
         left: left 
       });
       handleSelect();
    }
  };

  const handleRefine = async () => {
    if (!selection || !textareaRef.current || !refineInput.trim()) return;

    const selectedText = content.substring(selection.start, selection.end);
    setRefining(true);
    
    try {
      const result = await refineSelection(selectedText, content, refineInput);
      
      // Apply the change
      const before = content.substring(0, selection.start);
      const after = content.substring(selection.end);
      const newContent = before + result + after;
      
      onChange(newContent);
      
      // Reset UI
      setShowRefineInput(false);
      setRefineInput('');
      setSelection(null);
      setShowFloatingMenu(false);
      
    } catch (e) {
      console.error(e);
    } finally {
      setRefining(false);
    }
  };

  return (
    <div className="relative w-full h-full max-w-3xl mx-auto flex flex-col">
      <textarea
        ref={textareaRef}
        className="w-full h-full flex-1 resize-none p-12 bg-transparent border-none outline-none text-lg leading-relaxed serif-font text-stone-800 placeholder-stone-300"
        placeholder="Start writing your masterpiece...
        
Use markers for images:
[viñeta: A hero standing in the rain]
[scene x2: A cyberpunk city street]"
        value={content}
        onChange={(e) => onChange(e.target.value)}
        onSelect={handleSelect}
        onMouseUp={handleMouseUp}
        spellCheck={false}
      />

      {/* Floating Context Menu */}
      {showFloatingMenu && selection && (
        <div 
          className="fixed z-50 transform -translate-x-1/2 shadow-xl bg-stone-900 text-white rounded-full px-1 py-1 flex items-center gap-1 animate-in fade-in zoom-in duration-200"
          style={{ top: menuPosition.top, left: menuPosition.left }}
        >
          {!showRefineInput ? (
            <>
              <button 
                onClick={() => setShowRefineInput(true)}
                className="flex items-center gap-2 px-4 py-2 hover:bg-stone-700 rounded-full transition-colors text-sm font-medium"
              >
                <Sparkles size={14} className="text-amber-400" />
                Refine with AI
              </button>
            </>
          ) : (
            <div className="flex items-center p-1">
              <div className="flex items-center bg-stone-800 rounded-full px-3 py-1 mr-1">
                <Wand2 size={14} className="text-stone-400 mr-2" />
                <input 
                  autoFocus
                  value={refineInput}
                  onChange={(e) => setRefineInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRefine()}
                  placeholder="Make it punchier..."
                  className="bg-transparent border-none outline-none text-sm text-white placeholder-stone-500 w-48"
                />
              </div>
              <button 
                onClick={handleRefine}
                disabled={refining}
                className="p-2 bg-stone-100 text-stone-900 rounded-full hover:bg-stone-200 transition-colors"
              >
                {refining ? <Spinner className="w-4 h-4" /> : <Check size={14} />}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};