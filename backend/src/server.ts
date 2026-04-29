import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';

const app = express();
app.use(cors());
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const PORT = 3000;

// The backend now acts purely as a WebSocket relay between NinjaTrader and the React Dashboard.
let latestState: any = null;

wss.on('connection', (ws) => {
    console.log('[System] New WebSocket connection established.');

    // Send latest state to new UI clients if available
    if (latestState) {
        ws.send(JSON.stringify({ type: 'STATE_UPDATE', payload: latestState }));
    } else {
        // Enviar PING inicial (fuerza refresco)
        ws.send(JSON.stringify({ type: 'PING', payload: 'Refrescar conexión' }));
    }

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message.toString());
            
            if (data.type === 'NT8_STATE') {
                latestState = data.payload;
                // Broadcast state to all OTHER clients (UI)
                wss.clients.forEach(client => {
                    if (client !== ws && client.readyState === WebSocket.OPEN) {
                        client.send(JSON.stringify({ type: 'STATE_UPDATE', payload: latestState }));
                    }
                });
            } else if (data.type === 'UI_COMMAND') {
                // Dashboard is sending a risk update command to NT8
                console.log('[System] Relay command to NT8:', data.payload);
                wss.clients.forEach(client => {
                    if (client !== ws && client.readyState === WebSocket.OPEN) {
                        client.send(JSON.stringify({ type: 'COMMAND', payload: data.payload }));
                    }
                });
            }
        } catch (e) {
            console.error('[Error] Invalid WS message format:', e);
        }
    });

    ws.on('close', () => {
        console.log('[System] WebSocket connection closed.');
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`CopyA662 Server (Relay Server) running on ws://0.0.0.0:${PORT}`);
    console.log(`ESPERANDO CONEXIÓN DE NINJATRADER...`);
});
