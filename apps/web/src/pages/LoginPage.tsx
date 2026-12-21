import { FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../shared/hooks/useAuth';
import { authStore, type AuthUser } from '../shared/stores/auth-store';
import { useTheme } from '../shared/stores/theme-store';
import { api, ApiError } from '../shared/services/api';
import { toast } from '../shared/stores/toast-store';
import { bindInput } from './bind-handlers';
import {
  Alert,
  FeatureIcon,
  Field,
  FormActions,
  FormLayout,
  PasswordInput,
  buttonClassName } from '../shared/components/ui';
import {
  LOCALES,
  LOCALE_LABELS,
  normalizeLocale,
  setAppLocale,
  type LocaleCode,
} from '../shared/lib/i18n';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const { preference: themePref, resolved: themeResolved, toggle: toggleTheme } = useTheme();
  const nav = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fromState = (location.state as { from?: string } | null)?.from;
  const fromQuery = searchParams.get('from');
  const from = fromState || fromQuery || '/';
  const sessionExpired = searchParams.get('reason') === 'session';

  // Never pre-fill credentials — empty fields for production login.
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [passkeySession, setPasskeySession] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  async function onPasskeySignIn() {
    setError(null);
    if (
      typeof window === 'undefined' ||
      typeof window.PublicKeyCredential === 'undefined' ||
      !window.isSecureContext
    ) {
      setError(t('login.passkeyUnsupported'));
      return;
    }
    setPasskeyBusy(true);
    try {
      const begin = await api.requestRaw<{
        ok: boolean;
        challengeId?: string;
        options?: unknown;
        notes?: string[];
      }>('/api/v1/auth/webauthn/login/begin', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim() || undefined }),
      });
      if (!begin.ok || !begin.challengeId || !begin.options) {
        setError(begin.notes?.[0] || t('login.passkeyFailed'));
        return;
      }
      const { startAuthentication } = await import('@simplewebauthn/browser');
      const assertion = await startAuthentication({ optionsJSON: begin.options as never });
      const finish = await api.requestRaw<{
        ok: boolean;
        token?: string;
        user?: AuthUser & { mustChangePassword?: boolean };
        mustEnrollTotp?: boolean;
        mustChangePassword?: boolean;
        notes?: string[];
      }>('/api/v1/auth/webauthn/login/finish', {
        method: 'POST',
        body: JSON.stringify({
          challengeId: begin.challengeId,
          response: assertion,
        }),
      });
      if (!finish.ok || !finish.token || !finish.user) {
        setError(finish.notes?.[0] || t('login.passkeyFailed'));
        return;
      }
      authStore.setSession(finish.token, finish.user);
      try {
        const me = await api.requestRaw<{ capabilities?: string[] }>('/api/v1/auth/me');
        if (Array.isArray(me.capabilities)) authStore.setCapabilities(me.capabilities);
      } catch {
        /* ignore */
      }
      if (finish.mustEnrollTotp) {
        nav('/security', { replace: true });
        return;
      }
      if (finish.mustChangePassword || finish.user.mustChangePassword) {
        setPasskeySession(true);
        setMustChange(true);
        return;
      }
      nav(from === '/login' ? '/' : from, { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.name !== 'NotAllowedError' ? err.message : t('login.passkeyFailed'));
    } finally {
      setPasskeyBusy(false);
    }
  }

  const sessionBanner = useMemo(
    () =>
      sessionExpired
        ? t('errors.auth.sessionExpired', {
            defaultValue: t('login.sessionExpired', {
              defaultValue: 'Session expired; sign in again' }) })
        : null,
    [sessionExpired, t],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await login(username, password, totp || undefined);
      if (res.mustEnrollTotp) {
        nav('/security', { replace: true });
        return;
      }
      if (res.mustChangePassword || res.user?.mustChangePassword) {
        setPasskeySession(false);
        setMustChange(true);
        setError(null);
        return;
      }
      nav(from === '/login' ? '/' : from, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('login.failed');
      let totpRequired = false;
      if (err instanceof ApiError) {
        if (
          err.needsTotp ||
          err.code === 'YSK_TOTP_REQUIRED' ||
          (err.details &&
            typeof err.details === 'object' &&
            (err.details as { needsTotp?: boolean }).needsTotp)
        ) {
          totpRequired = true;
        }
      } else if (
        /needsTotp|TOTP|2FA|YSK_TOTP|authenticator/i.test(String(msg))
      ) {
        // Legacy backends without code field
        totpRequired = true;
      }
      if (totpRequired) {
        setNeedsTotp(true);
        // First step: only show the info hint + TOTP field — not a second red banner.
        // Wrong/missing code after the field is visible still shows a single error.
        if (!needsTotp && !totp.trim()) {
          setError(null);
        } else {
          setError(msg);
        }
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== newPassword2) {
      setError(t('login.passwordMismatch'));
      return;
    }
    setLoading(true);
    try {
      await api.changePassword(password, newPassword);
      const curToken = authStore.getToken();
      const curUser = authStore.getUser();
      if (curToken && curUser) {
        authStore.setSession(curToken, { ...curUser, mustChangePassword: false });
      }
      toast.ok(t('login.passwordChanged'));
      nav(from === '/login' ? '/' : from, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('login.failed');
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page" key={normalizeLocale(i18n.language)}>
      <div className="arch-grid-guides" aria-hidden>
        <div className="arch-grid-guides__inner">
          <div className="arch-grid-guides__col" />
          <div className="arch-grid-guides__col" />
          <div className="arch-grid-guides__col" />
          <div className="arch-grid-guides__col" />
          <div className="arch-grid-guides__col" />
        </div>
      </div>

      <div className="login-shell">
        <section className="login-hero">
          <div className="login-hero__top">
            <a
              className="login-hero__brand"
              href="https://ysk.hk/"
              target="_blank"
              rel="noreferrer"
            >
              <img src="/logo.svg" alt="YSK Limited" width={36} height={36} />
              <span className="arch-wordmark">
                YSK<span className="arch-wordmark__accent">.SERVER</span>
              </span>
            </a>
          </div>

          <div className="login-hero__body">
            <div className="login-hero__eyebrow">
              {t('company', { defaultValue: 'YSK Limited' })}
            </div>
            <h1 className="login-hero__title">{t('login.title')}</h1>
            <p className="login-hero__sub">{t('login.subtitle')}</p>
          </div>

          <div className="login-hero__meta">
            <span>YSK.HK</span>
            <span>MIT</span>
            <span>{t('legal.hubTitle')}</span>
          </div>
        </section>

        <section className="login-panel">
          <div className="login-card">
            <div className="login-card__brand">
              <div className="arch-eyebrow">YSK.SERVER</div>
              <div className="login-card__tools">
                <label className="login-card__lang">
                  <span className="sr-only">{t('common.language')}</span>
                  <select
                    className="shell__lang-select"
                    value={normalizeLocale(i18n.language)}
                    onChange={(e) => setAppLocale(e.target.value as LocaleCode, { syncServer: false })}
                    title={t('common.switchLanguage')}
                    aria-label={t('common.language')}
                  >
                    {LOCALES.map((code) => (
                      <option key={code} value={code}>
                        {LOCALE_LABELS[code]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="theme-btn"
                  onClick={toggleTheme}
                  title={`${t('nav.themeToggle')} (${t(
                    themePref === 'system'
                      ? 'nav.themeSystem'
                      : themePref === 'dark'
                        ? 'nav.themeDark'
                        : 'nav.themeLight',
                  )})`}
                  aria-label={t('nav.themeToggle')}
                >
                  <FeatureIcon
                    name={
                      themePref === 'system'
                        ? 'themeSystem'
                        : themeResolved === 'dark'
                          ? 'moon'
                          : 'sun'
                    }
                    size={16}
                  />
                </button>
              </div>
            </div>

            {sessionBanner ? <Alert variant="info">{sessionBanner}</Alert> : null}
            {/* One alert only: prefer error; otherwise TOTP prompt when field is revealed. */}
            {error ? (
              <Alert variant="error">{error}</Alert>
            ) : needsTotp ? (
              <Alert variant="info">{t('login.totpRequired')}</Alert>
            ) : null}

            {mustChange ? (
            <form className="login-card__form" onSubmit={(e) => void onChangePassword(e)}>
              <Alert variant="info">{t('errors.auth.mustChangePassword')}</Alert>
              <FormLayout>
                {passkeySession ? (
                  <Field label={t('security.currentPassword')} htmlFor="current-password" flush>
                    <PasswordInput
                      id="current-password"
                      value={password}
                      onChange={bindInput(setPassword)}
                      autoComplete="current-password"
                    />
                  </Field>
                ) : null}
                <Field label={t('login.newPassword')} htmlFor="new-password" flush required>
                  <PasswordInput
                    id="new-password"
                    value={newPassword}
                    onChange={bindInput(setNewPassword)}
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </Field>
                <Field label={t('login.newPasswordAgain')} htmlFor="new-password2" flush required>
                  <PasswordInput
                    id="new-password2"
                    value={newPassword2}
                    onChange={bindInput(setNewPassword2)}
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </Field>
              </FormLayout>
              <FormActions>
                <button
                  type="submit"
                  className={`${buttonClassName({ variant: 'primary', fullWidth: true })} btn-wipe btn-wipe--ink`}
                  disabled={loading}
                  title={loading ? t('login.submitting') : t('login.changePassword')}
                >
                  <span>{loading ? t('login.submitting') : t('login.changePassword')}</span>
                  <span aria-hidden>→</span>
                </button>
              </FormActions>
            </form>
            ) : (
            <form className="login-card__form" onSubmit={(e) => void onSubmit(e)}>
              <FormLayout>
                <Field label={t('login.username')} htmlFor="username" flush required>
                  <input
                    id="username"
                    value={username}
                    onChange={bindInput(setUsername)}
                    autoComplete="username"
                    required
                  />
                </Field>
                <Field label={t('login.password')} htmlFor="password" flush required>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={bindInput(setPassword)}
                    autoComplete="current-password"
                    required
                  />
                </Field>
                {needsTotp || totp ? (
                  <Field
                    label={t('login.totpLabel')}
                    htmlFor="totp"
                    hint={t('login.totpHint')}
                    flush
                  >
                    <input
                      id="totp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={totp}
                      onChange={bindInput(setTotp)}
                      placeholder="000000"
                      maxLength={6}
                    />
                  </Field>
                ) : null}
              </FormLayout>
              <FormActions>
                <button
                  type="submit"
                  className={`${buttonClassName({ variant: 'primary', size: 'lg', fullWidth: true })} btn-wipe btn-wipe--ink`}
                  disabled={loading || passkeyBusy}
                  title={loading ? t('login.submitting') : t('login.submit')}
                >
                  <span>{loading ? t('login.submitting') : t('login.submit')}</span>
                  <span aria-hidden>→</span>
                </button>
              </FormActions>
              <div className="login-divider">{t('login.passkeyDivider')}</div>
              <button
                type="button"
                className={buttonClassName({ variant: 'secondary', size: 'lg', fullWidth: true })}
                disabled={loading || passkeyBusy}
                title={t('login.passkeySubmit')}
                onClick={() => void onPasskeySignIn()}
              >
                <FeatureIcon name="passkey" size={17} />
                <span>{passkeyBusy ? t('login.submitting') : t('login.passkeySubmit')}</span>
              </button>
            </form>
            )}
          </div>
        </section>
      </div>

      <footer className="arch-footer arch-footer--compact">
        <div className="arch-footer__bar">
          <div className="arch-shell arch-footer__bar-inner">
            <div>
              {t('files.publicSharePoweredPrefix', { defaultValue: 'Powered by ' })}
              <a href="https://ysk.hk/" target="_blank" rel="noreferrer">
                {t('company', { defaultValue: 'YSK Limited' })}
              </a>
              {t('files.publicSharePoweredSuffix', { defaultValue: '' })}
            </div>
            <div className="u-flex-gap">
              <Link to="/legal/terms">{t('legal.terms')}</Link>
              <Link to="/legal/privacy">{t('legal.privacy')}</Link>
              <Link to="/legal/disclaimer">{t('legal.disclaimer')}</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
