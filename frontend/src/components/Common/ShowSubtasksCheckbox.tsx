interface ShowSubtasksCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
}

export function ShowSubtasksCheckbox({ checked, onChange }: ShowSubtasksCheckboxProps) {
  return (
    <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-300 cursor-pointer shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
      />
      Show subtasks
    </label>
  )
}
