// Adds the theme switch and the copy buttons. The page is complete without them.
{
  const root = document.documentElement;
  const themeButton = document.querySelector('#theme');
  themeButton.hidden = false;
  themeButton.addEventListener('click', () => {
    const systemTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const theme = (root.dataset.theme ?? systemTheme) === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try {
      localStorage.setItem('SteemWitnessAutoSwitch.theme', theme);
    } catch {
      // Storage is blocked, so the choice lasts until the page is closed.
    }
  });

  const { copy, copied } = document.body.dataset;
  for (const code of document.querySelectorAll('pre > code')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = copy;
    button.addEventListener('click', async () => {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = copied;
      setTimeout(() => (button.textContent = copy), 2000);
    });
    code.after(button);
  }
}
