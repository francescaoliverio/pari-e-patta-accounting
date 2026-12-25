// Runs before the first paint, so that a chosen theme never flashes in the other one. It is a file because the security policy blocks scripts written in the page.
try {
  const theme = localStorage.getItem('theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.style.colorScheme = theme
} catch {
  // Without storage the page follows the system
}
