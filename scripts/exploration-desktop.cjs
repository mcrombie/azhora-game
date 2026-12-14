// Plain language:
//   Open the desktop game on a local server and connect its save slots.
// Technical role:
//   Own the Electron window, loopback allowlist and IPC boundary. Only load the native check
//   scripts for smoke tests.

const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http');
const { createExplorationSaves } = require('./exploration-saves.cjs');
const { isPublicFile } = require('./public-file.cjs');
const { desktopLaunch } = require('./exploration-launch.cjs');
const root = path.resolve(__dirname, '..');
const { test, query, checks } = desktopLaunch(process.argv);
// Region construction yields through animation frames. Keep isolated smoke
// checks progressing when Windows covers their window, as in the main host.
if (test)
  for (const flag of [
    'disable-renderer-backgrounding',
    'disable-background-timer-throttling',
    'disable-backgrounding-occluded-windows',
  ])
    app.commandLine.appendSwitch(flag);
if (process.env.AZHORA_TEST_PROFILE) {
  app.setPath('userData', process.env.AZHORA_TEST_PROFILE);
  app.setPath('sessionData', process.env.AZHORA_TEST_PROFILE);
}
let server, win;
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => server?.close());
app
  .whenReady()
  .then(async () => {
    // Separate directory and renderer bridge. The legacy save slot is inaccessible.
    const saves = createExplorationSaves({ root, memoryOnly: test });
    ipcMain.on('azhora:exploration-save', (event, operation, key, value) => {
      event.returnValue = saves.handle(event.sender, win?.webContents, operation, key, value);
    });
    server = http.createServer((req, res) => {
      let pathname;
      try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      if (pathname === '/') pathname = '/index.html';
      const file = path.resolve(root, '.' + pathname);
      const allowed =
        ['/index.html', '/exploration.html'].includes(pathname) ||
        /^\/(src|assets|vendor)\//.test(pathname) ||
        (test && /^\/tests\/artifacts\/lookout-reference\/landscape\.(json|bin\.gz)$/.test(pathname));
      if (!allowed || !isPublicFile(root, file)) {
        res.writeHead(403);
        res.end();
        return;
      }
      fs.readFile(file, (error, data) => {
        if (error) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.setHeader(
          'Content-Type',
          {
            '.html': 'text/html',
            '.js': 'text/javascript',
            '.css': 'text/css',
            '.json': 'application/json',
            '.svg': 'image/svg+xml',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.woff2': 'font/woff2',
          }[path.extname(file)] || 'application/octet-stream'
        );
        res.setHeader('Cache-Control', 'no-store');
        res.end(data);
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    win = new BrowserWindow({
      width: 1440,
      height: 960,
      show: !test,
      title: 'Azhora',
      backgroundColor: '#193c34',
      webPreferences: {
        preload: path.join(__dirname, 'exploration-preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
        offscreen: test && process.argv.includes('--internal-review'),
      },
    });
    win.setMenuBarVisibility(false);
    if (test) {
      const size = process.argv
        .find((arg) => arg.startsWith('--test-size='))
        ?.match(/^--test-size=(\d{3,4})x(\d{3,4})$/);
      if (size && +size[1] >= 800 && +size[2] >= 500) win.setContentSize(+size[1], +size[2]);
    }
    if (test && !process.argv.includes('--internal-review'))
      win.once('ready-to-show', () => win.showInactive());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const errors = [];
    win.webContents.on('console-message', (_e, level, message) => {
      if (level >= 3) {
        errors.push(message);
        if (test) console.log('EXPLORATION_ERROR ' + message);
      }
      if (test && message.startsWith('EXPLORATION_')) console.log(message);
    });
    win.webContents.on('before-input-event', (_event, input) => {
      if (input.type === 'keyDown' && (input.key === 'F11' || (input.alt && input.key === 'Enter')))
        win.setFullScreen(!win.isFullScreen());
    });
    await win.loadURL('http://127.0.0.1:' + server.address().port + '/?' + query);
    if (test) {
      const { runExplorationChecks } = require('./exploration-checks/index.cjs');
      await runExplorationChecks({
        app,
        win,
        root,
        errors,
        interceptionStore: saves.interceptionStore,
        ...checks,
      });
    }
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
