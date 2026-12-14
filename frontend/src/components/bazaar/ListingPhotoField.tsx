import { useId, useState, type ChangeEvent } from 'react'
import { resizeImageToDataUrl } from '../../lib/image-resize'
import { ShoppingBagIcon } from '../icons'

export type PhotoChange =
  | { kind: 'keep' }
  | { kind: 'new'; dataUrl: string }
  | { kind: 'remove' }

interface ListingPhotoFieldProps {
  currentPhotoUrl: string | null
  change: PhotoChange
  onChange: (change: PhotoChange) => void
  disabled: boolean
}

const buttonClass =
  'cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 focus-within:ring-2 focus-within:ring-amber-400'

export function ListingPhotoField({ currentPhotoUrl, change, onChange, disabled }: ListingPhotoFieldProps) {
  const inputId = useId()
  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  let previewUrl: string | null = null
  if (change.kind === 'new') previewUrl = change.dataUrl
  if (change.kind === 'keep') previewUrl = currentPhotoUrl

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    setErrorMessage(null)
    setIsProcessing(true)
    try {
      onChange({ kind: 'new', dataUrl: await resizeImageToDataUrl(file) })
    } catch {
      setErrorMessage('Fotografii se nepodařilo zpracovat. Zvolte prosím jiný obrázek.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-300">
        Fotografie (volitelné)
      </p>
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-950">
          {previewUrl ? (
            <img src={previewUrl} alt="Náhled fotografie" className="h-full w-full object-cover" />
          ) : (
            <ShoppingBagIcon className="h-8 w-8 text-slate-600" />
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <label htmlFor={inputId} className={buttonClass}>
              <input
                id={inputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={disabled || isProcessing}
                onChange={(event) => void handleFileChange(event)}
                className="sr-only"
              />
              {isProcessing ? 'Zpracovávám…' : previewUrl ? 'Změnit fotografii' : 'Vybrat fotografii'}
            </label>
            {previewUrl && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ kind: 'remove' })}
                className={buttonClass}
              >
                Odebrat
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400">Fotografie se automaticky zmenší.</p>
        </div>
      </div>
      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
    </div>
  )
}