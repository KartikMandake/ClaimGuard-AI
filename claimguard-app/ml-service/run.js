const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function findPythonExecutable() {
  const candidates =
    process.platform === 'win32'
      ? ['venv\\Scripts\\python.exe', '.venv\\Scripts\\python.exe']
      : ['venv/bin/python', '.venv/bin/python'];

  for (const relPath of candidates) {
    const absPath = path.join(__dirname, relPath);
    if (fs.existsSync(absPath)) return absPath;
  }

  return 'python';
}

const python = findPythonExecutable();

// Derive port from ML_SERVICE_URL if ML_PORT is not explicitly set
function resolvePort() {
  if (process.env.ML_PORT) return process.env.ML_PORT;
  const url = process.env.ML_SERVICE_URL || '';
  const match = url.match(/:(\d+)$/);
  return match ? match[1] : '8000';
}
const port = resolvePort();

const args = [
  '-m',
  'uvicorn',
  'main:app',
  '--host',
  '0.0.0.0',
  '--port',
  String(port),
  '--reload',
];

const child = spawn(python, args, {
  cwd: __dirname,
  stdio: 'inherit',
  env: process.env,
  windowsHide: true,
});

child.on('exit', (code) => {
  process.exit(typeof code === 'number' ? code : 0);
});

child.on('error', (err) => {
  console.error('Failed to start ML service:', err.message);
  console.error(`Tried python executable: ${python}`);
  process.exit(1);
});
