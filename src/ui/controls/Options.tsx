import { OWNERS } from '../../core/owner.ts'

/** Options of a menu of categories. The first one means no answer. */
export function CategoryOptions({ categories, empty }: { categories: readonly string[]; empty: string }) {
  return (
    <>
      <option value="">{empty}</option>
      {categories.map((category) => (
        <option key={category}>{category}</option>
      ))}
    </>
  )
}

/** Options of a menu for "For". The first one means no answer. */
export function OwnerOptions({ empty }: { empty: string }) {
  return (
    <>
      <option value="">{empty}</option>
      {OWNERS.map((owner) => (
        <option key={owner}>{owner}</option>
      ))}
    </>
  )
}
