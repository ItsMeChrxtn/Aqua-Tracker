import { formatNumber } from '../../utils/format';
import { FEE_ROWS, feeTotal, money, longDate, hectares } from '../../utils/orderOfPayment';

// The paper "Order of Payment" of the Office of the Municipal Agriculturist,
// Noveleta. `editable` turns the name/address/date/amount lines into inputs.
export default function OrderOfPayment({ value, onChange, editable = false }) {
  const set = (key, v) => onChange?.({ ...value, [key]: v });
  const setFee = (key, v) => onChange?.({ ...value, fees: { ...value.fees, [key]: v } });
  const total = feeTotal(value.fees);
  const line = 'border-0 border-b border-slate-400 bg-transparent px-1 py-0.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-0';

  return (
    <div className="mx-auto max-w-2xl rounded-lg border border-slate-300 bg-white px-6 py-7 font-serif text-slate-900 shadow-inner sm:px-10">
      <div className="text-center text-xs leading-snug">
        <p>Republic of the Philippines</p>
        <p>Province of Cavite</p>
        <p className="font-semibold">MUNICIPALITY OF NOVELETA</p>
        <p className="font-bold tracking-wide">OFFICE OF THE MUNICIPAL AGRICULTURIST</p>
      </div>

      <div className="mt-6 grid grid-cols-[1fr_11rem] gap-x-6 gap-y-2 text-sm">
        <label className="flex items-end gap-2">
          <span className="shrink-0">Name:</span>
          {editable ? (
            <input className={`${line} w-full`} value={value.name} onChange={(e) => set('name', e.target.value)} maxLength={120} required />
          ) : (
            <span className="w-full border-b border-slate-400 px-1">{value.name}</span>
          )}
        </label>
        <label className="flex flex-col items-center text-xs">
          {editable ? (
            <input type="date" className={`${line} w-full text-center`} value={value.date} onChange={(e) => set('date', e.target.value)} required />
          ) : (
            <span className="w-full border-b border-slate-400 px-1 text-center text-sm">{longDate(value.date)}</span>
          )}
          <span className="mt-0.5">Date</span>
        </label>
        <label className="col-span-2 flex items-end gap-2">
          <span className="shrink-0">Address:</span>
          {editable ? (
            <input className={`${line} w-full`} value={value.address} onChange={(e) => set('address', e.target.value)} maxLength={200} />
          ) : (
            <span className="w-full border-b border-slate-400 px-1">{value.address}</span>
          )}
        </label>
        <label className="col-span-2 flex items-end gap-2">
          <span className="shrink-0">Area of Fishpond:</span>
          {editable ? (
            <input
              type="number"
              min="0"
              step="0.0001"
              inputMode="decimal"
              aria-label="Area of fishpond in hectares"
              className={`${line} w-32 text-right`}
              value={value.areaHectares ?? ''}
              onChange={(e) => set('areaHectares', e.target.value)}
              placeholder="0.00"
            />
          ) : (
            <span className="w-32 border-b border-slate-400 px-1 text-right">{hectares(value.areaHectares)}</span>
          )}
          <span className="shrink-0">hectare(s)</span>
        </label>
      </div>

      <p className="mt-6 text-center text-sm font-bold tracking-wide">ORDER OF PAYMENT</p>
      <p className="mt-3 text-xs">
        <span className="font-bold">TO THE MUNICIPAL TREASURER/CASHIER:</span> Please collect the amount specified below:
      </p>
      <p className="mt-3 text-xs leading-relaxed">
        <span className="font-bold">FISHERY RENTALS, FEES AND CHARGES.</span> An ordinance enacting the Revised Revenue Code of the
        Municipality of Noveleta, Province of Cavite (<span className="font-bold">Sangguniang Bayan Ordinance No. 131-S-2017</span>)
      </p>

      <div className="mt-4 grid grid-cols-[1fr_9rem] text-xs font-bold">
        <span className="pl-8">PARTICULARS</span>
        <span className="text-center">AMOUNT DUE</span>
      </div>
      <p className="mt-2 text-xs">A. License fee for the grant of fishery rights</p>
      <div className="mt-1 space-y-1.5">
        {FEE_ROWS.map((r, i) => (
          <div key={r.key} className="grid grid-cols-[1fr_9rem] items-end gap-3 text-xs">
            <span className="pl-5">
              {i + 1}. {r.label}
            </span>
            <span className="flex items-end gap-1">
              <span>PhP</span>
              {editable ? (
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  aria-label={`Amount due: ${r.label}`}
                  className={`${line} w-full text-right`}
                  value={value.fees[r.key]}
                  onChange={(e) => setFee(r.key, e.target.value)}
                  placeholder="0.00"
                />
              ) : (
                <span className="w-full border-b border-slate-400 px-1 text-right">{money(value.fees[r.key])}</span>
              )}
            </span>
          </div>
        ))}
        <div className="grid grid-cols-[1fr_9rem] items-end gap-3 pt-1 text-xs font-bold">
          <span className="pl-16">TOTAL AMOUNT</span>
          <span className="flex items-end gap-1">
            <span>PhP</span>
            <span className="w-full border-b-2 border-slate-700 px-1 text-right text-sm">{formatNumber(total, 2)}</span>
          </span>
        </div>
      </div>

      <div className="mt-10 flex justify-end">
        <div className="w-64 text-center text-xs">
          {editable ? (
            <input
              className={`${line} w-full text-center`}
              value={value.signatory}
              onChange={(e) => set('signatory', e.target.value)}
              maxLength={120}
              placeholder="Printed name of authorized signatory"
            />
          ) : (
            <p className="border-b border-slate-500 px-1 pb-0.5 text-sm font-semibold uppercase">{value.signatory || ' '}</p>
          )}
          <p className="mt-1">Authorized Signature above Printed Name</p>
        </div>
      </div>
    </div>
  );
}
