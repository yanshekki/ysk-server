import type { ReactNode } from 'react';

export interface FeatureIconProps {
  /** Feature key from features.ts or semantic UI icon name */
  name: string;
  size?: number;
  className?: string;
}

function renderPaths(name: string): ReactNode {
  switch (name) {
    case 'dashboard':
      return (
        <>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </>
      );
    case 'projects':
    case 'site':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18" />
          <path d="M7 6.5h.01M10 6.5h.01" />
        </>
      );
    case 'email':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </>
      );
    case 'files':
    case 'publicFiles':
      return (
        <>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          {name === 'publicFiles' ? <path d="M12 11v5M9.5 13.5h5" /> : null}
        </>
      );
    case 'ftp':
    case 'migrate':
      return (
        <>
          <path d="M17 4l4 4-4 4" />
          <path d="M3 8h18" />
          <path d="M7 20l-4-4 4-4" />
          <path d="M21 16H3" />
        </>
      );
    case 'btTracker':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <circle cx="5" cy="6" r="2" />
          <circle cx="19" cy="6" r="2" />
          <circle cx="12" cy="20" r="2" />
          <path d="M6.7 7.2 9.8 10M17.3 7.2 14.2 10M12 15v3" />
        </>
      );
    case 'mysql':
      return (
        <>
          <ellipse cx="11" cy="5" rx="7" ry="2.6" />
          <path d="M4 5v12c0 1.44 3.13 2.6 7 2.6 1.5 0 2.9-.18 4-.5M18 5v4.5" />
          <path d="M14.5 14.5c1.5-2 4.2-2.2 6.5-.5-1.4.6-2.4 1.7-2.8 3.2-1.2-1.2-2.3-1.4-3.7-2.7Z" />
        </>
      );
    case 'mariadb':
      return (
        <>
          <ellipse cx="12" cy="5" rx="8" ry="2.8" />
          <path d="M4 5v13c0 1.55 3.58 2.8 8 2.8s8-1.25 8-2.8V5" />
          <path d="M8.5 15.8v-4.2l3.5 2.8 3.5-2.8v4.2" />
        </>
      );
    case 'postgres':
      return (
        <>
          <ellipse cx="12" cy="5" rx="8" ry="2.8" />
          <path d="M4 5v6c0 1.55 3.58 2.8 8 2.8s8-1.25 8-2.8V5" />
          <path d="M4 11v6c0 1.55 3.58 2.8 8 2.8 1.9 0 3.7-.25 5-.65" />
          <path d="M17.5 13.5v4.2a1.8 1.8 0 0 0 3.4.8" />
        </>
      );
    case 'database':
      return (
        <>
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </>
      );
    case 'redis':
      return (
        <>
          <polygon points="12 3 21 8 12 13 3 8 12 3" />
          <path d="m3 12 9 5 9-5" />
          <path d="m3 16 9 5 9-5" />
        </>
      );
    case 'cluster':
      return (
        <>
          <rect x="9" y="3" width="6" height="5" rx="1" />
          <rect x="3" y="16" width="6" height="5" rx="1" />
          <rect x="15" y="16" width="6" height="5" rx="1" />
          <path d="M12 8v4M6 16v-4h12v4" />
        </>
      );
    case 'dns':
      return (
        <>
          <rect x="3" y="3" width="18" height="6" rx="1.5" />
          <circle cx="6.5" cy="6" r="0.8" fill="currentColor" />
          <path d="M10 6h7M12 9v4M6 17v-4h12v4" />
          <circle cx="6" cy="19" r="2" />
          <circle cx="12" cy="19" r="2" />
          <circle cx="18" cy="19" r="2" />
        </>
      );
    case 'cdn':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8M3.6 15h16.8" />
          <path d="M12 3a14.5 14.5 0 0 0 0 18 14.5 14.5 0 0 0 0-18Z" />
        </>
      );
    case 'ssl':
      return (
        <>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          <path d="m10 16 1.5 1.5 3-3" />
        </>
      );
    case 'vpn':
      return (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <circle cx="12" cy="10.5" r="2" />
          <path d="M12 12.5V16m0-1.5h1.8" />
        </>
      );
    case 'nginx':
      return (
        <>
          <rect x="2.5" y="9" width="5" height="6" rx="1.2" />
          <circle cx="19" cy="6.5" r="2.2" />
          <circle cx="19" cy="17.5" r="2.2" />
          <path d="M7.5 12h4l5.3-4.5M11.5 12l5.3 4.5" />
        </>
      );
    case 'apache':
      return (
        <>
          <path d="M20.2 3.8a3.2 3.2 0 0 0-4.5 0L6 13.5V18h4.5l9.7-9.7a3.2 3.2 0 0 0 0-4.5Z" />
          <path d="M3 21l6-6M13.5 8.5l2 2" />
        </>
      );
    case 'node':
      return (
        <>
          <polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7 12 2" />
          <path d="M9 15V9l6 6V9" />
        </>
      );
    case 'php':
      return (
        <>
          <ellipse cx="12" cy="12" rx="10" ry="6.5" />
          <path d="M7.5 14.5V9.5h2a1.5 1.5 0 0 1 0 3h-2M14.5 14.5V9.5h2a1.5 1.5 0 0 1 0 3h-2M12 9.5v5" />
        </>
      );
    case 'python':
      return (
        <>
          <path d="M12 3H9a3 3 0 0 0-3 3v3h6v1.5H5A2.5 2.5 0 0 0 2.5 13v2A2.5 2.5 0 0 0 5 17.5h1" />
          <path d="M12 21h3a3 3 0 0 0 3-3v-3h-6v-1.5h7a2.5 2.5 0 0 0 2.5-2.5V9A2.5 2.5 0 0 0 19 6.5h-1" />
          <circle cx="9" cy="6" r="0.6" fill="currentColor" />
          <circle cx="15" cy="18" r="0.6" fill="currentColor" />
        </>
      );
    case 'go':
      return (
        <>
          <path d="M2 9h4M1 12h5M3 15h3" />
          <circle cx="14.5" cy="12" r="6.5" />
          <path d="M17.5 10.5a3 3 0 1 0 0 3h-2.5" />
        </>
      );
    case 'rust':
      return (
        <>
          <circle cx="12" cy="12" r="7" />
          <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
          <path d="M10 15V9h2.5a1.8 1.8 0 0 1 0 3.6H10m2.2 0L14.5 15" />
        </>
      );
    case 'java':
      return (
        <>
          <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z" />
          <path d="M16 11h2a2 2 0 0 1 0 4h-2" />
          <path d="M8.5 3.5c0 1.4 1.3 1.4 1.3 2.8S8.5 7.5 8.5 8M12.5 3.5c0 1.4 1.3 1.4 1.3 2.8s-1.3 1.2-1.3 1.7" />
          <path d="M4 21h13" />
        </>
      );
    case 'kotlin':
      return (
        <>
          <polygon points="4 4 20 4 12 12 20 20 4 20 4 4" />
          <path d="M4 12 12 4" />
        </>
      );
    case 'bun':
      return (
        <>
          <path d="M4 14.5C4 9.5 7.5 6 12 5c4.5 1 8 4.5 8 9.5 0 2.8-3.2 4.5-8 4.5s-8-1.7-8-4.5Z" />
          <path d="M10.5 5.3 12 7.5l1.5-2.2" />
          <circle cx="9.5" cy="13.5" r="0.7" fill="currentColor" />
          <circle cx="14.5" cy="13.5" r="0.7" fill="currentColor" />
        </>
      );
    case 'runtimes':
      return (
        <>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
          <line x1="14" y1="4" x2="10" y2="20" />
        </>
      );
    case 'docker':
    case 'systemd':
      return (
        <>
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </>
      );
    case 'validators':
      return (
        <>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </>
      );
    case 'protection':
    case 'security':
      return (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          {name === 'security' ? <path d="m9 12 2 2 4-4" /> : null}
        </>
      );
    case 'vnc':
    case 'hostBrowse':
      return (
        <>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </>
      );
    case 'users':
      return (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      );
    case 'metrics':
      return (
        <>
          <path d="M3 3v18h18" />
          <path d="m7 15 4-4 3 3 5-6" />
        </>
      );
    case 'network':
      return (
        <>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M1.42 9a16 16 0 0 1 21.16 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="20" r="1" />
        </>
      );
    case 'logs':
      return (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6M8 13h8M8 17h6" />
        </>
      );
    case 'terminal':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="m7 9 3 3-3 3M13 15h4" />
        </>
      );
    case 'cron':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </>
      );
    case 'backups':
      return (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </>
      );
    case 'updates':
      return (
        <>
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </>
      );
    case 'readiness':
    case 'check':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </>
      );
    case 'support':
      return (
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </>
      );
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </>
      );
    case 'moon':
      return <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />;
    case 'themeSystem':
      return (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4M9.5 4l5 12" />
        </>
      );
    case 'firewall':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9.5h18M3 14.5h18M9 4v5.5M15 9.5v5M9 14.5V20" />
        </>
      );
    case 'fail2ban':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m5.7 5.7 12.6 12.6" />
        </>
      );
    case 'passkey':
      return (
        <>
          <circle cx="8" cy="15" r="4" />
          <path d="m10.85 12.15 8.15-8.15M16 7l3 3M18 4l2 2" />
        </>
      );
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'star':
      return (
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      );
    case 'mysqlService':
    case 'mariadbService':
    case 'postgresService':
    case 'redisService':
    case 'services':
    case 'systemIndex':
    case 'gear':
    default:
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </>
      );
  }
}

export function FeatureIcon({ name, size = 17, className }: FeatureIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      className={className ? `ysk-icon ${className}` : 'ysk-icon'}
      aria-hidden="true"
    >
      {renderPaths(name)}
    </svg>
  );
}
