export function PluginCatalogGuide() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-900/40 border border-slate-800 rounded-2xl p-4 text-xs">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-sm shrink-0">
          1
        </div>
        <div>
          <span className="font-bold text-white block">Vyberte deskovku</span>
          <span className="text-[11px] text-slate-400">Zvolte hru, pro kterou chcete vytvořit asistenta.</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold text-sm shrink-0">
          2
        </div>
        <div>
          <span className="font-bold text-white block">Vygenerujte přes AI</span>
          <span className="text-[11px] text-slate-400">Zkopírujte připravený prompt do ChatGPT / Claude.</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0">
          3
        </div>
        <div>
          <span className="font-bold text-white block">Nahrajte a hrajte</span>
          <span className="text-[11px] text-slate-400">Přetáhněte soubor .html a zapněte ho u stolu.</span>
        </div>
      </div>
    </div>
  )
}

