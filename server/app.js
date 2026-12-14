import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { signToken, verifyToken } from "./jwt.js";

const TOKEN_LIFETIME = 15 * 60;
const FORWARDED_PARAMS = ["page", "limit", "search"];
const currentDir = path.dirname(fileURLToPath(import.meta.url));

function getNowInSeconds()
{
    return Math.floor(Date.now() / 1000);
}

function createLoginHandler(config)
{

    return async function loginHandler(request, reply)
    {
        const { login, password } = request.body ?? {};

        if (typeof login !== "string" || typeof password !== "string"
            || login !== config.authLogin || password !== config.authPassword)
        {
            return reply.code(401).send({ error: "invalid credentials" });
        }


        const iat = getNowInSeconds();
        const token = signToken({ login, iat, exp: iat + TOKEN_LIFETIME }, config.jwtSecret);
        return { token };
    };
}

function createAuthHook(config)
{
    return async function authHook(request, reply)
    {
        const header = request.headers.authorization;

        if (!header || !header.startsWith("Bearer "))
        {
            return reply.code(401).send({ error: "missing Bearer token" });
        }

        const result = verifyToken(header.slice(7), config.jwtSecret, getNowInSeconds());



        if (!result.valid)
        {
            return reply.code(401).send({ error: "invalid token: " + result.error });
        }

        request.user = result.payload;
    };
}

function createProductHandler(config)
{
    return async function productsHandler(request, reply)
    {
        const params = new URLSearchParams();
        for (const name of FORWARDED_PARAMS)
        {
            if (request.query[name] !== undefined)
            {
                params.set(name, request.query[name]);
            }
        }

        const headers = {};
        if (config.apiKey)
        {
            headers["x-api-key"] = config.apiKey;
        }

        try
        {
            const response = await fetch(`${config.apiBaseUrl}/api/products?${params}`, { headers });

            if (!response.ok)
            {
                return reply.code(502).send({ error: "external API responded with " + response.status });
            }

            return await response.json();
        }
        catch
        {
            return reply.code(502).send({ error: "external API is unavailable" });
        }
    };
}

export function buildApp(config)
{
    const app = Fastify();

    app.register(fastifyStatic, { root: path.join(currentDir, "..", "client") });

    app.post("/auth", createLoginHandler(config));

    app.register(async function apiRoutes(api)
    {
        api.addHook("onRequest", createAuthHook(config));
        api.get("/products", createProductHandler(config));
    }, { prefix: "/api" });

    return app;
}