// Nhắn cho pet KenPets (nếu đang chạy) qua IPC cục bộ của KenPets: đọc file discovery, gửi một dòng JSON.
// Giao thức: apps/desktop/src/local-ipc-protocol.ts (openpets-ipc v1, phương thức pet.say). Không chạy thì bỏ qua.
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

function discoveryPath() {
  if (process.env.OPENPETS_DISCOVERY_FILE) return process.env.OPENPETS_DISCOVERY_FILE;
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'OpenPets', 'runtime', 'ipc.json');
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'OpenPets', 'runtime', 'ipc.json');
  const xdg = process.env.XDG_RUNTIME_DIR;
  if (xdg) {
    const p = path.join(xdg, 'openpets', 'ipc.json');
    if (fs.existsSync(p)) return p;
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'OpenPets', 'runtime', 'ipc.json');
}

function readDiscovery() {
  let d;
  try {
    d = JSON.parse(fs.readFileSync(discoveryPath(), 'utf8'));
  } catch {
    return null; // KenPets chưa chạy hoặc chưa cài
  }
  if (!d || d.protocol !== 'openpets-ipc' || typeof d.token !== 'string' || typeof d.endpoint !== 'string') return null;
  const ep = d.endpoint;
  if (ep.startsWith('tcp://')) {
    const m = /^tcp:\/\/(127\.\d+\.\d+\.\d+):(\d+)$/.exec(ep);
    if (!m) return null; // chỉ nói chuyện với KenPets trên chính máy này
    return { token: d.token, conn: { host: m[1], port: +m[2] } };
  }
  if (process.platform === 'win32' ? ep.startsWith('\\\\.\\pipe\\openpets-') : path.basename(ep).startsWith('openpets-')) {
    return { token: d.token, conn: { path: ep } };
  }
  return null;
}

function request(method, params, timeoutMs = 2500) {
  const d = readDiscovery();
  if (!d) return Promise.resolve(null);
  return new Promise((resolve) => {
    const sock = net.createConnection(d.conn);
    let buf = '';
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sock.destroy();
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    sock.setEncoding('utf8');
    sock.on('connect', () => {
      sock.write(JSON.stringify({ id: crypto.randomUUID(), version: 1, token: d.token, method, params }) + '\n');
    });
    sock.on('data', (c) => {
      buf += c;
      const i = buf.indexOf('\n');
      if (i < 0) return;
      try {
        finish(JSON.parse(buf.slice(0, i)));
      } catch {
        finish(null);
      }
    });
    sock.on('error', () => finish(null));
    sock.on('close', () => finish(null));
  });
}

async function isRunning() {
  const r = await request('hello', {});
  return !!(r && r.ok);
}

// tin nhắn: một dòng, tối đa 140 ký tự, không link (KenPets kiểm tra lại phía nó)
async function say(message, reaction = 'waving') {
  const r = await request('pet.say', { message: String(message).replace(/\s+/g, ' ').slice(0, 140), reaction });
  return !!(r && r.ok);
}

module.exports = { isRunning, say };
