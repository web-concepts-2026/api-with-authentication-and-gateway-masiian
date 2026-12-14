import { createHmac, timingSafeEqual } from "node:crypto"

const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

function toHmac(data, secretKey)
{
    return createHmac("sha256", secretKey).update(data).digest("base64url");
}

export function signToken(payload, secretKey)
{
    const header = encode({alg: "HS256", typ: "JWT"});
    const resPayload = encode(payload);
    const signature = toHmac(`${header}.${resPayload}`, secretKey);
    return `${header}.${resPayload}.${signature}`;
}

export function verifyToken(token, secretKey, timeNow)
{
    if (typeof token !== 'string')
        return { valid: false, error: 'malformed' };

    const parts = token.split('.');

    if (parts.length !== 3)
        return { valid: false, error: 'malformed' };

    const [header, body, signature] = parts;
    const expected = Buffer.from(toHmac(`${header}.${body}`, secretKey));

    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    {
        return { valid: false, error: 'bad signature' };
    }

    let payload;

    try
    {
        payload = JSON.parse(Buffer.from(body, "base64url").toString());
    }
    catch
    {
        return { valid: false, error: 'malformed' };
    }

    if (typeof payload.exp !== "number" || payload.exp <= timeNow)
    {
        return {valid: false, error: "expired"};
    }

    return { valid: true, payload };
}