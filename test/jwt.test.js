import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signToken, verifyToken } from '../server/jwt.js';

const secretKey = 'testSecret';
const payload = { login: 'rostik', iat: 1000, exp: 1500 };

test("valid token is acepted", () =>
{
   const token = signToken(payload, secretKey);
   const result = verifyToken(token, secretKey, 1000);

   assert.equal(result.valid, true);
    assert.equal(result.payload.login, "rostik");

});

test("expired token is rejected ", () =>
{
    const token = signToken(payload, secretKey);
    const result = verifyToken(token, secretKey, 1600);

    assert.equal(result.valid, false);
    assert.equal(result.error, "expired");

});

test("token with wrong secret is rejected", () =>
{
    const token = signToken(payload, secretKey);
    const result = verifyToken(token, "otherSecret", 1200);

    assert.equal(result.valid, false);
    assert.equal(result.error, "bad signature");

});


test("malformed token is rejected", () =>
{

    assert.equal(verifyToken("abc", secretKey, 1200).error, "malformed");
    assert.equal(verifyToken(undefined, secretKey, 1200).error, "malformed");

});

test("tampered payload is rejected", () =>
{
    const token = signToken(payload, secretKey);

    const [header, , signature] = token.split(".");
    const fakeBody = Buffer.from(JSON.stringify({ login: "admin", iat: 1000, exp: 1500 })).toString("base64url");

    const result = verifyToken(`${header}.${fakeBody}.${signature}`, secretKey, 1200);

    assert.equal(result.error, "bad signature");

});
