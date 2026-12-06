// عقل الأبليكيشن = عقل الموقع (Cloudflare Worker). لو VITE_BRAIN_URL و VITE_APP_KEY متظبطين،
// الأبليكيشن بيكلم الـ Worker. لو لأ، بيكمّل على سيرفر Express المحلي (للتطوير بس).
const BRAIN = ((import.meta.env.VITE_BRAIN_URL as string | undefined) || '').replace(/\/$/, '');
const KEY = (import.meta.env.VITE_APP_KEY as string | undefined) || '';

export const brainOn = Boolean(BRAIN && KEY);

export function diagnoseRequest(kind: 'chat' | 'plan', body: unknown): Promise<Response> {
  if (brainOn) {
    return fetch(`${BRAIN}/api/app/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Key': KEY },
      body: JSON.stringify(body),
    });
  }
  return fetch(`/api/diagnose/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
