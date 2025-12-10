import React, { useState } from 'react';
import { CertImage, ImageSettings } from '../types';
import { 
  Contrast, Maximize, RotateCw, Trash2, Sliders, Save, Check, 
  Undo2, Redo2, Crop, Layers, Link, Unlink, Wand2, Move, 
  AlignLeft, AlignRight, ArrowUpToLine, ArrowDownToLine,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Target, Sun
} from 'lucide-react';
import clsx from 'clsx';

interface InspectorPanelProps {
  selectedImages: CertImage[];
  onUpdate: (ids: string[], updates: Partial<ImageSettings>) => void;
  onRotate: (ids: string[], degrees: number) => void;
  onCommit: (ids: string[]) => void;
  onUndo: (ids: string[]) => void;
  onRedo: (ids: string[]) => void;
  onSave: (ids: string[]) => void;
  onAutoCrop: (ids: string[]) => void;
  onAutoContrast: (ids: string[]) => void;
  onRemove: (ids: string[]) => void;
}

const InspectorPanel: React.FC<InspectorPanelProps> = ({ 
  selectedImages, 
  onUpdate, 
  onRotate,
  onCommit,
  onUndo,
  onRedo,
  onSave,
  onAutoCrop,
  onAutoContrast,
  onRemove 
}) => {
  const [isSaving, setIsSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [isAutoContrasting, setIsAutoContrasting] = useState(false);

  if (selectedImages.length === 0) {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-800 p-8 flex flex-col items-center justify-center text-slate-500 text-center h-full shrink-0">
        <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4">
          <Sliders className="w-8 h-8 opacity-40" />
        </div>
        <h3 className="text-slate-300 font-medium mb-1">未选择图片</h3>
        <p className="text-xs opacity-60">No Image Selected</p>
      </div>
    );
  }

  const isBatch = selectedImages.length > 1;
  const selectedIds = selectedImages.map(img => img.id);
  const referenceImage = selectedImages[0];
  const { settings } = referenceImage;

  const canUndo = selectedImages.some(img => img.historyIndex > 0);
  const canRedo = selectedImages.some(img => img.historyIndex < img.history.length - 1);

  const handleSaveClick = async () => {
    setIsSaving(true);
    await onSave(selectedIds);
    setIsSaving(false);
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 2000);
  };

  const handleAutoCropClick = async () => {
    setIsCropping(true);
    await onAutoCrop(selectedIds);
    setIsCropping(false);
  };

  const handleAutoContrastClick = async () => {
    setIsAutoContrasting(true);
    await onAutoContrast(selectedIds);
    setIsAutoContrasting(false);
  };

  const handleToggleLock = () => {
    onUpdate(selectedIds, { lockAspectRatio: !settings.lockAspectRatio });
    onCommit(selectedIds);
  };

  // Smart Alignment Logic
  // Calculates the offset needed to touch the edge based on current scale
  const handleAlign = (type: 'center' | 'left' | 'right' | 'top' | 'bottom') => {
    const scaleX = settings.scaleX;
    const scaleY = settings.scaleY;
    
    // Formula derivation:
    // Visual Edge Position = 50% (Center) + Offset - (50% * Scale)
    // To align Left (Edge = 0%): Offset = 50 * (Scale - 1)
    // To align Right (Edge = 100%): Offset = 50 * (1 - Scale)
    
    const updates: Partial<ImageSettings> = {};

    switch(type) {
        case 'center': 
            updates.offsetX = 0; 
            updates.offsetY = 0; 
            break;
        case 'left': 
            updates.offsetX = 50 * (scaleX - 1); 
            break;
        case 'right': 
            updates.offsetX = 50 * (1 - scaleX); 
            break;
        case 'top': 
            updates.offsetY = 50 * (scaleY - 1); 
            break;
        case 'bottom': 
            updates.offsetY = 50 * (1 - scaleY); 
            break;
    }
    
    onUpdate(selectedIds, updates);
    onCommit(selectedIds);
  };

  const handleNudge = (dx: number, dy: number) => {
    // Nudge by 1% (adjust sensitivity as needed)
    const step = 1; 
    onUpdate(selectedIds, { 
      offsetX: settings.offsetX + (dx * step),
      offsetY: settings.offsetY + (dy * step)
    });
    onCommit(selectedIds);
  };

  return (
    <div className={clsx(
      "w-80 flex flex-col h-full shrink-0 overflow-y-auto border-l transition-colors duration-500",
      isBatch ? "bg-slate-900 border-blue-900/30" : "bg-slate-900 border-slate-800"
    )}>
      <div className={clsx(
        "p-6 border-b sticky top-0 z-10 transition-colors duration-500",
        isBatch ? "bg-blue-950/20 border-blue-900/30" : "bg-slate-900 border-slate-800"
      )}>
        <div className="flex justify-between items-start mb-2">
            <h2 className={clsx(
              "text-lg font-semibold truncate pr-2 flex-1 flex items-center gap-2 transition-colors",
              isBatch ? "text-blue-100" : "text-slate-200"
            )}>
              {isBatch ? (
                <>
                  <Layers className="w-5 h-5 text-blue-400" />
                  <span>已选 {selectedImages.length} 项</span>
                </>
              ) : (
                <span title={referenceImage.name} className="truncate">{referenceImage.name}</span>
              )}
            </h2>
            <div className="flex gap-1">
                <button onClick={() => onUndo(selectedIds)} disabled={!canUndo} className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30"><Undo2 className="w-4 h-4" /></button>
                <button onClick={() => onRedo(selectedIds)} disabled={!canRedo} className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30"><Redo2 className="w-4 h-4" /></button>
            </div>
        </div>
        {isBatch && (
          <div className="mt-3 bg-blue-500/10 border border-blue-500/20 rounded-md p-2 flex items-center gap-2">
             <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
             <span className="text-[11px] text-blue-200 font-medium">应用到所有选中项</span>
          </div>
        )}
      </div>

      <div className="p-6 space-y-8">
        {/* Rotation */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
            <RotateCw className="w-4 h-4 text-blue-400" /> 旋转 (Rotation)
          </label>
          <div className="flex gap-2">
            <button onClick={() => onRotate(selectedIds, -90)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-lg text-xs border border-slate-700">↺ -90°</button>
            <button onClick={() => onRotate(selectedIds, 90)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-lg text-xs border border-slate-700">↻ +90°</button>
          </div>
        </div>

        <div className="h-px bg-slate-800/50" />

        {/* Alignment & Position */}
        <div className="space-y-4">
           <div className="flex justify-between items-center">
             <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                <Move className="w-4 h-4 text-pink-400" /> 位置与对齐 (Position)
             </label>
           </div>
           
           {/* Smart Edge Alignment */}
           <div className="grid grid-cols-4 gap-2">
              <button onClick={() => handleAlign('left')} title="左对齐 (Align Left)" className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50"><AlignLeft className="w-4 h-4" /></button>
              <button onClick={() => handleAlign('right')} title="右对齐 (Align Right)" className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50"><AlignRight className="w-4 h-4" /></button>
              <button onClick={() => handleAlign('top')} title="顶部对齐 (Align Top)" className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50"><ArrowUpToLine className="w-4 h-4" /></button>
              <button onClick={() => handleAlign('bottom')} title="底部对齐 (Align Bottom)" className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50"><ArrowDownToLine className="w-4 h-4" /></button>
           </div>

           {/* Manual Nudge & Center (3x3 Grid) */}
           <div className="grid grid-cols-3 gap-2 pt-1 bg-slate-800/30 p-2 rounded-xl border border-slate-800/50">
               {/* Top Row */}
               <div className="col-start-2">
                   <button onClick={() => handleNudge(0, -1)} title="向上 (Up)" className="w-full p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50 shadow-sm"><ArrowUp className="w-4 h-4" /></button>
               </div>
               
               {/* Middle Row */}
               <div className="col-start-1 row-start-2">
                   <button onClick={() => handleNudge(-1, 0)} title="向左 (Left)" className="w-full p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50 shadow-sm"><ArrowLeft className="w-4 h-4" /></button>
               </div>
               <div className="col-start-2 row-start-2">
                   <button onClick={() => handleAlign('center')} title="居中 (Reset Center)" className="w-full p-2 bg-blue-600/20 hover:bg-blue-600/30 rounded-lg text-blue-400 hover:text-blue-300 flex justify-center transition-colors border border-blue-500/30 shadow-sm"><Target className="w-4 h-4" /></button>
               </div>
               <div className="col-start-3 row-start-2">
                   <button onClick={() => handleNudge(1, 0)} title="向右 (Right)" className="w-full p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50 shadow-sm"><ArrowRight className="w-4 h-4" /></button>
               </div>

               {/* Bottom Row */}
               <div className="col-start-2 row-start-3">
                   <button onClick={() => handleNudge(0, 1)} title="向下 (Down)" className="w-full p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white flex justify-center transition-colors border border-slate-700/50 shadow-sm"><ArrowDown className="w-4 h-4" /></button>
               </div>
           </div>
        </div>

        <div className="h-px bg-slate-800/50" />

        <div className="space-y-3">
           <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
            <Crop className="w-4 h-4 text-yellow-400" /> 智能裁切
          </label>
           <button onClick={handleAutoCropClick} disabled={isCropping} className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-lg text-xs border border-slate-700">
              {isCropping ? "处理中..." : `自动去除白边 ${isBatch ? '(All)' : ''}`}
           </button>
        </div>

        <div className="h-px bg-slate-800/50" />

        <div className="space-y-4">
          <div className="flex justify-between items-end">
             <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                <Sun className="w-4 h-4 text-orange-400" /> 亮度 (Brightness)
             </label>
             <span className="text-xs font-mono text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded">{settings.brightness > 0 ? '+' : ''}{settings.brightness}%</span>
          </div>
          <input 
            type="range" 
            min="-100" 
            max="100" 
            value={settings.brightness} 
            onChange={(e) => onUpdate(selectedIds, { brightness: Number(e.target.value) })} 
            onMouseUp={() => onCommit(selectedIds)} 
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-orange-500" 
          />
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-end"><label className="text-sm font-medium text-slate-400 flex items-center gap-2"><Contrast className="w-4 h-4 text-purple-400" /> 对比度</label><div className="flex items-center gap-2"><button onClick={handleAutoContrastClick} disabled={isAutoContrasting} className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30"><Wand2 className={clsx("w-3 h-3", isAutoContrasting && "animate-spin")} /> Auto</button><span className="text-xs font-mono text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded">{settings.contrast > 0 ? '+' : ''}{settings.contrast}%</span></div></div>
          <input type="range" min="-100" max="100" value={settings.contrast} onChange={(e) => onUpdate(selectedIds, { contrast: Number(e.target.value) })} onMouseUp={() => onCommit(selectedIds)} className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-end"><label className="text-sm font-medium text-slate-400 flex items-center gap-2"><Maximize className="w-4 h-4 text-green-400" /> 缩放</label><button onClick={handleToggleLock} className={clsx("flex items-center gap-1.5 text-[10px] px-2 py-1 rounded transition-colors border", settings.lockAspectRatio ? "bg-blue-500/10 text-blue-400 border-blue-500/30" : "bg-slate-800 text-slate-500 border-slate-700")}>{settings.lockAspectRatio ? <><Link className="w-3 h-3" /> 等比</> : <><Unlink className="w-3 h-3" /> 自由</>}</button></div>
          {settings.lockAspectRatio ? (
            <input type="range" min="0.1" max="3" step="0.05" value={settings.scaleX} onChange={(e) => onUpdate(selectedIds, { scaleX: Number(e.target.value), scaleY: Number(e.target.value) })} onMouseUp={() => onCommit(selectedIds)} className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-green-500" />
          ) : (
            <div className="space-y-3 bg-slate-800/30 p-3 rounded-lg border border-slate-800">
                <div className="space-y-1"><div className="flex justify-between text-[10px] text-slate-500"><span>Width</span><span>{settings.scaleX.toFixed(2)}x</span></div><input type="range" min="0.1" max="3" step="0.05" value={settings.scaleX} onChange={(e) => onUpdate(selectedIds, { scaleX: Number(e.target.value) })} onMouseUp={() => onCommit(selectedIds)} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-green-500" /></div>
                <div className="space-y-1"><div className="flex justify-between text-[10px] text-slate-500"><span>Height</span><span>{settings.scaleY.toFixed(2)}x</span></div><input type="range" min="0.1" max="3" step="0.05" value={settings.scaleY} onChange={(e) => onUpdate(selectedIds, { scaleY: Number(e.target.value) })} onMouseUp={() => onCommit(selectedIds)} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-green-500" /></div>
            </div>
          )}
        </div>
        
        <div className="pt-4 pb-2"><button onClick={handleSaveClick} disabled={isSaving} className={`w-full flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-medium shadow-lg ${showSaved ? "bg-green-600 text-white" : "bg-blue-600 hover:bg-blue-500 text-white"}`}>{showSaved ? <><Check className="w-4 h-4" /> 已保存</> : <><Save className="w-4 h-4" /> 保存修改</>}</button></div>
        <div className="flex-1"></div>
        <div className="pt-6 border-t border-slate-800"><button onClick={() => onRemove(selectedIds)} className="w-full flex items-center justify-center gap-2 bg-red-950/30 text-red-400 border border-red-900/30 py-3 rounded-lg text-sm"><Trash2 className="w-4 h-4" /> 移除</button></div>
      </div>
    </div>
  );
};

export default InspectorPanel;