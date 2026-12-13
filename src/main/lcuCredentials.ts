export interface LcuCredentials {
  port: string;
  token: string;
}

export function parseLcuCredentials(commandLine: string): LcuCredentials | null {
  const port = commandLine.match(/--app-port="?(\d+)"?/)?.[1];
  const token = commandLine.match(/--remoting-auth-token="?([\w-]+)"?/)?.[1];
  return port && token ? { port, token } : null;
}

export function lcuAuthHeader(token: string): string {
  return `Basic ${btoa(`riot:${token}`)}`;
}
