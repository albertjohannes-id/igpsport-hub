import { useRef, useState } from 'react';
import type { Provider } from './api';
import { forgetAccount, recentAccounts } from './recent-accounts';

export function AccountField({
  provider,
  initialValue,
}: {
  provider: Provider;
  initialValue: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [accounts, setAccounts] = useState(() => recentAccounts(provider));
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initialValue);
  const matches = accounts.filter((account) => account.toLowerCase().includes(value.toLowerCase()));
  return (
    <div
      className="recent-account-field"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && accounts.length > 0) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      {accounts.length > 0 && (
        <button
          type="button"
          className="text-button recent-toggle"
          aria-expanded={open}
          aria-controls={open ? 'recent-accounts' : undefined}
          onClick={() => {
            setValue('');
            setOpen(!open);
          }}
        >
          Recent accounts
        </button>
      )}
      <label>
        Email or username
        <input
          ref={input}
          autoFocus
          autoComplete="username"
          name="username"
          id={`${provider}-username`}
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={initialValue}
          required
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      {open && accounts.length > 0 && (
        <div
          id="recent-accounts"
          className="recent-account-list"
          role="group"
          aria-label="Recent accounts"
          onMouseDown={(event) => {
            // Keep input focus until the suggestion click is handled, including in Safari.
            if (event.target instanceof Element && event.target.closest('button')) {
              event.preventDefault();
            }
          }}
        >
          {matches.map((account) => (
            <div className="recent-account-row" key={account}>
              <button
                type="button"
                className="recent-account-choice"
                onClick={() => {
                  const field = input.current;
                  if (!field) return;
                  const password = field.form?.elements.namedItem('password');
                  if (field.value !== account && password instanceof HTMLInputElement)
                    password.value = '';
                  field.value = account;
                  setValue(account);
                  input.current?.focus();
                  setOpen(false);
                }}
              >
                {account}
              </button>
              <button
                type="button"
                aria-label={`Forget ${account}`}
                onClick={() => {
                  forgetAccount(provider, account);
                  input.current?.focus();
                  setAccounts(recentAccounts(provider));
                }}
              >
                ×
              </button>
            </div>
          ))}
          {matches.length === 0 && (
            <p className="form-note">
              No matching recent accounts. Keep typing to use another account.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              forgetAccount(provider);
              input.current?.focus();
              setAccounts([]);
              setOpen(false);
            }}
          >
            Clear recent accounts
          </button>
        </div>
      )}
    </div>
  );
}
