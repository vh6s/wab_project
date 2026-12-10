export interface VenueProfileFormValues {
  name: string
  description: string
  address: string
  city: string
  contactEmail: string
  phone: string
  website: string
}

interface VenueProfileDetailsFieldsProps {
  values: VenueProfileFormValues
  onChange: (field: keyof VenueProfileFormValues, value: string) => void
}

export function VenueProfileDetailsFields({ values, onChange }: VenueProfileDetailsFieldsProps) {
  return (
    <section className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:grid-cols-2 sm:p-6">
      <h2 className="text-lg font-bold text-white sm:col-span-2">Informace o herně</h2>
      <label className="space-y-1.5 text-sm font-medium text-slate-200">
        Název herny *
        <input
          required
          minLength={2}
          maxLength={120}
          value={values.name}
          onChange={(event) => onChange('name', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200">
        Město *
        <input
          required
          maxLength={100}
          value={values.city}
          onChange={(event) => onChange('city', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200 sm:col-span-2">
        Adresa *
        <input
          required
          maxLength={200}
          value={values.address}
          onChange={(event) => onChange('address', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200 sm:col-span-2">
        Popis
        <textarea
          maxLength={2000}
          rows={4}
          value={values.description}
          onChange={(event) => onChange('description', event.target.value)}
          className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200">
        Kontaktní e-mail
        <input
          type="email"
          value={values.contactEmail}
          onChange={(event) => onChange('contactEmail', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200">
        Telefon
        <input
          type="tel"
          maxLength={40}
          value={values.phone}
          onChange={(event) => onChange('phone', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
      <label className="space-y-1.5 text-sm font-medium text-slate-200 sm:col-span-2">
        Webové stránky
        <input
          type="url"
          placeholder="https://…"
          value={values.website}
          onChange={(event) => onChange('website', event.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-amber-500 focus:outline-none"
        />
      </label>
    </section>
  )
}
