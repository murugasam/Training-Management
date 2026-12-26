const { app, BrowserWindow } = require('electron');
const path = require('path');
const { createApp } = require('../server');

let server;
let mainWindow;

function startServer() {
  return new Promise((resolve) => {
    const expressApp = createApp();
    server = expressApp.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

app.whenReady().then(async () => {
  process.env.DATA_DIR = path.join(app.getPath('userData'), 'course-manager-data');
  const url = await startServer();

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    title: 'Course Manager',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadURL(url);
});

app.on('window-all-closed', () => {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});
