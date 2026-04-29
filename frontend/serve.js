import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 8080;
const WS_PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  let filePath = path.join(PUBLIC_DIR, req.url === '/' ? 'index.html' : req.url);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
      if (err) {
        if (err.code === 'ENOENT') {
          res.writeHead(404, { 'Content-Type': 'text/html' });
          res.end('<h1>404 Not Found</h1>', 'utf-8');
        } else {
          res.writeHead(500);
          res.end(`Server Error: ${err.code}`);
        }
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content, 'utf-8');
      }
    });
  });
});

// ==========================================
// TELEMETRY ENGINE (WebSocket Relay)
// ==========================================
const wss = new WebSocketServer({ port: WS_PORT });
let latestState = null;

wss.on('connection', (ws) => {
    console.log(`\x1b[32m[SYSTEM]\x1b[0m New connection on Port ${WS_PORT} (Telemetry).`);

    if (latestState) {
        ws.send(JSON.stringify({ type: 'STATE_UPDATE', payload: latestState }));
    } else {
        ws.send(JSON.stringify({ type: 'PING', payload: 'Refrescar conexión' }));
    }

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message.toString());
            
            if (data.type === 'NT8_STATE') {
                latestState = data.payload;
                wss.clients.forEach(client => {
                    if (client !== ws && client.readyState === WebSocket.OPEN) {
                        client.send(JSON.stringify({ type: 'STATE_UPDATE', payload: latestState }));
                    }
                });
            } else if (data.type === 'UI_COMMAND') {
                wss.clients.forEach(client => {
                    if (client !== ws && client.readyState === WebSocket.OPEN) {
                        client.send(JSON.stringify({ type: 'COMMAND', payload: data.payload }));
                    }
                });
            }
        } catch (e) {
            console.error('\x1b[31m[ERROR]\x1b[0m Invalid WS message format:', e.message);
        }
    });

    ws.on('close', () => {
        console.log(`\x1b[33m[SYSTEM]\x1b[0m Connection closed.`);
    });
});

server.listen(PORT, () => {
  console.log(`\x1b[32m[SERVER]\x1b[0m Frontend server online on http://localhost:${PORT}`);
  console.log(`\x1b[36m[SERVER]\x1b[0m Telemetry WebSocket online on ws://localhost:${WS_PORT}`);
  console.log(`\x1b[33m[SYSTEM]\x1b[0m Awaiting NinjaTrader Uplink...`);
});
