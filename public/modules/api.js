/**
 * ORGINTEL - browser-side API helper
 * One place for talking to the server, so every caller gets the same error handling.
 */
export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new Error('The server could not be reached. Check that it is running and try again.');
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* empty or non-JSON reply */ }
  if (!res.ok) {
    const error = new Error((data && data.error) || `Request failed (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  return data;
}
