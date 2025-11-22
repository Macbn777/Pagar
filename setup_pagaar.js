const fs = require('fs');
const path = require('path');

const projectRoot = path.join(process.cwd(), 'pagaar-book');

// ==========================================
// 1. BACKEND TEMPLATES
// ==========================================

const backendPackageJson = {
    "name": "pagaar-backend",
    "version": "1.0.0",
    "main": "server.js",
    "scripts": {
        "start": "node server.js",
        "dev": "nodemon server.js"
    },
    "dependencies": {
        "express": "^4.18.2",
        "cors": "^2.8.5",
        "sqlite3": "^5.1.6",
        "multer": "^1.4.5-lts.1"
    },
    "devDependencies": {
        "nodemon": "^3.0.1"
    }
};

const backendServerJs = [
    "const express = require('express');",
    "const cors = require('cors');",
    "const sqlite3 = require('sqlite3').verbose();",
    "const multer = require('multer');",
    "const path = require('path');",
    "const fs = require('fs');",
    "",
    "const app = express();",
    "const PORT = 3000;",
    "",
    "// Middleware",
    "app.use(cors());",
    "app.use(express.json());",
    "app.use('/uploads', express.static('uploads'));",
    "",
    "// Ensure uploads dir exists",
    "if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');",
    "",
    "// Multer Setup for Image Uploads",
    "const storage = multer.diskStorage({",
    "  destination: function (req, file, cb) { cb(null, 'uploads/') },",
    "  filename: function (req, file, cb) { cb(null, Date.now() + '-' + file.originalname) }",
    "});",
    "const upload = multer({ storage: storage });",
    "",
    "// Database Setup",
    "const db = new sqlite3.Database('pagaar.db', (err) => {",
    "  if (err) console.error(err.message);",
    "  else {",
    "    console.log('Connected to SQLite.');",
    "    db.run(`CREATE TABLE IF NOT EXISTS attendance (",
    "      id INTEGER PRIMARY KEY AUTOINCREMENT,",
    "      name TEXT,",
    "      timestamp TEXT,",
    "      lat REAL,",
    "      lng REAL,",
    "      photoPath TEXT",
    "    )`);",
    "  }",
    "});",
    "",
    "// Routes",
    "app.get('/', (req, res) => res.send('Pagaar Backend Running'));",
    "",
    "app.post('/attendance', upload.single('photo'), (req, res) => {",
    "  const { name, lat, lng, timestamp } = req.body;",
    "  const photoPath = req.file ? req.file.path : null;",
    "  ",
    "  const sql = 'INSERT INTO attendance (name, timestamp, lat, lng, photoPath) VALUES (?,?,?,?,?)';",
    "  db.run(sql, [name, timestamp, lat, lng, photoPath], function(err) {",
    "    if (err) return res.status(500).json({ error: err.message });",
    "    res.json({ id: this.lastID, status: 'saved' });",
    "  });",
    "});",
    "",
    "app.get('/attendance', (req, res) => {",
    "  db.all('SELECT * FROM attendance ORDER BY id DESC', [], (err, rows) => {",
    "    if (err) return res.status(500).json({ error: err.message });",
    "    res.json(rows);",
    "  });",
    "});",
    "",
    "app.listen(PORT, () => console.log(`Backend running on http://0.0.0.0:${PORT}`));"
].join('\n');

// ==========================================
// 2. ADMIN TEMPLATES (React + Vite)
// ==========================================

const adminPackageJson = {
    "name": "pagaar-admin",
    "version": "0.0.0",
    "type": "module",
    "scripts": {
        "dev": "vite",
        "build": "vite build",
        "preview": "vite preview"
    },
    "dependencies": {
        "react": "^18.2.0",
        "react-dom": "^18.2.0"
    },
    "devDependencies": {
        "@types/react": "^18.2.15",
        "@types/react-dom": "^18.2.7",
        "@vitejs/plugin-react": "^4.0.3",
        "vite": "^4.4.5"
    }
};

const adminViteConfig = [
    "import { defineConfig } from 'vite'",
    "import react from '@vitejs/plugin-react'",
    "",
    "export default defineConfig({",
    "  plugins: [react()],",
    "  server: { port: 5173 }",
    "})"
].join('\n');

const adminIndexHtml = [
    "<!doctype html>",
    "<html lang='en'>",
    "  <head>",
    "    <meta charset='UTF-8' />",
    "    <meta name='viewport' content='width=device-width, initial-scale=1.0' />",
    "    <title>Pagaar Admin</title>",
    "  </head>",
    "  <body>",
    "    <div id='root'></div>",
    "    <script type='module' src='/src/main.jsx'></script>",
    "  </body>",
    "</html>"
].join('\n');

const adminMainJsx = [
    "import React from 'react'",
    "import ReactDOM from 'react-dom/client'",
    "import App from './App.jsx'",
    "import './index.css'",
    "",
    "ReactDOM.createRoot(document.getElementById('root')).render(",
    "  <React.StrictMode>",
    "    <App />",
    "  </React.StrictMode>,",
    ")"
].join('\n');

const adminAppJsx = [
    "import { useState, useEffect } from 'react';",
    "",
    "function App() {",
    "  const [logs, setLogs] = useState([]);",
    "",
    "  useEffect(() => {",
    "    fetch('http://localhost:3000/attendance')",
    "      .then(res => res.json())",
    "      .then(data => setLogs(data));",
    "  }, []);",
    "",
    "  return (",
    "    <div style={{ padding: 20, fontFamily: 'sans-serif' }}>",
    "      <h1>Admin Dashboard</h1>",
    "      <table border='1' cellPadding='10' style={{ width: '100%', borderCollapse: 'collapse' }}>",
    "        <thead>",
    "          <tr>",
    "            <th>ID</th>",
    "            <th>Name</th>",
    "            <th>Time</th>",
    "            <th>Location</th>",
    "            <th>Photo</th>",
    "          </tr>",
    "        </thead>",
    "        <tbody>",
    "          {logs.map(log => (",
    "            <tr key={log.id}>",
    "              <td>{log.id}</td>",
    "              <td>{log.name}</td>",
    "              <td>{new Date(log.timestamp).toLocaleString()}</td>",
    "              <td>{log.lat?.toFixed(4)}, {log.lng?.toFixed(4)}</td>",
    "              <td>",
    "                {log.photoPath && (",
    "                  <img src={`http://localhost:3000/${log.photoPath}`} width='100' style={{borderRadius: 8}} />",
    "                )}",
    "              </td>",
    "            </tr>",
    "          ))}",
    "        </tbody>",
    "      </table>",
    "    </div>",
    "  );",
    "}",
    "",
    "export default App;"
].join('\n');

const adminIndexCss = "body { margin: 0; background: #f0f0f0; }";

// ==========================================
// 3. MOBILE TEMPLATES (Expo + Offline)
// ==========================================

const mobilePackageJson = {
    "name": "pagaar-mobile",
    "version": "1.0.0",
    "main": "node_modules/expo/AppEntry.js",
    "scripts": {
        "start": "expo start",
        "android": "expo run:android",
        "ios": "expo run:ios",
        "web": "expo start --web"
    },
    "dependencies": {
        "expo": "~49.0.15",
        "expo-status-bar": "~1.6.0",
        "react": "18.2.0",
        "react-native": "0.72.6",
        "expo-camera": "~13.4.4",
        "expo-location": "~16.1.0",
        "@react-native-async-storage/async-storage": "1.18.2"
    },
    "devDependencies": {
        "@babel/core": "^7.20.0"
    },
    "private": true
};

const mobileAppJson = {
    "expo": {
        "name": "Pagaar Mobile",
        "slug": "pagaar-mobile",
        "version": "1.0.0",
        "orientation": "portrait",
        "icon": "./assets/icon.png",
        "userInterfaceStyle": "light",
        "splash": {
            "image": "./assets/splash.png",
            "resizeMode": "contain",
            "backgroundColor": "#ffffff"
        },
        "assetBundlePatterns": ["**/*"],
        "ios": { "supportsTablet": true },
        "android": {
            "adaptiveIcon": {
                "foregroundImage": "./assets/adaptive-icon.png",
                "backgroundColor": "#ffffff"
            }
        },
        "web": { "favicon": "./assets/favicon.png" },
        "plugins": [
            [
                "expo-camera",
                {
                    "cameraPermission": "Allow Pagaar Book to access your camera."
                }
            ],
            [
                "expo-location",
                {
                    "locationAlwaysAndWhenInUsePermission": "Allow Pagaar Book to use your location."
                }
            ]
        ]
    }
};

const mobileAppJs = [
    "import { StatusBar } from 'expo-status-bar';",
    "import { useState, useEffect, useRef } from 'react';",
    "import { StyleSheet, Text, View, TouchableOpacity, Alert, Image, ActivityIndicator } from 'react-native';",
    "import { Camera } from 'expo-camera';",
    "import * as Location from 'expo-location';",
    "import AsyncStorage from '@react-native-async-storage/async-storage';",
    "",
    "// REPLACE WITH YOUR IP",
    "const API_URL = 'http://192.168.1.36:3000/attendance';",
    "",
    "export default function App() {",
    "  const [hasPermission, setHasPermission] = useState(null);",
    "  const [cameraRef, setCameraRef] = useState(null);",
    "  const [photo, setPhoto] = useState(null);",
    "  const [loading, setLoading] = useState(false);",
    "  const [offlineCount, setOfflineCount] = useState(0);",
    "",
    "  useEffect(() => {",
    "    (async () => {",
    "      const camStatus = await Camera.requestCameraPermissionsAsync();",
    "      const locStatus = await Location.requestForegroundPermissionsAsync();",
    "      setHasPermission(camStatus.status === 'granted' && locStatus.status === 'granted');",
    "      updateOfflineCount();",
    "    })();",
    "  }, []);",
    "",
    "  const updateOfflineCount = async () => {",
    "    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');",
    "    setOfflineCount(queue.length);",
    "  };",
    "",
    "  const takePicture = async () => {",
    "    if (cameraRef) {",
    "      const photoData = await cameraRef.takePictureAsync({ quality: 0.5 });",
    "      setPhoto(photoData.uri);",
    "    }",
    "  };",
    "",
    "  const submitAttendance = async () => {",
    "    setLoading(true);",
    "    try {",
    "      const location = await Location.getCurrentPositionAsync({});",
    "      const payload = {",
    "        name: 'Aakash (User)',",
    "        timestamp: new Date().toISOString(),",
    "        lat: location.coords.latitude,",
    "        lng: location.coords.longitude,",
    "        photoUri: photo",
    "      };",
    "",
    "      // Try to upload",
    "      await uploadData(payload);",
    "      Alert.alert('Success', 'Attendance Marked Online!');",
    "      setPhoto(null);",
    "    } catch (error) {",
    "      console.log('Offline mode:', error);",
    "      // Save offline",
    "      await saveOffline(photo, await Location.getCurrentPositionAsync({}));",
    "      Alert.alert('Saved Offline', 'No internet. Saved to device.');",
    "      setPhoto(null);",
    "    }",
    "    setLoading(false);",
    "    updateOfflineCount();",
    "  };",
    "",
    "  const uploadData = async (data) => {",
    "    const formData = new FormData();",
    "    formData.append('name', data.name);",
    "    formData.append('timestamp', data.timestamp);",
    "    formData.append('lat', String(data.lat));",
    "    formData.append('lng', String(data.lng));",
    "    formData.append('photo', {",
    "      uri: data.photoUri,",
    "      name: 'attendance.jpg',",
    "      type: 'image/jpeg'",
    "    });",
    "",
    "    const res = await fetch(API_URL, {",
    "      method: 'POST',",
    "      body: formData,",
    "      headers: { 'Content-Type': 'multipart/form-data' },",
    "    });",
    "    if (!res.ok) throw new Error('Upload failed');",
    "  };",
    "",
    "  const saveOffline = async (photoUri, location) => {",
    "    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');",
    "    queue.push({",
    "      name: 'Aakash (Offline)',",
    "      timestamp: new Date().toISOString(),",
    "      lat: location.coords.latitude,",
    "      lng: location.coords.longitude,",
    "      photoUri: photoUri",
    "    });",
    "    await AsyncStorage.setItem('offlineQueue', JSON.stringify(queue));",
    "  };",
    "",
    "  const syncOffline = async () => {",
    "    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');",
    "    if (queue.length === 0) return Alert.alert('Nothing to sync');",
    "    ",
    "    setLoading(true);",
    "    const newQueue = [];",
    "    for (const item of queue) {",
    "      try {",
    "        await uploadData(item);",
    "      } catch (e) {",
    "        newQueue.push(item); // Keep if failed",
    "      }",
    "    }",
    "    await AsyncStorage.setItem('offlineQueue', JSON.stringify(newQueue));",
    "    setLoading(false);",
    "    updateOfflineCount();",
    "    Alert.alert('Sync Complete', `${queue.length - newQueue.length} uploaded.`);",
    "  };",
    "",
    "  if (hasPermission === null) return <View style={styles.container}><Text>Requesting permissions...</Text></View>;",
    "  if (hasPermission === false) return <View style={styles.container}><Text>No access to camera</Text></View>;",
    "",
    "  return (",
    "    <View style={styles.container}>",
    "      {!photo ? (",
    "        <Camera style={styles.camera} type={Camera.Constants.Type.front} ref={setCameraRef}>",
    "          <View style={styles.buttonContainer}>",
    "            <TouchableOpacity style={styles.button} onPress={takePicture}>",
    "              <Text style={styles.text}> SNAP </Text>",
    "            </TouchableOpacity>",
    "          </View>",
    "        </Camera>",
    "      ) : (",
    "        <View style={styles.preview}>",
    "          <Image source={{ uri: photo }} style={styles.previewImage} />",
    "          <View style={styles.actionButtons}>",
    "            <TouchableOpacity style={[styles.btn, styles.btnRetake]} onPress={() => setPhoto(null)}>",
    "              <Text style={styles.btnText}>Retake</Text>",
    "            </TouchableOpacity>",
    "            <TouchableOpacity style={[styles.btn, styles.btnSubmit]} onPress={submitAttendance}>",
    "              {loading ? <ActivityIndicator color='#fff'/> : <Text style={styles.btnText}>Mark Attendance</Text>}",
    "            </TouchableOpacity>",
    "          </View>",
    "        </View>",
    "      )}",
    "      <View style={styles.footer}>",
    "        <Text>Offline Records: {offlineCount}</Text>",
    "        <TouchableOpacity onPress={syncOffline} style={styles.syncBtn}>",
    "          <Text style={styles.syncText}>Sync Now</Text>",
    "        </TouchableOpacity>",
    "      </View>",
    "      <StatusBar style='auto' />",
    "    </View>",
    "  );",
    "}",
    "",
    "const styles = StyleSheet.create({",
    "  container: { flex: 1, justifyContent: 'center' },",
    "  camera: { flex: 1 },",
    "  buttonContainer: { flex: 1, backgroundColor: 'transparent', flexDirection: 'row', margin: 20, justifyContent: 'center', alignItems: 'flex-end' },",
    "  button: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' },",
    "  text: { fontSize: 18, color: 'black' },",
    "  preview: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },",
    "  previewImage: { width: 300, height: 400, borderRadius: 10, marginBottom: 20 },",
    "  actionButtons: { flexDirection: 'row', gap: 10 },",
    "  btn: { padding: 15, borderRadius: 8, minWidth: 100, alignItems: 'center' },",
    "  btnRetake: { backgroundColor: '#6c757d' },",
    "  btnSubmit: { backgroundColor: '#28a745' },",
    "  btnText: { color: 'white', fontWeight: 'bold' },",
    "  footer: { padding: 20, backgroundColor: '#eee', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },",
    "  syncBtn: { padding: 10, backgroundColor: 'blue', borderRadius: 5 },",
    "  syncText: { color: 'white' }",
    "});"
].join('\n');

// ==========================================
// 4. HELPER FUNCTIONS
// ==========================================

function createDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
        console.log('Created folder: ' + dirPath);
    }
}

function createFile(filePath, content) {
    fs.writeFileSync(filePath, content.trim());
    console.log('Created file: ' + filePath);
}

// ==========================================
// 5. MAIN EXECUTION
// ==========================================

try {
    console.log("🚀 Starting Advanced Pagaar Book Setup...");

    createDir(projectRoot);

    // --- BACKEND ---
    const backendDir = path.join(projectRoot, 'backend');
    createDir(backendDir);
    createFile(path.join(backendDir, 'package.json'), JSON.stringify(backendPackageJson, null, 2));
    createFile(path.join(backendDir, 'server.js'), backendServerJs);

    // --- ADMIN (React + Vite) ---
    const adminDir = path.join(projectRoot, 'admin');
    createDir(adminDir);
    createFile(path.join(adminDir, 'package.json'), JSON.stringify(adminPackageJson, null, 2));
    createFile(path.join(adminDir, 'vite.config.js'), adminViteConfig);
    createFile(path.join(adminDir, 'index.html'), adminIndexHtml);

    const adminSrc = path.join(adminDir, 'src');
    createDir(adminSrc);
    createFile(path.join(adminSrc, 'main.jsx'), adminMainJsx);
    createFile(path.join(adminSrc, 'App.jsx'), adminAppJsx);
    createFile(path.join(adminSrc, 'index.css'), adminIndexCss);

    // --- MOBILE (Expo) ---
    const mobileDir = path.join(projectRoot, 'mobile');
    createDir(mobileDir);
    createFile(path.join(mobileDir, 'package.json'), JSON.stringify(mobilePackageJson, null, 2));
    createFile(path.join(mobileDir, 'app.json'), JSON.stringify(mobileAppJson, null, 2));
    createFile(path.join(mobileDir, 'App.js'), mobileAppJs);

    console.log("\\n✅ SETUP COMPLETE!");
    console.log("------------------------------------------------");
    console.log("Follow the instructions in the chat to run the app.");
    console.log("------------------------------------------------");

} catch (error) {
    console.error("\\n❌ Error during setup:");
    console.error(error);
}
