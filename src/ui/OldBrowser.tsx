import { Title } from './Logo.tsx'

/** Shown instead of the app when the browser cannot work with dates the way the app does. */
export function OldBrowser() {
  return (
    <main className="notice">
      <Title size={64} />
      <p>This browser is too old for the app. It needs Safari 27.3, Chrome 144, Firefox 139, or a newer version.</p>
    </main>
  )
}
