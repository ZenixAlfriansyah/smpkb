export async function verifyTurnstile(secret: string, token: string, ip?: string | null): Promise<boolean> {
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true; // token kedaluwarsa / sudah dipakai / palsu => false
  } catch {
    return false;
  }
}
