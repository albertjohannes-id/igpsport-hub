import { InstallApp } from './InstallApp';
import { MAX_TRANSFER_BATCH } from './transfer';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AsyncButton, Spinner } from './components';
import { EyeIcon, EyeOffIcon } from './icons';
import { useApp } from './app-context';
import { AccountField } from './AccountField';
import { changelog } from './changelog';
import { dateLabel, duration, durationLabel, metric, names, pending, resendable } from './format';

function Modal({
  title,
  onClose,
  children,
  busy = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else closeRef.current();
      }}
      aria-label={title}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Modals() {
  const app = useApp();
  const hasResends = app.confirm.some(resendable);
  const [fixZones, setFixZones] = useState(true);

  return (
    <>
      {app.login && (
        <Modal
          title={
            app.loginMfa
              ? 'Verify your Garmin account'
              : `Connect ${app.login === 'garmin' ? 'Garmin' : 'iGPSPORT'}`
          }
          onClose={app.closeLogin}
          busy={app.loginBusy}
        >
          <p className="dialog-intro">
            {app.loginMfa
              ? 'Enter the verification code Garmin sent you.'
              : 'The Hub’s server uses your password to sign in. We remember your session without saving your password.'}
          </p>
          <form
            key={app.loginMfa ? 'mfa' : app.login}
            id={app.loginMfa ? 'garmin-mfa' : `${app.login}-login`}
            method="post"
            autoComplete="on"
            onSubmit={(e) => void app.submitLogin(e)}
          >
            {app.loginError && (
              <div className="alert" role="alert">
                {app.loginError}
              </div>
            )}
            {app.loginMfa ? (
              <label>
                Verification code
                <input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  id="garmin-code"
                  name="code"
                  required
                />
              </label>
            ) : (
              <>
                <AccountField key={app.login} provider={app.login} initialValue={app.username} />
                <label className="password-label" htmlFor={`${app.login}-password`}>
                  Password
                </label>
                <div className="password-field">
                  <input
                    aria-label="Password"
                    type={app.showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    id={`${app.login}-password`}
                    name="password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => app.setShowPassword(!app.showPassword)}
                    aria-label={app.showPassword ? 'Hide password' : 'Show password'}
                  >
                    {app.showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={app.rememberUsername}
                    onChange={(event) => app.setRememberUsername(event.target.checked)}
                  />
                  <span>Remember username on this device</span>
                </label>
              </>
            )}
            {!app.loginMfa && (
              <p className="form-note">
                Unofficial connection. Check that autofill selected your {names[app.login]} login.
              </p>
            )}
            <AsyncButton
              type="submit"
              busy={app.loginBusy}
              busyLabel="Connecting…"
              className="primary full"
              disabled={app.loginBusy}
            >
              {app.loginBusy ? 'Connecting…' : app.loginMfa ? 'Verify account' : 'Connect account'}
            </AsyncButton>
          </form>
        </Modal>
      )}

      {app.detail && (
        <Modal title={app.detail.title} onClose={app.closeDetail} busy={app.busy}>
          <p className="dialog-intro">
            {dateLabel(app.detail)} · {names[app.detail.provider]}
            {app.detail.deviceName && ` · ${app.detail.deviceName}`}
          </p>
          {app.detailBusy && (
            <p className="loading-label" role="status">
              <Spinner />
              Loading activity details…
            </p>
          )}
          {app.detailError && (
            <div className="alert" role="alert">
              {app.detailError}
            </div>
          )}
          <dl className="detail-metrics">
            <div>
              <dt>Distance</dt>
              <dd>
                {metric(app.detail.distanceMeters, 0.001, 2)} <small>km</small>
              </dd>
            </div>
            <div>
              <dt>{durationLabel(app.detail)}</dt>
              <dd>{duration(app.detail)}</dd>
            </div>
            <div>
              <dt>Average speed</dt>
              <dd>
                {metric(app.detail.averageSpeedMps, 3.6)} <small>km/h</small>
              </dd>
            </div>
            <div>
              <dt>Ascent</dt>
              <dd>
                {metric(app.detail.ascentMeters, 1, 0)} <small>m</small>
              </dd>
            </div>
            {[
              ['Max speed', app.detail.maxSpeedMps, 3.6, 'km/h'],
              ['Avg heart rate', app.detail.averageHeartRateBpm, 1, 'bpm'],
              ['Max heart rate', app.detail.maxHeartRateBpm, 1, 'bpm'],
              ['Avg cadence', app.detail.averageCadenceRpm, 1, 'rpm'],
              ['Max cadence', app.detail.maxCadenceRpm, 1, 'rpm'],
              ['Energy', app.detail.caloriesKcal, 1, 'kcal'],
            ]
              .filter(([, value]) => value != null)
              .map(([label, value, factor, unit]) => (
                <div key={String(label)}>
                  <dt>{label}</dt>
                  <dd>
                    {metric(value as number, factor as number, factor === 1 ? 0 : 1)}{' '}
                    <small>{unit}</small>
                  </dd>
                </div>
              ))}
            {app.detail.elapsedSeconds != null && (
              <div>
                <dt>Elapsed time</dt>
                <dd>{duration({ ...app.detail, movingSeconds: null, timerSeconds: null })}</dd>
              </div>
            )}
          </dl>
          {app.detail.provider === 'igpsport' ? (
            <>
              {['received', 'unconfirmed'].includes(app.detail.syncStatus) ? (
                <AsyncButton
                  busy={app.busy}
                  busyLabel="Checking Garmin…"
                  className="primary full"
                  disabled={app.busy}
                  onClick={() => {
                    const activity = app.detail;
                    app.closeDetail();
                    if (activity) app.checkTransfer(activity);
                  }}
                >
                  Check Garmin status
                </AsyncButton>
              ) : (
                <button
                  className="primary full"
                  disabled={
                    app.busy ||
                    app.detailBusy ||
                    pending(app.detail) ||
                    !app.status?.capabilities.transfer
                  }
                  onClick={() => {
                    if (app.detail) app.prepare([app.detail]);
                  }}
                >
                  {resendable(app.detail) ? 'Re-send to Garmin' : 'Send to Garmin'}
                </button>
              )}
            </>
          ) : (
            <>
              <a
                className="primary full button-link"
                href={`https://connect.garmin.com/modern/activity/${app.detail.id}`}
                target="_blank"
                rel="noreferrer"
              >
                View in Garmin ↗
              </a>
            </>
          )}
        </Modal>
      )}

      {app.confirm.length > 0 && (
        <Modal title="Sync to Garmin" onClose={() => app.setConfirm([])} busy={app.busy}>
          <ul className="sync-rides">
            {app.confirm.map((ride) => (
              <li key={ride.id}>
                <strong>{ride.title}</strong>
                <span>
                  {dateLabel(ride)}
                  {ride.distanceMeters != null && ` · ${metric(ride.distanceMeters, 0.001, 2)} km`}
                  {resendable(ride) && ' · Previously synced'}
                </span>
              </li>
            ))}
          </ul>
          {hasResends && (
            <p className="dialog-warning" role="alert">
              Syncing again may create duplicates if the original rides are still in Garmin.
            </p>
          )}
          {app.status?.mode === 'local' && (
            <label className="check-row">
              <input
                type="checkbox"
                disabled={app.busy}
                checked={fixZones}
                onChange={(event) => setFixZones(event.target.checked)}
              />
              <span>
                Adjust heart rate zones
                <small>Restores Zone 1 in Garmin’s Time in Zones chart.</small>
              </span>
            </label>
          )}
          <p className="sync-note" role="status">
            {app.busy && app.confirm.length > 1
              ? app.progress
              : 'Keep this page open until sync finishes.'}
          </p>
          <div className="dialog-actions">
            <button className="secondary" disabled={app.busy} onClick={() => app.setConfirm([])}>
              Cancel
            </button>
            <AsyncButton
              busy={app.busy}
              busyLabel="Syncing…"
              className="primary"
              disabled={app.busy}
              onClick={() => app.runTransfer(app.confirm, fixZones, hasResends)}
            >
              {hasResends ? 'Sync again' : 'Sync'}
            </AsyncButton>
          </div>
        </Modal>
      )}

      {app.helpOpen && (
        <Modal title="How to use iGPSPORT Hub" onClose={app.closeHelp}>
          <ol className="steps-modal">
            <li>Connect your iGPSPORT and Garmin accounts.</li>
            <li>Select up to {MAX_TRANSFER_BATCH} rides in the iGPSPORT tab.</li>
            <li>Choose “Send to Garmin”, review your selection and confirm with “Sync”.</li>
          </ol>
          <p className="form-note">
            The Hub checks for duplicates and verifies each upload. Your original rides stay in
            iGPSPORT.
          </p>
          <InstallApp />
          <div className="dialog-actions">
            <button className="primary" onClick={app.closeHelp}>
              Got it
            </button>
          </div>
          <p className="howto-hint">
            <button
              className="text-button"
              onClick={() => {
                app.closeHelp();
                app.openChangelog();
              }}
            >
              See what's new
            </button>
          </p>
        </Modal>
      )}

      {app.changelogOpen && (
        <Modal title="What's new" onClose={app.closeChangelog}>
          <ul className="changelog-list">
            {changelog.map((entry, index) => (
              <li key={entry.version}>
                <div className="changelog-version">
                  <strong>v{entry.version}</strong>
                  {index === 0 && entry.version === __APP_VERSION__ && (
                    <span className="changelog-current">installed</span>
                  )}
                  {entry.date && <span className="changelog-date">{entry.date}</span>}
                </div>
                <ul>
                  {entry.changes.map((change, line) => (
                    <li key={line}>{change}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="dialog-actions">
            <button className="primary" onClick={app.closeChangelog}>
              Close
            </button>
          </div>
        </Modal>
      )}

      {app.disconnect && (
        <Modal
          title={`Disconnect ${names[app.disconnect]}?`}
          onClose={() => app.setDisconnect(undefined)}
          busy={app.busy}
        >
          <p className="dialog-intro">
            This removes the saved session from this browser. Your activities stay in your account.
          </p>
          <div className="dialog-actions">
            <button
              className="secondary"
              disabled={app.busy}
              onClick={() => app.setDisconnect(undefined)}
            >
              Cancel
            </button>
            <AsyncButton
              busy={app.busy}
              busyLabel="Disconnecting…"
              className="primary"
              disabled={app.busy}
              onClick={() => void app.disconnectAccount()}
            >
              Disconnect
            </AsyncButton>
          </div>
        </Modal>
      )}
    </>
  );
}
