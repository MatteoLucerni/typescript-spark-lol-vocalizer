import { net, protocol } from 'electron';
import { pathToFileURL } from 'url';
import { resolveAppPath } from './appPath';

const kScheme = 'spark';
const kHost = 'app';

export function registerSchemePrivileges(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: kScheme, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
  ]);
}

export function handleAppProtocol(root: string): void {
  protocol.handle(kScheme, request => {
    const url = new URL(request.url);
    const file = url.host === kHost ? resolveAppPath(root, url.pathname) : null;
    if (!file) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

export function appUrl(file: string): string {
  return `${kScheme}://${kHost}/${file}`;
}

export function isAppUrl(url: string): boolean {
  return url.startsWith(`${kScheme}://${kHost}/`);
}
