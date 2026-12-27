import { readConfig } from '../core/config-file.ts'
import { listSessionRows } from '../core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, takeConfig, type SessionAction, type SessionHistory } from '../core/session.ts'
import { EMPTY_SETTINGS } from '../core/settings.ts'
import { readIngExport } from '../core/sources/ing.ts'
import { readSatispayExport } from '../core/sources/satispay.ts'
import { ING_ALICE, ING_BILLIE, SATISPAY_ALICE, SATISPAY_BILLIE } from './bank-files.ts'
import { DEMO_CONFIG } from './config.ts'

/** Until this day the work looks already done. */
const LAST_CHECKED = Temporal.PlainDate.from('2026-11-10')

/** Makes the invented month: the files are read like real ones, with settings, rules and the first days already locked. */
export function makeDemo(): Pick<SessionHistory, 'session' | 'downloaded'> {
  const actions: SessionAction[] = [
    { type: 'loadConfig', config: readConfig(DEMO_CONFIG, EMPTY_SETTINGS) },
    { type: 'addRecommended' },
    { type: 'import', file: { name: 'ing-alice.csv', holder: 'A', source: 'ing', ...readIngExport(ING_ALICE) } },
    { type: 'import', file: { name: 'satispay-alice.xlsx', holder: 'A', source: 'satispay', ...readSatispayExport(SATISPAY_ALICE) } },
    { type: 'import', file: { name: 'ing-billie.csv', holder: 'B', source: 'ing', ...readIngExport(ING_BILLIE) } },
    { type: 'import', file: { name: 'satispay-billie.xlsx', holder: 'B', source: 'satispay', ...readSatispayExport(SATISPAY_BILLIE) } },
  ]
  const imported = actions.reduce(sessionReducer, EMPTY_HISTORY)
  const checked = listSessionRows(imported.session).filter(({ state, movement }) => state === 'ready' && Temporal.PlainDate.compare(movement.date, LAST_CHECKED) <= 0)
  const { session } = sessionReducer(imported, { type: 'lock', ids: checked.map(({ id }) => id) })
  return { session, downloaded: takeConfig(session) }
}
