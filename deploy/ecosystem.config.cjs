// pm2 settings for OstadNegar on the server (/opt/ostadnegar).
// It runs on its own Node 22 (in /opt/ostadnegar/node), separate from the
// server's system Node that other services use, and each process is capped so
// it can never take the memory those services need.
const APP = "/opt/ostadnegar";
const NODE = `${APP}/node/bin/node`;

module.exports = {
    apps: [
        {
            name: "ostadnegar-api",
            cwd: `${APP}/current/backend`,
            script: "dist/server.js",
            interpreter: NODE,
            node_args: "--max-old-space-size=128",
            max_memory_restart: "160M",
            env: { NODE_ENV: "production" },
            time: true,
        },
        {
            name: "ostadnegar-web",
            cwd: `${APP}/current/frontend`,
            script: "server.js",
            interpreter: NODE,
            node_args: "--max-old-space-size=192",
            max_memory_restart: "260M",
            env: {
                NODE_ENV: "production",
                PORT: "3100",
                HOSTNAME: "127.0.0.1",
            },
            time: true,
        },
    ],
};
