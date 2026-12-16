import { AsyncButton, ProviderLogo } from '../components';
import { useApp } from '../app-context';
import { dateLabel, duration, durationLabel, metric, names, pending, syncLabel } from '../format';

import { MAX_TRANSFER_BATCH as MAX_BATCH } from '../transfer';

export function ActivitiesPage({ tab }: { tab: 'igpsport' | 'garmin' }) {
  const app = useApp();
  const session = app.status?.sessions[tab];
  const filtered = app.rows.filter((a) =>
    `${a.title} ${a.sourceDateTime || ''}`.toLowerCase().includes(app.query.toLowerCase()),
  );
  const visible = filtered;

  return (
    <>
      <div className="page-head">
        <h1 className="provider-heading">
          <ProviderLogo provider={tab} />
          {tab === 'igpsport' ? 'iGPSPORT' : 'Garmin'} activities
        </h1>
        {session?.state === 'connected' && (
          <button
            className="text-button"
            disabled={app.busy}
            onClick={() => app.setDisconnect(tab)}
          >
            Disconnect
          </button>
        )}
      </div>
      {session?.state !== 'connected' ? (
        <div className="empty connect-empty">
          <h2>{session?.state === 'error' ? 'Connection unavailable' : `Connect ${names[tab]}`}</h2>
          <p>{session?.message || 'Sign in with your existing account to see your activities.'}</p>
          <AsyncButton
            busy={app.loading}
            busyLabel="Loading…"
            className="primary"
            disabled={!app.status?.capabilities.login || app.checking || app.loading}
            onClick={() =>
              session?.state === 'error' ? app.refreshActivities() : app.openLogin(tab)
            }
          >
            {app.loading
              ? 'Checking…'
              : session?.state === 'error'
                ? 'Retry connection'
                : 'Connect account'}
          </AsyncButton>
        </div>
      ) : (
        <>
          {tab === 'igpsport' &&
            app.status &&
            !app.checking &&
            app.status.sessions.garmin.state !== 'connected' && (
              <div className="callout" role="status">
                <div>
                  <strong>
                    {app.status.sessions.garmin.state === 'error'
                      ? 'Garmin connection needs a check.'
                      : 'Connect Garmin to send rides.'}
                  </strong>
                </div>
                <button
                  className="primary"
                  disabled={app.status.sessions.garmin.state === 'unavailable'}
                  onClick={() =>
                    app.status!.sessions.garmin.state === 'error'
                      ? void app.refreshStatus()
                      : app.openLogin('garmin')
                  }
                >
                  {app.status.sessions.garmin.state === 'error'
                    ? 'Check connection'
                    : 'Connect Garmin Connect'}
                </button>
              </div>
            )}

          <div className="toolbar">
            <label className="search">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="m20 20-4.4-4.4" />
              </svg>
              <input
                aria-label="Search loaded activities"
                placeholder="Search rides"
                value={app.query}
                onChange={(e) => app.setQuery(e.target.value)}
              />
            </label>
            <AsyncButton
              busy={app.loading}
              busyLabel="Loading…"
              className="secondary"
              disabled={app.loading || app.busy}
              onClick={app.refreshActivities}
            >
              {app.loading ? 'Refreshing…' : '↻ Refresh'}
            </AsyncButton>
          </div>

          <div className="list-meta">
            <span>
              {visible.length} {visible.length === 1 ? 'activity' : 'activities'}
              {app.query ? ' matching' : ' loaded'}
            </span>
            {tab === 'igpsport' && <span>Select up to {MAX_BATCH} rides</span>}
          </div>

          {app.loading && !app.rows.length ? (
            <div className="empty" role="status">
              <span className="spinner" aria-hidden="true" />
              <p>Loading your activities…</p>
            </div>
          ) : !visible.length ? (
            <div className="empty">
              <h3>{app.query ? 'No matching activities' : 'No activities yet'}</h3>
              <p>
                {app.query
                  ? 'Try a different name or date.'
                  : 'Activities will appear here after they are available in your account.'}
              </p>
              {app.query && (
                <button className="secondary" onClick={() => app.setQuery('')}>
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="activity-table">
              {visible.map((activity) => (
                <div className="activity-row" key={activity.id}>
                  {tab === 'igpsport' && (
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        aria-label={`Select ${activity.title} on ${dateLabel(activity)}`}
                        checked={app.selected.includes(activity.id)}
                        disabled={
                          app.busy ||
                          pending(activity) ||
                          (app.selected.length >= MAX_BATCH && !app.selected.includes(activity.id))
                        }
                        onChange={(e) => app.toggleSelect(activity.id, e.target.checked)}
                      />
                    </label>
                  )}
                  <button className="row-action" onClick={() => app.openDetail(activity)}>
                    <span>
                      <strong>{activity.title}</strong>
                      <span className="ride-meta">
                        {dateLabel(activity)} · {metric(activity.distanceMeters, 0.001, 2)} km ·{' '}
                        <span title={durationLabel(activity)}>{duration(activity)}</span>
                      </span>
                      {tab === 'igpsport' && activity.syncStatus !== 'unknown' && (
                        <span className="ride-status">{syncLabel(activity.syncStatus)}</span>
                      )}
                    </span>
                    <span className="chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {app.hasMore && (
            <div className="load-more">
              <AsyncButton
                busy={app.loading}
                busyLabel="Loading…"
                className="secondary"
                disabled={app.loading || app.busy}
                onClick={app.loadOlder}
              >
                {app.loading ? 'Loading…' : 'Load older activities'}
              </AsyncButton>
            </div>
          )}

          {tab === 'igpsport' && app.selected.length > 0 && (
            <div className="selection-bar">
              <span>
                <strong>{app.selected.length}</strong>{' '}
                {app.selected.length === 1 ? 'ride' : 'rides'} selected
              </span>
              <button
                className="text-button"
                disabled={app.busy}
                onClick={() => app.setSelected([])}
              >
                Clear
              </button>
              <button
                className="primary"
                disabled={app.busy || !app.status?.capabilities.transfer}
                onClick={() => app.prepare(app.rows.filter((a) => app.selected.includes(a.id)))}
              >
                Send to Garmin
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
