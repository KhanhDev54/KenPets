// Cầu nối hẹp giữa trang (bể cá, cá dạo màn hình) và tiến trình chính. Trang không có Node.
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel, cb) => ipcRenderer.on(channel, (_e, data) => cb(data));

contextBridge.exposeInMainWorld('aqHost', {
  // bể cá
  status: (s) => ipcRenderer.send('aq:status', s),
  event: (e) => ipcRenderer.send('aq:event', e),
  setPetConfig: (c) => ipcRenderer.send('aq:pet-config', c),
  onCommand: (cb) => on('aq:command', cb),
  kenpetsStatus: () => ipcRenderer.invoke('aq:kenpets-status'),
  // cá dạo màn hình
  onStatus: (cb) => on('aq:status', cb),
  onConfig: (cb) => on('aq:pet-config', cb),
  onEvent: (cb) => on('aq:event', cb),
  setInteractive: (v) => ipcRenderer.send('aq:pet-interactive', !!v),
  feed: () => ipcRenderer.send('aq:feed'),
  openTank: () => ipcRenderer.send('aq:open-tank'),
  petOff: () => ipcRenderer.send('aq:pet-off'),
});
