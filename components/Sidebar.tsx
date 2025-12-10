import React, { useRef } from 'react';
import { Upload, Layout, Download, FilePlus, Sparkles } from 'lucide-react';
import { LayoutConfig, AspectRatio } from '../types';
import clsx from 'clsx';

interface SidebarProps {
  onUpload: (files: FileList) => void;
  layoutConfig: LayoutConfig;
  onConfigChange: (config: LayoutConfig) => void;
  onExportPDF: () => void;
  onExportPPTX: () => void;
  isProcessing: boolean;
  isAIEnabled: boolean;
  onToggleAI: (enabled: boolean) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  onUpload, 
  layoutConfig, 
  onConfigChange, 
  onExportPDF, 
  onExportPPTX,
  isProcessing,
  isAIEnabled,
  onToggleAI
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleRatioChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onConfigChange({ ...layoutConfig, ratio: e.target.value as AspectRatio });
  };

  return (
    <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col h-full shrink-0">
      <div className="p-6 border-b border-slate-800">
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent flex items-center gap-2">
           <Sparkles className="w-5 h-5 text-blue-400" />
           SmartCert 智能排版
        </h1>
        <p className="text-xs text-slate-400 mt-1">AI 驱动的自动旋转、增强与排版</p>
        <p className="text-[10px] text-slate-500">AI-powered Auto-rotation & Layout</p>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {/* Upload Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
             <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">导入 (Import)</h2>
             
             {/* AI Toggle Switch */}
             <div className="flex items-center gap-2" title="Toggle AI Auto-Detection">
                <span className={clsx(
                  "text-[10px] font-medium transition-colors",
                  isAIEnabled ? "text-blue-400" : "text-slate-500"
                )}>
                    AI {isAIEnabled ? 'On' : 'Off'}
                </span>
                <button
                    onClick={() => onToggleAI(!isAIEnabled)}
                    className={clsx(
                        "w-9 h-5 rounded-full relative transition-colors focus:outline-none border border-transparent",
                        isAIEnabled ? "bg-blue-600" : "bg-slate-700 hover:border-slate-500"
                    )}
                >
                    <div className={clsx(
                        "absolute top-0.5 left-0.5 w-3.5 h-3.5 bg-white rounded-full transition-transform shadow-sm",
                        isAIEnabled ? "translate-x-4" : ""
                    )} />
                </button>
             </div>
          </div>

          <div 
            onClick={() => fileInputRef.current?.click()}
            className={clsx(
              "border-2 border-dashed border-slate-700 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all group",
              isProcessing ? "opacity-50 pointer-events-none" : "hover:border-blue-500 hover:bg-slate-800/50"
            )}
          >
            <Upload className="w-8 h-8 text-slate-500 group-hover:text-blue-400 mb-3" />
            <span className="text-sm text-slate-400 group-hover:text-slate-200 text-center font-medium">
              点击上传奖状/证书<br/>
              <span className="text-xs opacity-70 font-normal">Click to Upload</span>
            </span>
            <input 
              type="file" 
              multiple 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef}
              onChange={(e) => e.target.files && onUpload(e.target.files)}
            />
          </div>
          {isProcessing && (
             <div className="text-xs text-blue-400 animate-pulse flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                <span>
                  {isAIEnabled ? "AI 正在识别方向并排版..." : "正在导入..."} <br/>
                  <span className="opacity-70">{isAIEnabled ? "(AI Analyzing & Layout...)" : "(Importing...)"}</span>
                </span>
             </div>
          )}
        </div>

        {/* Layout Section */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Layout className="w-4 h-4" /> 布局设置 (Layout)
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">纸张规格 (Paper Standard)</label>
              <select 
                value={layoutConfig.ratio} 
                onChange={handleRatioChange}
                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg p-2.5 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                {Object.values(AspectRatio).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                 <label className="text-xs text-slate-400">列数 (Columns)</label>
                 <span className="text-xs text-slate-200">{layoutConfig.columns}</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="6" 
                step="1"
                value={layoutConfig.columns}
                onChange={(e) => onConfigChange({ ...layoutConfig, columns: Number(e.target.value) })}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                 <label className="text-xs text-slate-400">间距 (Spacing)</label>
                 <span className="text-xs text-slate-200">{layoutConfig.gap}px</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="50" 
                value={layoutConfig.gap}
                onChange={(e) => onConfigChange({ ...layoutConfig, gap: Number(e.target.value) })}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-1">
                 <label className="text-xs text-slate-400">边距 (Padding)</label>
                 <span className="text-xs text-slate-200">{layoutConfig.padding}px</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="50" 
                value={layoutConfig.padding}
                onChange={(e) => onConfigChange({ ...layoutConfig, padding: Number(e.target.value) })}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Export Section */}
      <div className="p-6 border-t border-slate-800 bg-slate-900 space-y-3">
        <button 
          onClick={onExportPDF}
          className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg transition-colors font-medium text-sm shadow-lg shadow-red-900/20"
        >
          <FilePlus className="w-4 h-4" /> 导出 PDF (Export PDF)
        </button>
        <button 
          onClick={onExportPPTX}
          className="w-full flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white py-2.5 rounded-lg transition-colors font-medium text-sm shadow-lg shadow-orange-900/20"
        >
          <Download className="w-4 h-4" /> 导出 PPTX (Export PPTX)
        </button>
      </div>
    </div>
  );
};

export default Sidebar;