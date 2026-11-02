import { useState, type RefObject } from 'react'

export interface MiniAppCodeUploadProps {
  fileInputRef: RefObject<HTMLInputElement | null>
  codeTextareaRef: RefObject<HTMLTextAreaElement | null>
  onFileUpload: (file: File) => void
  pasteInput: string
  setPasteInput: (val: string) => void
  onProcessInput: (raw: string) => void
  htmlCode: string
  fieldError?: string
  importStatus: { success: boolean; message: string } | null
}

export function MiniAppCodeUpload({
  fileInputRef,
  codeTextareaRef,
  onFileUpload,
  pasteInput,
  setPasteInput,
  onProcessInput,
  htmlCode,
  fieldError,
  importStatus,
}: MiniAppCodeUploadProps) {
  const [isDragging, setIsDragging] = useState(false)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-white">
          3. Zdrojový HTML kód herního pluginu <span className="text-rose-400">*</span>
        </h2>
        <p className="text-sm text-slate-300">
          Nahrajte soubor .html z počítače nebo vložte zkopírovaný kód do textového pole níže.
        </p>
      </div>

      {/* Accessible File Upload Button / Dropzone */}
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            fileInputRef.current?.click()
          }
        }}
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
        className={`flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
          fieldError
            ? 'border-rose-500 bg-rose-500/10'
            : isDragging
            ? 'border-amber-400 bg-amber-500/10'
            : 'border-slate-700 bg-slate-950 hover:border-slate-500'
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
        <span className="text-sm font-bold text-white">
          Vybrat soubor .html z počítače (nebo přetáhnout sem)
        </span>
      </div>

      {/* Direct Paste Textarea */}
      <div className="space-y-2">
        <label htmlFor="plugin-html-paste" className="block text-sm font-semibold text-slate-200">
          Nebo vložte HTML kód přímo do pole:
        </label>
        <textarea
          id="plugin-html-paste"
          ref={codeTextareaRef}
          rows={6}
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
          placeholder="Vložte vygenerovaný <!DOCTYPE html>..."
          className={`w-full rounded-xl border p-3 font-mono text-sm text-white placeholder-slate-500 focus:outline-none ${
            fieldError
              ? 'border-rose-500 bg-rose-500/10'
              : 'border-slate-700 bg-slate-950 focus:border-amber-500'
          }`}
        />
        <button
          type="button"
          onClick={() => onProcessInput(pasteInput)}
          className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          Načíst vložený HTML kód
        </button>
      </div>

      {fieldError && (
        <p role="alert" className="text-sm font-semibold text-rose-400">
          {fieldError}
        </p>
      )}

      {importStatus && (
        <div
          role="status"
          className={`rounded-xl p-3.5 text-sm font-medium border ${
            importStatus.success
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          {importStatus.message}
        </div>
      )}

      {htmlCode && (
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-emerald-400">
              ✓ Připravený kód herního pluginu
            </span>
            <span className="text-xs text-slate-400">
              {htmlCode.split('\n').length} řádků
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
