const MAX_BODY_BYTES = 16 * 1024;
const invalidBody = {status: 400, error: 'Dữ liệu không hợp lệ'};
const bodyTooLarge = {status: 413, error: 'Dữ liệu vượt quá 16 KiB'};

export async function readJsonObject(request, {allowEmpty = false} = {}) {
  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) return bodyTooLarge;

  try {
    const chunks = [];
    let bytes = 0;
    // Keep the socket open long enough to send a 413 after leaving the loop early.
    for await (const chunk of request.iterator({destroyOnReturn: false})) {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) return bodyTooLarge;
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks, bytes).toString('utf8');
    if (allowEmpty && !raw.trim()) return {body: {}};

    const body = JSON.parse(raw);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return invalidBody;
    return {body};
  } catch {
    return invalidBody;
  }
}
