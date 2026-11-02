export function PluginCatalogGuide() {
  return (
    <section
      aria-label="Jak fungují herní pluginy"
      className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 font-bold text-sm text-amber-400 shrink-0">
          1
        </div>
        <div>
          <span className="font-bold text-white text-sm block">Vyberte si hru</span>
          <span className="text-xs text-slate-300">
            Zvolte deskovou hru, pro kterou hledáte nebo tvoříte herní plugin.
          </span>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 font-bold text-sm text-amber-400 shrink-0">
          2
        </div>
        <div>
          <span className="font-bold text-white text-sm block">Vyzkoušejte nanečisto</span>
          <span className="text-xs text-slate-300">
            Každý herní plugin si můžete rovnou otevřít a vyzkoušet.
          </span>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 font-bold text-sm text-amber-400 shrink-0">
          3
        </div>
        <div>
          <span className="font-bold text-white text-sm block">Zapněte u stolu</span>
          <span className="text-xs text-slate-300">
            Při zakládání herního stolu vyberte plugin a hrajte společně.
          </span>
        </div>
      </div>
    </section>
  )
}
