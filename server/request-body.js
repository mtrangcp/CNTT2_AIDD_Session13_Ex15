const invalidBody = {status: 400, error: 'Dữ liệu không hợp lệ'};

export async function readJsonObject(request, {allowEmpty = false} = {}) {
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    if (allowEmpty && !raw.trim()) return {body: {}};

    const body = JSON.parse(raw);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return invalidBody;
    return {body};
  } catch {
    return invalidBody;
  }
}
