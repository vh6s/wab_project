import { useState, type RefObject } from 'react'

export interface MiniAppUploadStepProps {
  name: string
  version: string
  description: string
  selectedGameTitle: string
  onEditMetadata: () => void
  fileInputRef: RefObject<HTMLInputElement | null>
  codeTextareaRef: RefObject<HTMLTextAreaElement | null>
  onFileUpload: (file: File) => void
  pasteInput: string
  setPasteInput: (val: string) => void
  onProcessInput: (raw: string) => void
  htmlCode: string
  fieldErrors: { game?: string; name?: string; code?: string }
  importStatus: { success: boolean; message: string } | null
  onSubmit: (e: React.FormEvent) => void
}

export function MiniAppUploadStep({
  name,
  version,
  description,
  selectedGameTitle,
  onEditMetadata,
  fileInputRef,
  codeTextareaRef,
  onFileUpload,
  pasteInput,
  setPasteInput,
  onProcessInput,
  htmlCode,
  fieldErrors,
  importStatus,
  onSubmit,
}: MiniAppUploadStepProps) {
  const [isDragging, setIsDragging] = useState(false)

  return (
    <form id="miniapp-submit-form" onSubmit={onSubmit} className="space-y-5 animate-in fade-in duration-200">
      {/* Summary Box from Step 1 */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-lg shrink-0">
            ⚡
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white truncate">{name || 'Mini Appka'}</span>
              <span className="text-[10px] text-slate-400 font-mono bg-slate-800 px-1.5 py-0.2 rounded">
                v{version}
              </span>
              <span className="text-xs text-amber-400 font-medium">({selectedGameTitle || 'Hra'})</span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {description || 'Bez doplňujícího popisu'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onEditMetadata}
          className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white transition-colors shrink-0"
        >
          ✏️ Upravit informace
        </button>
      </div>

      {/* Upload & Paste Code Box */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <div className="space-y-1">
          <span className="text-xs font-bold text-white uppercase tracking-wider block">
            Nahrání zdrojového HTML kódu <span className="text-rose-400">*</span>
          </span>
          <p className="text-[11px] text-slate-400">
            Přetáhněte soubor .html z počítače nebo zkopírujte vygenerovaný kód do textového pole.
          </p>
        </div>

        {/* Drag & Drop Box */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (e.dataTransfer.files?.[0]) {
              onFileUpload(e.dataTransfer.files[0])
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
            fieldErrors.code
              ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
              : isDragging
              ? 'border-amber-400 bg-amber-500/10'
              : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".html"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) onFileUpload(e.target.files[0])
            }}
          />
          <span className="text-2xl mb-1">📁</span>
          <span className="text-xs font-bold text-white">Přetáhněte sem soubor .html</span>
          <span className="text-[10px] text-slate-500 mt-0.5">nebo klikněte pro výběr z počítače</span>
        </div>

        {/* Direct Paste Textarea */}
        <div className="space-y-2">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Nebo vložte HTML kód ze schránky (Ctrl+V):
          </label>
          <textarea
            ref={codeTextareaRef}
            rows={6}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder="Vložte vygenerovaný <!DOCTYPE html>..."
            className={`w-full rounded-xl border p-2.5 font-mono text-xs text-white placeholder-slate-600 focus:outline-none resize-none transition-all ${
              fieldErrors.code
                ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                : 'border-slate-700 bg-slate-950 focus:border-amber-500'
            }`}
          />
          <button
            type="button"
            onClick={() => onProcessInput(pasteInput)}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2 text-xs font-semibold text-slate-200 transition-colors"
          >
            Načíst HTML kód
          </button>
        </div>

        {fieldErrors.code && (
          <p className="text-[11px] font-semibold text-rose-400 flex items-center gap-1 animate-in fade-in">
            <span>⚠️</span>
            <span>{fieldErrors.code}</span>
          </p>
        )}

        {/* Import Status Message */}
        {importStatus && (
          <div
            className={`rounded-xl p-3 text-xs border ${
              importStatus.success
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {importStatus.message}
          </div>
        )}

        {/* Loaded Code Details */}
        {htmlCode && (
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-semibold text-white">Připravený kód Mini Appky</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                {Math.round((htmlCode.length / 1024) * 10) / 10} KB • {htmlCode.split('\n').length} řádků
              </span>
            </div>
            <pre className="font-mono text-[10px] text-slate-400 bg-slate-900/60 rounded p-2 overflow-x-auto max-h-24">
              {htmlCode.slice(0, 300)}...
            </pre>
          </div>
        )}
      </div>
    </form>
  )
}

