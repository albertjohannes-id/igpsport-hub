import { useApp } from './app-context';

export function InstallApp({ home = false }: { home?: boolean }) {
  const { installation } = useApp();
  const { android, installed, hidden, prompt, busy, install, dismiss } = installation;
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (installed || (home && (hidden || (!apple && !android && !prompt)))) return null;
  const action = prompt ? (
    <button className={home ? 'text-button' : 'secondary full'} disabled={busy} onClick={install}>
      {home ? 'Install app' : 'Install iGPSPORT Hub'}
    </button>
  ) : (
    <details className="install-guide">
      <summary>{home ? 'Show steps' : 'Add to Home Screen'}</summary>
      {apple ? (
        <ol>
          <li>
            Open this page in <strong>Safari</strong>.
          </li>
          <li>
            Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.
          </li>
        </ol>
      ) : android ? (
        <ol>
          <li>
            Open this page in <strong>Chrome</strong>.
          </li>
          <li>
            Tap the <strong>⋮</strong> menu, then <strong>Add to Home screen</strong>.
          </li>
          <li>
            Choose <strong>Install</strong>. If you only see <strong>Create shortcut</strong>, try
            again later. A shortcut only adds a link.
          </li>
        </ol>
      ) : (
        <p>
          In Chrome or Edge, look for the install icon in the address bar or the install option in
          the browser menu. If neither appears, bookmark this page.
        </p>
      )}
    </details>
  );
  if (!home) return action;
  return (
    <aside className="install-banner" aria-label="Install iGPSPORT Hub">
      <strong>
        {apple || android ? 'Add iGPSPORT Hub to your home screen' : 'Install iGPSPORT Hub'}
      </strong>
      <div>
        {action}
        <button className="text-button" onClick={dismiss}>
          Not now
        </button>
      </div>
    </aside>
  );
}
