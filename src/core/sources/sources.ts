import type { Source } from '../movement.ts'
import { ING } from './ing.ts'
import { SATISPAY } from './satispay.ts'
import type { SourceFacts } from './source.ts'

/** The banks and the services that the app can read. */
export const SOURCES: Readonly<Record<Source, SourceFacts>> = { ing: ING, satispay: SATISPAY }

/** All the sources, in the order they are shown. */
export const SOURCE_IDS = ['ing', 'satispay'] as const satisfies readonly Source[]
