import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FeatureIcon } from './FeatureIcon';

export interface WorkspaceSwitcherItem {
  to: string;
  label: string;
  icon?: string;
  exact?: boolean;
}

export interface WorkspaceSwitcherProps {
  items: WorkspaceSwitcherItem[];
  ariaLabel?: string;
  className?: string;
}

export function WorkspaceSwitcher({
  items,
  ariaLabel,
  className,
}: WorkspaceSwitcherProps) {
  return (
    <nav
      className={`workspace-switcher u-mb-3${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.exact !== false}
          className={({ isActive }) =>
            `workspace-switcher__pill${isActive ? ' is-active' : ''}`
          }
        >
          {item.icon ? <FeatureIcon name={item.icon} size={15} /> : null}
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** 8-language Runtime Matrix Switcher Pill Bar */
export function RuntimeWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.sections.runtimes')}
      items={[
        { to: '/runtimes/node', icon: 'node', label: t('nav.node') },
        { to: '/runtimes/php', icon: 'php', label: t('nav.php') },
        { to: '/runtimes/python', icon: 'python', label: t('nav.python') },
        { to: '/runtimes/go', icon: 'go', label: t('nav.go') },
        { to: '/runtimes/rust', icon: 'rust', label: t('nav.rust') },
        { to: '/runtimes/java', icon: 'java', label: t('nav.java') },
        { to: '/runtimes/kotlin', icon: 'kotlin', label: t('nav.kotlin') },
        { to: '/runtimes/bun', icon: 'bun', label: t('nav.bun') },
      ]}
    />
  );
}

/** Database Workspace Switcher: Data & Users <-> Service & Tuning <-> HA Clusters */
export function DatabaseWorkspaceBar({
  engine,
}: {
  engine?: 'mysql' | 'mariadb' | 'postgres' | 'redis';
}) {
  const { t } = useTranslation();
  if (!engine) {
    return (
      <WorkspaceSwitcher
        ariaLabel={t('nav.sections.databases')}
        items={[
          { to: '/databases/mariadb', icon: 'mariadb', label: t('nav.mariadb') },
          { to: '/databases/mysql', icon: 'mysql', label: t('nav.mysql') },
          { to: '/databases/postgres', icon: 'postgres', label: t('nav.postgres') },
          { to: '/databases/redis', icon: 'redis', label: t('nav.redis') },
          { to: '/cluster', icon: 'cluster', label: t('nav.cluster') },
        ]}
      />
    );
  }
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.sections.databases')}
      items={[
        {
          to: `/databases/${engine}`,
          icon: engine,
          label: `${t(`nav.${engine}`)} · ${t('common.database')}`,
        },
        {
          to: `/databases/${engine}/service`,
          icon: 'gear',
          label: t('db.serviceSettings'),
        },
        {
          to: '/cluster',
          icon: 'cluster',
          label: t('nav.cluster'),
        },
      ]}
    />
  );
}

/** Files <-> Public Files quick switcher */
export function FilesWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.sections.files')}
      items={[
        { to: '/files', icon: 'files', label: t('nav.files') },
        { to: '/files/public', icon: 'publicFiles', label: t('nav.publicFiles') },
      ]}
    />
  );
}

/** System Hub: Host | Panel Service | Readiness | Migration */
export function SystemWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.sections.system')}
      items={[
        { to: '/system', icon: 'systemIndex', label: t('system.hostConsole') },
        { to: '/system/unit', icon: 'systemd', label: t('system.scUnit') },
        { to: '/system/readiness', icon: 'readiness', label: t('nav.readiness') },
        { to: '/system/migrate', icon: 'migrate', label: t('nav.migrate') },
      ]}
    />
  );
}

/** Defense Hub: Overview | Firewall UFW | Fail2ban */
export function DefenseWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.protection')}
      items={[
        { to: '/protection', icon: 'protection', label: t('nav.protection') },
        { to: '/protection/firewall', icon: 'firewall', label: t('nav.firewall') },
        { to: '/protection/fail2ban', icon: 'fail2ban', label: t('nav.fail2ban') },
      ]}
    />
  );
}

/** Security & MFA <-> Team & RBAC */
export function SecurityWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.sections.security')}
      items={[
        { to: '/security', icon: 'security', label: t('nav.security') },
        { to: '/users', icon: 'users', label: t('nav.users') },
      ]}
    />
  );
}

/** Metrics & Processes <-> Log Explorer */
export function ObservabilityWorkspaceBar() {
  const { t } = useTranslation();
  return (
    <WorkspaceSwitcher
      ariaLabel={t('nav.metrics')}
      items={[
        { to: '/metrics', icon: 'metrics', label: t('nav.metrics') },
        { to: '/logs', icon: 'logs', label: t('nav.logs') },
      ]}
    />
  );
}
