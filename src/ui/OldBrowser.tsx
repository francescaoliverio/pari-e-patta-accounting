/** Shown instead of the app when the browser cannot work with dates the way the app does. */
export function OldBrowser() {
  return (
    <main className="notice">
      <h1 lang="it">Pari e patta</h1>
      <p>This browser is too old for the app. It needs Safari 27.3, Chrome 144, Firefox 139, or a newer version.</p>
      <p>Your files were not read, and nothing was changed.</p>
    </main>
  )
}
