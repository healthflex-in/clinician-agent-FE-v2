/** A JWT-shaped string that expires `seconds` from now (negative: already expired). Not signed: only the expiry is read. */
export function fakeJwt(seconds: number): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode({ exp: Math.floor(Date.now() / 1000) + seconds })}.sig`;
}
