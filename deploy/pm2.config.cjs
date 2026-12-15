// pm2 processes for the Tug of Tails server (run from ~/tug/app on the VPS).
module.exports = {
  apps: [
    {
      name: "tug",
      cwd: "./apps/server",
      script: "node_modules/.bin/tsx",
      args: "--env-file=../../.env src/main.ts",
      env: { NODE_ENV: "production", PORT: "8797", HOST: "127.0.0.1" },
      max_memory_restart: "400M",
      time: true,
    },
    {
      // temporary public URL until a domain route exists (prints https://<random>.trycloudflare.com in its log)
      name: "tug-tunnel",
      script: process.env.HOME + "/bin/cloudflared",
      args: "tunnel --no-autoupdate --url http://127.0.0.1:8797",
      autorestart: true,
      time: true,
    },
  ],
};
