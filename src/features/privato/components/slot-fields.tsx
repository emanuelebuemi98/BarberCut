import { formatSlot } from "@/server/availability";

export function PickDate({ path, date, min }: { path: string; date: string; min: string }) {
  return (
    <form action={path} className="row">
      <label>Data
        <input name="data" type="date" defaultValue={date} key={date} min={min} required />
      </label>
      <button className="button secondary" type="submit">Mostra orari</button>
    </form>
  );
}

export function PickSlot({ slots, label = "Orario" }: { slots: { start: Date; end: Date }[]; label?: string }) {
  return (
    <label>{label}
      <select required name="start" defaultValue="">
        <option value="" disabled>Scegli uno slot</option>
        {slots.map(({ start, end }) => <option key={start.toISOString()} value={start.toISOString()}>{formatSlot(start, end)}</option>)}
      </select>
    </label>
  );
}
