'use client';

import { COLORS, type Color } from '@/lib/constants';

export function ColorPicker({ value, onChange }: { value: Color; onChange: (color: Color) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Colour</legend>
      <div className="flex flex-wrap gap-2.5">
        {COLORS.map((c) => (
          <label key={c} className={`tone-${c} toned relative size-11 rounded-full outline-offset-3 has-checked:outline-3 has-checked:outline-ink has-focus-visible:outline-3 has-focus-visible:outline-cobalt`}>
            <input type="radio" name="color" value={c} aria-label={c} checked={value === c} onChange={() => onChange(c)} className="sr-only" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
