require('dotenv').config();
const mqtt = require('mqtt');
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

// 安装提示：需要安装ws模块
// npm install ws

const mqttUrl = process.env.MQTT_URL || 'mqtt://localhost:1883';
const topic = process.env.TOPIC || 'iot/demo/temperature';

// 创建HTTP服务器
const server = http.createServer((req, res) => {
  // 提供HTML文件服务
  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile(path.join(__dirname, 'visualization.html'), (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

// 创建WebSocket服务器
const wss = new WebSocket.Server({ server });

// 存储所有连接的客户端
const clients = new Set();

wss.on('connection', (ws) => {
  console.log('[SERVER] Client connected');
  clients.add(ws);

  ws.on('close', () => {
    console.log('[SERVER] Client disconnected');
    clients.delete(ws);
  });

  ws.on('error', (err) => {
    console.error('[SERVER] WebSocket error:', err.message);
    clients.delete(ws);
  });
});

// 连接到MQTT broker
const mqttClient = mqtt.connect(mqttUrl, {
  username: process.env.MQTT_USERNAME || undefined,
  password: process.env.MQTT_PASSWORD || undefined,
  reconnectPeriod: 1000,
});

mqttClient.on('connect', () => {
  console.log('[MQTT] Connected to broker:', mqttUrl);
  mqttClient.subscribe(topic, { qos: 0 }, (err) => {
    if (err) {
      console.error('[MQTT] Subscribe error:', err);
    } else {
      console.log('[MQTT] Subscribed to:', topic);
    }
  });
});

// 处理MQTT消息
mqttClient.on('message', (t, payload) => {
  try {
    const data = JSON.parse(payload.toString());
    console.log('[MQTT] Received:', data);
    
    // 广播给所有WebSocket客户端
    const message = JSON.stringify({
      type: 'data',
      payload: data
    });
    
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  } catch (err) {
    console.error('[MQTT] Message parse error:', err.message);
  }
});

mqttClient.on('error', (err) => {
  console.error('[MQTT] Error:', err.message);
});

const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`[SERVER] HTTP server listening on port ${port}`);
  console.log(`[SERVER] Open http://localhost:${port} in your browser`);
});