/**
 * Request-scoped actor for impersonation-aware audit lines.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestActor = {
  actor: string;
  onBehalfOf?: string;
};

export const requestActorAls = new AsyncLocalStorage<RequestActor>();
