import type { Random } from './random.ts'

/** What happened, without the words of a specific bank. */
type InventedKind = 'payment' | 'refund' | 'sent' | 'received' | 'topUp' | 'savings'

/** A movement invented for the tests. The support code of each bank writes it in the format of that bank. */
export type InventedMovement = {
  day: Temporal.PlainDate
  kind: InventedKind
  /** Size of the movement in cents, never negative: the sign depends on the kind and on the bank. */
  cents: number
  name: string
  note: string
}

const KINDS: readonly InventedKind[] = ['payment', 'payment', 'payment', 'payment', 'refund', 'sent', 'received', 'topUp', 'savings']
const SHOPS = ['Bar Sport', "Forno D'Angelo", 'Caffè Città', 'Libri & Co', 'Shop; Online', 'MERCATO 24', '"Da Maria" Pizzeria', '=Uguale']
const PEOPLE = ['Ada Neri', 'Rossi Bianca', 'Claudia Bianchi', 'Dina Gialli']
const NOTES = ['', '', 'grazie', 'Regalo di compleanno', 'cena; divisa in due', 'perché sì']

/** The amounts most likely to break the reading come up often: zero, single cents, thousands. */
const TRICKY_CENTS = [0, 1, 9, 10, 99, 100, 101, 99_999, 100_000, 103_500, 123_456_789]

/**
 * Invents movements from oldest to newest. Some are repeated on purpose, like two coffees on the same day.
 * @param random - Source of the choices.
 * @param count - How many movements to invent.
 */
export function inventMovements(random: Random, count: number): InventedMovement[] {
  const movements: InventedMovement[] = []
  let day = Temporal.PlainDate.from('2025-12-20')
  while (movements.length < count) {
    const previous = movements.at(-1)
    if (previous && random.chance(0.05)) {
      movements.push(previous)
      continue
    }
    day = day.add({ days: random.pick([0, 0, 0, 1, 2]) })
    const kind = random.pick(KINDS)
    movements.push({
      day,
      kind,
      cents: random.chance(0.2) ? random.pick(TRICKY_CENTS) : random.integer(1, 30_000),
      name: random.pick(kind === 'sent' || kind === 'received' ? PEOPLE : SHOPS),
      note: random.pick(NOTES),
    })
  }
  return movements
}
