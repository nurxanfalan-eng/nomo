module.exports = {
  apps: [
    {
      name: 'numberstore011',
      script: 'backend/server.js',
      cwd: '/home/user/numberstore',
      env: {
        NODE_ENV: 'development',
        PORT: 5000
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      error_file: '/tmp/ns-error.log',
      out_file: '/tmp/ns-out.log'
    }
  ]
}
