import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../server/app.js";
import { signToken } from "../server/jwt.js";

const config = {
    authLogin: "user",
    authPassword: "pass",
    jwtSecret: "testSecret",
    apiBaseUrl: "http://external.test",
    apiKey: "",
};

function createToken(offsetSeconds)
{
    const now = Math.floor(Date.now() / 1000);
    return signToken({ login: "user", iat: now, exp: now + offsetSeconds }, config.jwtSecret);
}

function authHeaders(token)
{
    return { authorization: "Bearer " + token };
}

function jsonResponse(body, status = 200)
{
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

test("POST /auth returns token for correct credentials", async () =>
{
    const response = await buildApp(config).inject({
        method: "POST", url: "/auth", payload: { login: "user", password: "pass" }
    });

    assert.equal(response.statusCode, 200);
    assert.equal(typeof response.json().token, "string");
});

test("POST /auth returns 401 for wrong password", async () =>
{
    const response = await buildApp(config).inject({
        method: "POST", url: "/auth", payload: { login: "user", password: "wrong" }
    });

    assert.equal(response.statusCode, 401);
});

test("gateway forwards query params and returns external data", async (t) =>
{
    const fetchMock = t.mock.method(globalThis, "fetch", async () => jsonResponse({ data: [{ id: 1 }] }));

    const response = await buildApp(config).inject({
        method: "GET", url: "/api/products?page=2&limit=5&search=phone", headers: authHeaders(createToken(900))
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { data: [{ id: 1 }] });

    const calledUrl = fetchMock.mock.calls[0].arguments[0];
    assert.match(calledUrl, /^http:\/\/external\.test\/api\/products\?/);
    assert.match(calledUrl, /page=2/);
    assert.match(calledUrl, /limit=5/);
    assert.match(calledUrl, /search=phone/);
});



test("request without token gets 401 and external API is not called", async (t) =>
{

    const fetchMock = t.mock.method(globalThis, "fetch", async () => jsonResponse({}));

    const response = await buildApp(config).inject({ method: "GET", url: "/api/products" });

    assert.equal(response.statusCode, 401);
    assert.equal(fetchMock.mock.callCount(), 0);
});


test("malformed token gets 401", async (t) =>
{
    t.mock.method(globalThis, "fetch", async () => jsonResponse({}));

    const response = await buildApp(config).inject({
        method: "GET", url: "/api/products", headers: authHeaders("not-a-jwt")
    });

    assert.equal(response.statusCode, 401);
});


test("expired token gets 401", async (t) =>
{

    const fetchMock = t.mock.method(globalThis, "fetch", async () => jsonResponse({}));

    const response = await buildApp(config).inject({
        method: "GET", url: "/api/products", headers: authHeaders(createToken(-10))
    });

    assert.equal(response.statusCode, 401);
    assert.equal(fetchMock.mock.callCount(), 0);
});

test("external API error gives 502", async (t) =>
{

    t.mock.method(globalThis, "fetch", async () => jsonResponse({ message: "boom" }, 500));

    const response = await buildApp(config).inject({
        method: "GET", url: "/api/products", headers: authHeaders(createToken(900))
    });

    assert.equal(response.statusCode, 502);
});
