import { buildApp } from "./app.js";

const app = buildApp({
    authLogin: process.env.AUTH_LOGIN,
    authPassword: process.env.AUTH_PASSWORD,
    jwtSecret: process.env.JWT_SECRET,
    apiBaseUrl: process.env.API_BASE_URL,
    apiKey: process.env.API_KEY,
});

async function start()
{
    try
    {
        await app.listen({ port: 3000 });
        console.log("http://localhost:3000/");
    }
    catch (error)
    {
        console.error(error);
        process.exit(1);
    }
}

start();