/**
 * CLI: docker — engine, containers, images, compose, prune.
 */
import {
  dockerComposeAction,
  dockerComposeLogs,
  dockerContainerAction,
  dockerContainerLogs,
  dockerCreateNetwork,
  dockerCreateVolume,
  dockerEngineControl,
  dockerEngineStatus,
  dockerPrune,
  dockerPull,
  dockerExec,
  dockerRemoveImage,
  dockerRemoveNetwork,
  dockerRemoveVolume,
  dockerRun,
  dockerSystemDf,
  getDockerDaemonSettings,
  inspectDocker,
  listDockerComposeProjects,
  listDockerContainers,
  listDockerImages,
  listDockerNetworks,
  listDockerVolumes,
} from 'ysk-server-core';
import {
  isDockerComposeAction,
  isDockerContainerAction,
  isDockerEngineAction,
  tl,
  type DockerRestartPolicy,
  type DockerRunRequest,
} from 'ysk-server-shared';
import { cliPositionals, getOptAll } from '../cli-argv.js';
import type { AppContext } from '../app-context.js';
import type { CliHelpers } from './cmd-vpn.js';

function parseDockerPortSpec(raw: string): NonNullable<DockerRunRequest['ports']>[number] {
  let body = raw.trim();
  let proto: 'tcp' | 'udp' = 'tcp';
  if (body.endsWith('/udp')) {
    proto = 'udp';
    body = body.slice(0, -4);
  } else if (body.endsWith('/tcp')) {
    body = body.slice(0, -4);
  }
  const parts = body.split(':');
  if (parts.length === 2) {
    return { host: Number(parts[0]), container: Number(parts[1]), proto };
  }
  if (parts.length === 3) {
    return {
      bind: parts[0] as '127.0.0.1' | '0.0.0.0',
      host: Number(parts[1]),
      container: Number(parts[2]),
      proto,
    };
  }
  return { host: 0, container: 0, proto };
}

export async function runDockerCommand(
  ctx: AppContext,
  args: string[],
  _json: boolean,
  h: CliHelpers,
): Promise<number> {
  void _json;
  const tokens = cliPositionals(args);
  const sub = tokens[1] ?? 'status';
  if (sub === 'help' || h.hasFlag(args, '--help') || h.hasFlag(args, '-h')) {
    const usage = `${tl('docker.cli.usage')}`;
    if (h.hasFlag(args, '--json')) {
      h.printJson({ ok: true, command: 'docker', usage });
    } else {
      process.stderr.write(`${usage}\n`);
    }
    return 0;
  }
  const execute = h.wantsHostExecute(args) && ctx.host.executeEnabled();
  const base = { host: ctx.host, dataDir: ctx.dataDir, execute };

  if (sub === 'status') {
    h.printJson({
      ok: true,
      status: await dockerEngineStatus({ host: ctx.host, dataDir: ctx.dataDir }),
      executeEnabled: ctx.host.executeEnabled(),
      isRoot: ctx.host.isRoot(),
    });
    return 0;
  }

  if (sub === 'ps') {
    h.printJson({
      ok: true,
      items: await listDockerContainers({ host: ctx.host, all: !h.hasFlag(args, '--running') }),
    });
    return 0;
  }

  if (sub === 'images' || sub === 'rmi') {
    const act = sub === 'rmi' ? 'rm' : (tokens[2] ?? 'ls');
    if (act === 'ls' || act === 'list') {
      h.printJson({ ok: true, items: await listDockerImages(ctx.host) });
      return 0;
    }
    if (act === 'rm' || act === 'remove' || act === 'delete' || act === 'rmi') {
      const id =
        h.getOpt(args, '--id') ??
        h.getOpt(args, '--image') ??
        h.getOpt(args, '--name') ??
        (sub === 'rmi' ? tokens[2] : tokens[3]) ??
        '';
      if (!id) {
        process.stderr.write('Usage: ysk-server docker images rm --id|--image IMAGE_OR_ID [--execute]\n');
        return 2;
      }
      const result = await dockerRemoveImage({ ...base, id });
      h.printJson(result);
      return h.exitFromResult(result);
    }
    process.stderr.write('Usage: ysk-server docker images [ls|rm --id IMAGE_OR_ID] [--execute]\n');
    return 2;
  }

  if (sub === 'volumes') {
    const act = tokens[2] ?? 'ls';
    if (act === 'ls' || act === 'list') {
      h.printJson({ ok: true, items: await listDockerVolumes({ host: ctx.host }) });
      return 0;
    }
    if (act === 'create' || act === 'add') {
      const name = h.getOpt(args, '--name') ?? tokens[3] ?? '';
      if (!name) {
        process.stderr.write('Usage: ysk-server docker volumes create --name NAME [--execute]\n');
        return 2;
      }
      const result = await dockerCreateVolume({ ...base, name });
      h.printJson(result);
      return h.exitFromResult(result);
    }
    if (act === 'rm' || act === 'remove' || act === 'delete') {
      const name = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[3] ?? '';
      if (!name) {
        process.stderr.write('Usage: ysk-server docker volumes rm --name NAME [--execute]\n');
        return 2;
      }
      const result = await dockerRemoveVolume({ ...base, name });
      h.printJson(result);
      return h.exitFromResult(result);
    }
    process.stderr.write('Usage: ysk-server docker volumes [ls|create|rm] [--name NAME] [--execute]\n');
    return 2;
  }

  if (sub === 'networks') {
    const act = tokens[2] ?? 'ls';
    if (act === 'ls' || act === 'list') {
      h.printJson({ ok: true, items: await listDockerNetworks({ host: ctx.host }) });
      return 0;
    }
    if (act === 'create' || act === 'add') {
      const name = h.getOpt(args, '--name') ?? tokens[3] ?? '';
      if (!name) {
        process.stderr.write('Usage: ysk-server docker networks create --name NAME [--execute]\n');
        return 2;
      }
      const result = await dockerCreateNetwork({ ...base, name });
      h.printJson(result);
      return h.exitFromResult(result);
    }
    if (act === 'rm' || act === 'remove' || act === 'delete') {
      const id = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[3] ?? '';
      if (!id) {
        process.stderr.write('Usage: ysk-server docker networks rm --name|--id NAME_OR_ID [--execute]\n');
        return 2;
      }
      const result = await dockerRemoveNetwork({ ...base, id });
      h.printJson(result);
      return h.exitFromResult(result);
    }
    process.stderr.write('Usage: ysk-server docker networks [ls|create|rm] [--name NAME] [--execute]\n');
    return 2;
  }

  if (sub === 'df') {
    h.printJson({ ok: true, items: await dockerSystemDf(ctx.host) });
    return 0;
  }

  if (sub === 'daemon') {
    h.printJson({ ok: true, daemon: getDockerDaemonSettings() });
    return 0;
  }

  if (sub === 'inspect') {
    const id = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[2];
    if (!id) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const r = await inspectDocker({ host: ctx.host, id });
    h.printJson({ ok: r.ok, inspect: r.raw, notes: r.notes });
    return r.ok ? 0 : 4;
  }

  if (sub === 'logs') {
    const id = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[2];
    if (!id) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    h.printJson({
      ok: true,
      ...(await dockerContainerLogs({
        host: ctx.host,
        id,
        tail: Number(h.getOpt(args, '--tail') ?? '200'),
      })),
    });
    return 0;
  }

  if (sub === 'start' || sub === 'stop' || sub === 'restart' || sub === 'rm') {
    const id = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[2];
    if (!id) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const action = sub === 'rm' ? 'remove' : sub;
    if (!isDockerContainerAction(action)) return 2;
    const result = await dockerContainerAction({ ...base, id, action });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'exec') {
    const id = h.getOpt(args, '--name') ?? h.getOpt(args, '--id') ?? tokens[2];
    if (!id) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const presetRaw = h.getOpt(args, '--preset') ?? 'version';
    const preset =
      presetRaw === 'help' || presetRaw === 'hostname' || presetRaw === 'version' ? presetRaw : '';
    if (!preset) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const result = await dockerExec({
      ...base,
      id,
      preset,
      bin: h.getOpt(args, '--bin') ?? undefined,
    });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'pull') {
    const image = h.getOpt(args, '--image') ?? tokens[2] ?? '';
    const result = await dockerPull({ ...base, image });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'run') {
    const portSpecs = getOptAll(args, '--port', '-p');
    const envSpecs = getOptAll(args, '--env', '-e');
    const volSpecs = getOptAll(args, '--volume', '-v');
    const ports = portSpecs.length ? portSpecs.map(parseDockerPortSpec) : undefined;
    let env: Record<string, string> | undefined;
    if (envSpecs.length) {
      env = {};
      for (const pair of envSpecs) {
        const eq = pair.indexOf('=');
        if (eq > 0) env[pair.slice(0, eq)] = pair.slice(eq + 1);
        else env[pair] = '';
      }
    }
    const volumes = volSpecs.length
      ? volSpecs.map((spec) => {
          const colon = spec.indexOf(':');
          return colon > 0
            ? { name: spec.slice(0, colon), dest: spec.slice(colon + 1) }
            : { name: spec, dest: '' };
        })
      : undefined;
    const restart = h.getOpt(args, '--restart') as DockerRestartPolicy | undefined;
    const network = h.getOpt(args, '--network');
    const result = await dockerRun({
      ...base,
      req: {
        image: h.getOpt(args, '--image') ?? tokens[2] ?? '',
        name: h.getOpt(args, '--name'),
        ...(ports ? { ports } : {}),
        ...(env ? { env } : {}),
        ...(volumes ? { volumes } : {}),
        ...(restart ? { restart } : {}),
        ...(network ? { network } : {}),
      },
    });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'prune') {
    const scope =
      h.hasFlag(args, '--images')
        ? 'images'
        : h.hasFlag(args, '--volumes')
          ? 'volumes'
          : h.hasFlag(args, '--system')
            ? 'system'
            : 'containers';
    const result = await dockerPrune({
      ...base,
      scope,
      confirm: h.getOpt(args, '--confirm') ?? (scope === 'volumes' || scope === 'system' ? undefined : 'PRUNE'),
    });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'engine') {
    const action = tokens[2] ?? '';
    if (!isDockerEngineAction(action)) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const result = await dockerEngineControl({ ...base, action });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'compose') {
    const action = tokens[2] ?? 'ls';
    if (action === 'ls') {
      h.printJson({
        ok: true,
        items: await listDockerComposeProjects({ host: ctx.host, dataDir: ctx.dataDir }),
      });
      return 0;
    }
    const project = h.getOpt(args, '--project') ?? tokens[3] ?? '';
    if (action === 'logs') {
      h.printJson({
        ok: true,
        ...(await dockerComposeLogs({ host: ctx.host, dataDir: ctx.dataDir, project })),
      });
      return 0;
    }
    if (!isDockerComposeAction(action)) {
      process.stderr.write(`${tl('docker.cli.usage')}\n`);
      return 2;
    }
    const result = await dockerComposeAction({ ...base, project, action });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  process.stderr.write(`${tl('docker.cli.usage')}\n`);
  return 2;
}
