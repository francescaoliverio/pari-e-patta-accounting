type Props = { label: string; /** Movements the box is about, and how many of them are selected. */ count: number; selected: number; onSelect: (isOn: boolean) => void }

/** Box that selects many movements at once. It is half full when only some of them are selected, and then it selects the others. */
export function SelectBox({ label, count, selected, onSelect }: Props) {
  const isAll = count > 0 && selected === count
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={isAll}
      ref={(box) => {
        if (box) box.indeterminate = selected > 0 && !isAll
      }}
      onChange={() => onSelect(!isAll)}
    />
  )
}
