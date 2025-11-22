const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectRoot = path.join(process.cwd(), 'pagaar-book');
const mobileDir = path.join(projectRoot, 'mobile');

// ==========================================
// 1. MOBILE APP CODE (With CameraView)
// ==========================================

const mobileAppJs = `import { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, Image, ActivityIndicator, SafeAreaView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

// --- CONFIGURATION ---
// REPLACE THIS WITH YOUR COMPUTER'S IP ADDRESS
const SERVER_IP = "192.168.1.36"; 
const API_URL = \`http://\${SERVER_IP}:3000/attendance\`;

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [locationPermission, requestLocationPermission] = Location.useForegroundPermissions();
  
  const cameraRef = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [offlineCount, setOfflineCount] = useState(0);
  const [facing, setFacing] = useState('front');

  useEffect(() => {
    updateOfflineCount();
    if (!permission?.granted) requestPermission();
    if (!locationPermission?.granted) requestLocationPermission();
  }, []);

  const updateOfflineCount = async () => {
    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');
    setOfflineCount(queue.length);
  };

  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photoData = await cameraRef.current.takePictureAsync({ quality: 0.5 });
        setPhoto(photoData.uri);
      } catch (e) {
        Alert.alert("Error", "Could not take picture");
      }
    }
  };

  const submitAttendance = async () => {
    setLoading(true);
    try {
      const location = await Location.getCurrentPositionAsync({});
      const payload = {
        name: 'Aakash (User)',
        timestamp: new Date().toISOString(),
        lat: location.coords.latitude,
        lng: location.coords.longitude,
        photoUri: photo
      };

      await uploadData(payload);
      Alert.alert('Success', 'Attendance Marked Online!');
      setPhoto(null);
    } catch (error) {
      console.log('Offline mode:', error);
      let loc = { coords: { latitude: 0, longitude: 0 } };
      try { loc = await Location.getCurrentPositionAsync({}); } catch(e){}
      
      await saveOffline(photo, loc);
      Alert.alert('Saved Offline', 'No internet. Saved to device.');
      setPhoto(null);
    }
    setLoading(false);
    updateOfflineCount();
  };

  const uploadData = async (data) => {
    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('timestamp', data.timestamp);
    formData.append('lat', String(data.lat));
    formData.append('lng', String(data.lng));
    formData.append('photo', {
      uri: data.photoUri,
      name: 'attendance.jpg',
      type: 'image/jpeg'
    });

    const res = await fetch(API_URL, {
      method: 'POST',
      body: formData,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (!res.ok) throw new Error('Upload failed');
  };

  const saveOffline = async (photoUri, location) => {
    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');
    queue.push({
      name: 'Aakash (Offline)',
      timestamp: new Date().toISOString(),
      lat: location.coords.latitude,
      lng: location.coords.longitude,
      photoUri: photoUri
    });
    await AsyncStorage.setItem('offlineQueue', JSON.stringify(queue));
  };

  const syncOffline = async () => {
    const queue = JSON.parse(await AsyncStorage.getItem('offlineQueue') || '[]');
    if (queue.length === 0) return Alert.alert('Nothing to sync');
    
    setLoading(true);
    const newQueue = [];
    let uploaded = 0;
    for (const item of queue) {
      try {
        await uploadData(item);
        uploaded++;
      } catch (e) {
        newQueue.push(item);
      }
    }
    await AsyncStorage.setItem('offlineQueue', JSON.stringify(newQueue));
    setLoading(false);
    updateOfflineCount();
    Alert.alert('Sync Complete', \`\${uploaded} uploaded. \${newQueue.length} remaining.\`);
  };

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={{textAlign:'center'}}>We need your permission to show the camera</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.btnSubmit}>
          <Text style={styles.btnText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {!photo ? (
        <CameraView style={styles.camera} facing={facing} ref={cameraRef}>
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.button} onPress={takePicture}>
              <View style={styles.innerButton} />
            </TouchableOpacity>
          </View>
        </CameraView>
      ) : (
        <View style={styles.preview}>
          <Image source={{ uri: photo }} style={styles.previewImage} />
          <View style={styles.actionButtons}>
            <TouchableOpacity style={[styles.btn, styles.btnRetake]} onPress={() => setPhoto(null)}>
              <Text style={styles.btnText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnSubmit]} onPress={submitAttendance}>
              {loading ? <ActivityIndicator color='#fff'/> : <Text style={styles.btnText}>Mark Attendance</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
      <View style={styles.footer}>
        <Text>Offline Records: {offlineCount}</Text>
        <TouchableOpacity onPress={syncOffline} style={styles.syncBtn}>
          <Text style={styles.syncText}>Sync Now</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  buttonContainer: { flex: 1, backgroundColor: 'transparent', flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', marginBottom: 40 },
  button: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' },
  innerButton: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'white', borderWidth: 2, borderColor: 'black' },
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  previewImage: { width: '90%', height: '70%', borderRadius: 10, marginBottom: 20 },
  actionButtons: { flexDirection: 'row', gap: 20 },
  btn: { padding: 15, borderRadius: 8, minWidth: 120, alignItems: 'center' },
  btnRetake: { backgroundColor: '#6c757d' },
  btnSubmit: { backgroundColor: '#28a745' },
  btnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  footer: { padding: 20, backgroundColor: '#eee', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  syncBtn: { padding: 10, backgroundColor: 'blue', borderRadius: 5 },
  syncText: { color: 'white', fontWeight: 'bold' }
});
`;

// ==========================================
// 2. BACKEND TEMPLATES
// ==========================================

const backendServerJs = `const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const fs = require('fs');
const app = express();
const PORT = 3000;
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, 'uploads/') },
  filename: function (req, file, cb) { cb(null, Date.now() + '-' + file.originalname) }
});
const upload = multer({ storage: storage });
const db = new sqlite3.Database('pagaar.db');
db.run(\`CREATE TABLE IF NOT EXISTS attendance (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, timestamp TEXT, lat REAL, lng REAL, photoPath TEXT)\`);
app.post('/attendance', upload.single('photo'), (req, res) => {
  const { name, lat, lng, timestamp } = req.body;
  const photoPath = req.file ? req.file.path : null;
  db.run('INSERT INTO attendance (name, timestamp, lat, lng, photoPath) VALUES (?,?,?,?,?)', [name, timestamp, lat, lng, photoPath], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, status: 'saved' });
  });
});
app.get('/attendance', (req, res) => {
  db.all('SELECT * FROM attendance ORDER BY id DESC', [], (err, rows) => res.json(rows));
});
app.listen(PORT, () => console.log(\`Backend running on http://0.0.0.0:\${PORT}\`));
`;

const backendPackageJson = {
    "name": "pagaar-backend",
    "version": "1.0.0",
    "main": "server.js",
    "scripts": { "start": "node server.js" },
    "dependencies": { "express": "^4.18.2", "cors": "^2.8.5", "sqlite3": "^5.1.6", "multer": "^1.4.5-lts.1" }
};

// ==========================================
// 3. MAIN EXECUTION
// ==========================================

function createDir(dirPath) {
    if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}
function createFile(filePath, content) {
    fs.writeFileSync(filePath, content.trim());
}

try {
    console.log("\\n🔧 STARTING REPAIR: Pagaar Book Mobile...");
    console.log("-------------------------------------------");

    // 1. Create Root
    createDir(projectRoot);

    // 2. Fix Backend
    console.log("Checking Backend...");
    const backendDir = path.join(projectRoot, 'backend');
    createDir(backendDir);
    createFile(path.join(backendDir, 'package.json'), JSON.stringify(backendPackageJson, null, 2));
    createFile(path.join(backendDir, 'server.js'), backendServerJs);

    // 3. REBUILD MOBILE APP
    console.log("\\n📱 REBUILDING MOBILE APP...");

    if (fs.existsSync(mobileDir)) {
        console.log("   - Deleting old 'mobile' folder...");
        try {
            execSync('npx rimraf mobile', { cwd: projectRoot, stdio: 'inherit' });
        } catch (e) {
            console.log("   - Warning: Could not delete, continuing...");
        }
    }

    console.log("   - Running 'create-expo-app' (1-2 minutes)...");
    execSync('npx create-expo-app@latest mobile --template blank --yes', { cwd: projectRoot, stdio: 'inherit' });

    console.log("\\n   - Installing Camera & Location libraries...");
    execSync('npx expo install expo-camera expo-location @react-native-async-storage/async-storage', { cwd: mobileDir, stdio: 'inherit' });

    console.log("   - Injecting Pagaar Book Logic...");
    fs.writeFileSync(path.join(mobileDir, 'App.js'), mobileAppJs);

    console.log("\\n✅ REPAIR COMPLETE!");
    console.log("-------------------------------------------");
    console.log("To run the fixed app:");
    console.log("1. cd pagaar-book/mobile");
    console.log("2. npx expo start --tunnel");
    console.log("-------------------------------------------");

} catch (error) {
    console.error("\\n❌ Error during repair:");
    console.error(error);
}
