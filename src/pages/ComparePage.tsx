import { AsyncButton, Spinner } from '../components';
import { CompareIcon } from '../icons';
import { useApp } from '../app-context';
import { dateLabel, duration, errorMessage, metric, names } from '../format';
import { distanceGap, dayGap, minuteGap } from '../compare';
import { useState } from 'react';

export function ComparePage() {
  const app = useApp();
  const { status, connectedCount: connected, missing } = app;
  const [tagging, setTagging] = useState<string>();
  const [tagError, setTagError] = useState<{ id: string; message: string }>();

  async function confirmPair(id: string) {
    setTagging(id);
    setTagError(undefined);
    try {
      await app.tagMatch(id);
    } catch (error) {
      setTagError({ id, message: errorMessage(error) });
    } finally {
      setTagging(undefined);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Compare your rides</h1>
          {connected === 2 && app.compare && (
            <p className="subtitle">
              {app.compare.igpTotal} iGPSPORT · {app.compare.garminTotal} Garmin ·{' '}
              {new Date(app.compare.fetchedAt).toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          )}
        </div>
        {connected === 2 && app.compare && (
          <AsyncButton
            className="icon-button refresh-icon"
            aria-label="Compare again"
            title="Compare again"
            busyLabel=""
            busy={app.compareLoading}
            disabled={app.busy}
            onClick={app.loadCompare}
          >
            ↻
          </AsyncButton>
        )}
      </div>

      {!status || connected < 2 ? (
        <div className="empty connect-empty">
          <span className="provider-mark" aria-hidden="true">
            <CompareIcon />
          </span>
          <h2>
            {connected === 0
              ? 'Connect both accounts to start comparing.'
              : `Connect ${names[missing[0]]} to start comparing.`}
          </h2>
          {app.status && missing.length > 0 && (
            <div className="connect-actions">
              {missing.map((provider) => (
                <button
                  key={provider}
                  className="primary"
                  disabled={app.status!.sessions[provider].state === 'unavailable'}
                  onClick={() =>
                    app.status!.sessions[provider].state === 'error'
                      ? void app.refreshStatus()
                      : app.openLogin(provider)
                  }
                >
                  {app.status!.sessions[provider].state === 'error'
                    ? `Retry ${names[provider]}`
                    : `Connect ${names[provider]}`}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : app.compareLoading && !app.compare ? (
        <div className="empty" role="status">
          <Spinner />
          <p>Reading both activity lists…</p>
        </div>
      ) : app.compare ? (
        <>
          <section className="compare-section" aria-labelledby="fresh-title">
            <div className="section-head">
              <h2 id="fresh-title">Not yet seen in Garmin</h2>
              <span>
                {app.compare.fresh.length} {app.compare.fresh.length === 1 ? 'ride' : 'rides'}
              </span>
            </div>
            {!app.compare.fresh.length ? (
              <div className="empty">
                <h3>All caught up</h3>
              </div>
            ) : (
              <div className="compare-grid">
                {app.compare.fresh.map((activity) => (
                  <article className="compare-card" key={activity.id}>
                    <strong className="ride-name">{activity.title}</strong>
                    <span className="ride-meta">
                      {dateLabel(activity)} · {metric(activity.distanceMeters, 0.001, 2)} km ·{' '}
                      {duration(activity)}
                    </span>
                    <button
                      className="primary"
                      disabled={app.busy || !app.status?.capabilities.transfer}
                      onClick={() => app.prepare([activity])}
                    >
                      Send to Garmin
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="compare-section" aria-labelledby="pair-title">
            <div className="section-head">
              <h2 id="pair-title">Likely already in Garmin</h2>
              <span>
                {app.compare.pairs.length} {app.compare.pairs.length === 1 ? 'match' : 'matches'}
              </span>
            </div>
            {!app.compare.pairs.length ? (
              <div className="empty">
                <h3>No close matches</h3>
              </div>
            ) : (
              <div className="compare-grid">
                {app.compare.pairs.map((pair) => (
                  <article className="compare-pair" key={pair.igp.id}>
                    <div className="match-side">
                      <span className="match-side-label">iGPSPORT</span>
                      <strong>{pair.igp.title}</strong>
                      <span>
                        {dateLabel(pair.igp)}
                        <br />
                        {metric(pair.igp.distanceMeters, 0.001, 2)} km · {duration(pair.igp)}
                      </span>
                    </div>
                    <div className="match-side">
                      <span className="match-side-label">Garmin</span>
                      <strong>{pair.garmin.title}</strong>
                      <span>
                        {dateLabel(pair.garmin)}
                        <br />
                        {metric(pair.garmin.distanceMeters, 0.001, 2)} km · {duration(pair.garmin)}
                      </span>
                    </div>
                    <p className="match-note">
                      {dayGap(pair.igp, pair.garmin) === 0 ? 'Same day' : 'One day apart'} ·{' '}
                      {((distanceGap(pair.igp, pair.garmin) ?? 0) / 1000).toLocaleString(
                        undefined,
                        {
                          maximumFractionDigits: 2,
                        },
                      )}{' '}
                      km apart · {minuteGap(pair.igp, pair.garmin)}
                    </p>
                    <div className="match-actions">
                      <a
                        className="text-button"
                        href={`https://connect.garmin.com/modern/activity/${pair.garmin.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open in Garmin ↗
                      </a>
                      <AsyncButton
                        busy={tagging === pair.igp.id}
                        busyLabel="Verifying…"
                        className="secondary slim"
                        disabled={!!tagging || app.busy}
                        onClick={() => confirmPair(pair.igp.id)}
                      >
                        Verify match
                      </AsyncButton>
                    </div>
                    {tagError?.id === pair.igp.id && (
                      <p className="pair-error">{tagError.message}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
            {app.compare.pairs.length > 0 && (
              <p className="form-note">
                We mark matches as synced only after checking the original FIT data.
              </p>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
