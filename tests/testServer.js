// Zeroveyl - Local Security Testing Server
import { liveFixture } from "./liveFixture.js";

import http from "node:http";
import { formFixture } from "./formFixtures.js";
import { identityFixture } from "./identityFixtures.js";

const HOST = "127.0.0.1";
const PORT = 8080;

const server = http.createServer((req, res) => {

    res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8"
    });

    const fixture = req.url === "/live" ? liveFixture : identityFixture(req.url) ?? formFixture(req.url);
    if (fixture) {
        res.end(fixture);
        return;
    }

    res.end(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>Zeroveyl Security Lab</title>
        </head>
        <body style="
            background: #080f1e;
            color: #f1f5f9;
            font-family: Arial, sans-serif;
            text-align: center;
            padding: 80px;
        ">
            <h1 style="color: #22d3ee;">
                ZEROVEYL SECURITY LAB
            </h1>

            <h2>Controlled Testing Environment</h2>

            <p>This is a harmless local test website.</p>

            <p>Open the Zeroveyl extension to analyze
               this website.</p>

            <p>No personal information is collected.</p>
        </body>
        </html>
    `);

});

server.listen(PORT, HOST, () => {
    console.log("Zeroveyl Security Lab is running.");
    console.log(`http://${HOST}:${PORT}`);
    console.log("Press Ctrl+C to stop the server.");
});