import { kLeagueLauncherClassId } from '../../shared/constants';
import { LcuCredentials, lcuAuthHeader, parseLcuCredentials } from './lcu';

type Method = 'GET' | 'POST' | 'PATCH';

const kRequestTimeoutMs = 4000;

export interface LcuResponse {
  ok: boolean;
  data: string;
}

function findCredentials(): Promise<LcuCredentials | null> {
  return new Promise(resolve => {
    overwolf.games.launchers.getRunningLaunchersInfo(info => {
      const launcher = info.launchers?.find(l => l.classId === kLeagueLauncherClassId);
      resolve(launcher ? parseLcuCredentials(launcher.commandLine) : null);
    });
  });
}

export async function lcuRequest(method: Method, path: string, body: unknown = null): Promise<LcuResponse> {
  const credentials = await findCredentials();
  if (!credentials) {
    console.error('League client credentials not found');
    return { ok: false, data: '' };
  }
  return new Promise(resolve => {
    let settled = false;
    const timeout = setTimeout(() => {
      settled = true;
      console.error(`LCU ${method} ${path} timed out`);
      resolve({ ok: false, data: '' });
    }, kRequestTimeoutMs);
    overwolf.web.sendHttpRequest(
      `https://127.0.0.1:${credentials.port}${path}`,
      method as overwolf.web.enums.HttpRequestMethods,
      [
        { key: 'Authorization', value: lcuAuthHeader(credentials.token) },
        { key: 'Content-Type', value: 'application/json' },
      ],
      body === null ? '' : JSON.stringify(body),
      result => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timeout);
        const ok = result.success && (result.statusCode === undefined || result.statusCode < 300);
        if (!ok) {
          console.error(`LCU ${method} ${path} failed`, result.statusCode, result.error);
        }
        resolve({ ok, data: result.data ?? '' });
      },
    );
  });
}
