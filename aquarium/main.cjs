// Tiến trình chính của Hồ Thủy Sinh: cửa sổ bể, cửa sổ cá dạo màn hình (trong suốt, xuyên chuột),
// biểu tượng khay hệ thống và nhắc cho cá ăn (thông báo hệ thống, cá dạo nói, pet KenPets nói).
// Toàn bộ bể nằm trong src/ (HTML + canvas), chạy được cả trên trình duyệt.
const { app, BrowserWindow, Menu, Tray, Notification, ipcMain, nativeImage, screen, shell } = require('electron');
const path = require('node:path');
const kenpets = require('./kenpets.cjs');

const HUNGRY_EVERY = 20 * 60 * 1000;
const DIRTY_EVERY = 60 * 60 * 1000;
const PRELOAD = path.join(__dirname, 'preload.cjs');
const ICON = path.join(__dirname, 'assets', 'icon.png');

let tank = null;
let pet = null;
let tray = null;
let quitting = false;
let petConfig = { on: false, count: 2, notify: true, kenpets: true };
let lastStatus = null;
const lastReminder = { hungry: 0, dirty: 0 };
let trayHintShown = false;

const safeWeb = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  preload: PRELOAD,
};

function lockDown(win) {
  // không mở trang lạ bên trong app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function createTank() {
  tank = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 720,
    minHeight: 480,
    title: 'Hồ Thủy Sinh',
    icon: ICON,
    backgroundColor: '#0d5a5a',
    autoHideMenuBar: true,
    webPreferences: { ...safeWeb, backgroundThrottling: false },
  });
  tank.loadFile(path.join(__dirname, 'src', 'index.html'));
  lockDown(tank);
  // khi cá đang dạo màn hình, đóng bể chỉ ẩn xuống khay để bể vẫn sống và vẫn nhắc
  tank.on('close', (e) => {
    if (quitting || !petConfig.on) return;
    e.preventDefault();
    tank.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({ title: 'Hồ Thủy Sinh vẫn đang chạy', body: 'Cá vẫn dạo màn hình. Mở lại bể hoặc thoát từ biểu tượng dưới khay.', icon: ICON }).show();
    }
  });
  tank.on('closed', () => {
    tank = null;
    if (!quitting) app.quit();
  });
}

function showTank() {
  if (!tank) return createTank();
  if (tank.isMinimized()) tank.restore();
  tank.show();
  tank.focus();
}

function sendTank(cmd) {
  if (tank) tank.webContents.send('aq:command', cmd);
}

// ---------- cá dạo màn hình ----------
function createPet() {
  const area = screen.getPrimaryDisplay().workArea;
  pet = new BrowserWindow({
    ...area,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    alwaysOnTop: true,
    backgroundColor: '#00000000',
    title: 'Cá dạo màn hình',
    webPreferences: safeWeb,
  });
  pet.setAlwaysOnTop(true, 'floating');
  pet.setVisibleOnAllWorkspaces(true);
  pet.setIgnoreMouseEvents(true, { forward: true });
  pet.loadFile(path.join(__dirname, 'src', 'pet.html'));
  lockDown(pet);
  pet.webContents.on('did-finish-load', () => {
    if (!pet) return;
    pet.webContents.send('aq:pet-config', petConfig);
    if (lastStatus) pet.webContents.send('aq:status', lastStatus);
  });
  pet.on('closed', () => (pet = null));
}

function applyPetConfig() {
  if (petConfig.on && !pet) createPet();
  else if (!petConfig.on && pet) pet.close();
  else if (pet) pet.webContents.send('aq:pet-config', petConfig);
  refreshTray();
}

// ---------- nhắc nhở ----------
function remind(kind, title, body, kenpetsText) {
  const now = Date.now();
  const every = kind === 'hungry' ? HUNGRY_EVERY : DIRTY_EVERY;
  if (now - lastReminder[kind] < every) return;
  // đang nhìn bể thì không cần nhắc
  if (tank && tank.isVisible() && tank.isFocused()) return;
  lastReminder[kind] = now;
  if (petConfig.notify && Notification.isSupported()) {
    const n = new Notification({ title, body, icon: ICON });
    n.on('click', showTank);
    n.show();
  }
  if (petConfig.kenpets) {
    kenpets.say(kenpetsText).then((ok) => {
      if (!ok) console.log('[aquarium] KenPets không chạy, bỏ qua lời nhắc qua pet');
    });
  }
}

function onStatus(s) {
  lastStatus = s;
  if (pet) pet.webContents.send('aq:status', s);
  if (s.hungry) remind('hungry', 'Cá đói rồi 🐟', `Độ no của bể còn ${Math.round(s.full * 100)}%. Bấm để mở bể cho cá ăn.`, 'Cá trong Hồ Thủy Sinh đói rồi, cho cá ăn nha!');
  if (s.dirty) remind('dirty', 'Nước bể hơi bẩn 💧', `Độ sạch còn ${s.quality}%. Dọn bể hoặc thay nước giúp cá nha.`, 'Nước hồ cá hơi bẩn rồi, thay nước giúp cá nha!');
}

// ---------- khay hệ thống ----------
function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Mở bể cá', click: showTank },
      { label: 'Cho cá ăn', click: () => sendTank('feed') },
      {
        label: 'Cá dạo màn hình',
        type: 'checkbox',
        checked: petConfig.on,
        click: (item) => sendTank(item.checked ? 'pet-on' : 'pet-off'),
      },
      { type: 'separator' },
      {
        label: 'Thoát',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function createTray() {
  const img = nativeImage.createFromPath(ICON);
  tray = new Tray(img.isEmpty() ? img : img.resize({ width: 16, height: 16 }));
  tray.setToolTip('Hồ Thủy Sinh');
  tray.on('click', showTank);
  refreshTray();
}

// ---------- IPC ----------
const fromTank = (e) => tank && e.sender === tank.webContents;
const fromPet = (e) => pet && e.sender === pet.webContents;

ipcMain.on('aq:status', (e, s) => {
  if (fromTank(e) && s && typeof s === 'object') onStatus(s);
});
ipcMain.on('aq:event', (e, ev) => {
  if (fromTank(e) && pet) pet.webContents.send('aq:event', ev);
});
ipcMain.on('aq:pet-config', (e, c) => {
  if (!fromTank(e) || !c || typeof c !== 'object') return;
  petConfig = {
    on: !!c.on,
    count: Math.max(1, Math.min(3, c.count | 0 || 1)),
    notify: c.notify !== false,
    kenpets: c.kenpets !== false,
  };
  applyPetConfig();
});
ipcMain.handle('aq:kenpets-status', () => kenpets.isRunning());
ipcMain.on('aq:pet-interactive', (e, on) => {
  if (!fromPet(e)) return;
  if (on) pet.setIgnoreMouseEvents(false);
  else pet.setIgnoreMouseEvents(true, { forward: true });
});
ipcMain.on('aq:feed', (e) => {
  if (fromPet(e)) sendTank('feed');
});
ipcMain.on('aq:open-tank', (e) => {
  if (fromPet(e)) showTank();
});
ipcMain.on('aq:pet-off', (e) => {
  if (fromPet(e)) sendTank('pet-off');
});

// ---------- vòng đời ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showTank);
  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId('dev.ken.hothuysinh');
    Menu.setApplicationMenu(null);
    createTank();
    createTray();
    app.on('activate', showTank);
  });
  app.on('before-quit', () => (quitting = true));
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
