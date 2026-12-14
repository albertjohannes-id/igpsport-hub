import { InstallApp } from '../InstallApp';
import { AsyncButton, ProviderLogo } from '../components';
import { useApp } from '../app-context';
import { names, syncLabel } from '../format';

const providers = ['igpsport', 'garmin'] as const;

function ConnectionState({ session }: { session?: { state: string } }) {
  const labels: Record<string, string> = {
    connected: 'Connected',
    disconnected: 'Not connected',
    error: 'Unable to check',
    unavailable: 'Unavailable',
  };
  const state = session?.state || 'checking';
  return (
    <span className={`status ${session?.state || 'checking'}`}>
      <span className="dot" aria-hidden="true" />
      {session ? labels[session.state] : 'Checking connection'}
    </span>
  );
}

const roles: Record<(typeof providers)[number], string> = {
  igpsport: 'Ride source',
  garmin: 'Destination',
};

export function Home() {
  const app = useApp();
  const { status } = app;
  const missing = app.missing;

  return (
    <>
      <div className="page-head">
        <h1>My connections</h1>
        <AsyncButton
          busy={app.checking}
          busyLabel=""
          aria-label="↻ Connections"
          title="Refresh connections"
          className="icon-button refresh-icon"
          disabled={app.checking || app.busy}
          onClick={app.checkConnections}
        >
          ↻
        </AsyncButton>
      </div>

      <section className="connections-section" aria-label="Connections">
        <div className="connection-grid">
          {providers.map((provider) => {
            const session = status?.sessions[provider];
            const state = session?.state || 'checking';
            return (
              <article className={`connection-card ${state}`} key={provider}>
                <div className="connection-name">
                  <h3 className="provider-heading">
                    <ProviderLogo provider={provider} />
                    {names[provider]}
                  </h3>
                  <p className="connection-meta">
                    <span>{roles[provider]}</span>
                    <ConnectionState session={session} />
                  </p>
                </div>
                <div className="connection-actions">
                  <AsyncButton
                    busy={app.checking}
                    busyLabel="Checking…"
                    className={state === 'connected' ? 'primary' : 'secondary'}
                    disabled={app.checking || app.busy || state === 'unavailable'}
                    onClick={() => app.homeAction(provider)}
                  >
                    {state === 'connected'
                      ? 'View activities'
                      : state === 'error'
                        ? 'Retry connection'
                        : 'Connect account'}
                  </AsyncButton>
                  {state === 'connected' && (
                    <button className="text-button" onClick={() => app.setDisconnect(provider)}>
                      Disconnect
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {status && !app.checking && missing.length > 0 && (
        <p className="status-line" role="status">
          {missing.length === 2
            ? 'Connect both accounts to transfer rides.'
            : `Connect ${names[missing[0]]} to keep transferring.`}
        </p>
      )}

      <p className="howto-hint">
        <button className="text-button" onClick={app.openHelp}>
          See how it works
        </button>
      </p>

      <InstallApp home />

      <section className="history-section">
        <div className="section-head">
          <h2>Recent transfers</h2>
        </div>
        {status?.history.length ? (
          <div className="history-list">
            {status.history.map((h, index) => (
              <article key={`${h.sourceId}-${index}`}>
                <div>
                  <strong>{h.title}</strong>
                  <p>
                    {new Date(h.at * 1000).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {h.activityId && ` · ${syncLabel(h.state)}`}
                  </p>
                </div>

                {h.activityId ? (
                  <a
                    href={`https://connect.garmin.com/modern/activity/${h.activityId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View ride ↗
                  </a>
                ) : (
                  <AsyncButton
                    busy={app.busy}
                    busyLabel="Checking…"
                    className="secondary"
                    disabled={app.busy}
                    onClick={() => app.checkStatusAgain(h.sourceId, h.title)}
                  >
                    Check status
                  </AsyncButton>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="history-empty">No transfers yet.</p>
        )}
      </section>
    </>
  );
}
