module.exports = {
  apps: [
    {
      name: "Mobulous_Tech_Deploy",
      script: "./server.js",
      cwd: "/var/www/Mobulous_Tech",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "production",
        PORT: 4501,
      },
    },
  ],
};
