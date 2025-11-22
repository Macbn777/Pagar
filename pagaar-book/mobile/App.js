import { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, Image, ActivityIndicator, SafeAreaView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

// --- CONFIGURATION ---
// REPLACE THIS WITH YOUR COMPUTER'S IP ADDRESS
const SERVER_IP = "192.168.1.36";
const API_URL = `http://${SERVER_IP}:3000/attendance`;

export default function App() {
    const [permission, requestPermission] = useCameraPermissions();
    const [locationPermission, requestLocationPermission] = Location.useForegroundPermissions();

    const cameraRef = useRef(null);
    const [showCamera, setShowCamera] = useState(false);
    const [photo, setPhoto] = useState(null);
    const [loading, setLoading] = useState(false);
    const [offlineCount, setOfflineCount] = useState(0);
    const [facing, setFacing] = useState('front');

    useEffect(() => {
        updateOfflineCount();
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
            setShowCamera(false);
        } catch (error) {
            console.log('Offline mode:', error);
            let loc = { coords: { latitude: 0, longitude: 0 } };
            try { loc = await Location.getCurrentPositionAsync({}); } catch (e) { }

            await saveOffline(photo, loc);
            Alert.alert('Saved Offline', 'No internet. Saved to device.');
            setPhoto(null);
            setShowCamera(false);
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
        Alert.alert('Sync Complete', `${uploaded} uploaded. ${newQueue.length} remaining.`);
    };

    // Home Screen - Show before camera
    if (!showCamera && !photo) {
        return (
            <SafeAreaView style={styles.homeContainer}>
                <View style={styles.homeContent}>
                    <Text style={styles.homeTitle}>📸 Pagaar Book</Text>
                    <Text style={styles.homeSubtitle}>Attendance System</Text>

                    <TouchableOpacity
                        style={styles.markAttendanceBtn}
                        onPress={async () => {
                            if (!permission?.granted) await requestPermission();
                            if (!locationPermission?.granted) await requestLocationPermission();
                            setShowCamera(true);
                        }}
                    >
                        <Text style={styles.markAttendanceBtnText}>📷 Mark Attendance</Text>
                    </TouchableOpacity>

                    <View style={styles.offlineSection}>
                        <Text style={styles.offlineText}>Offline Records: {offlineCount}</Text>
                        {offlineCount > 0 && (
                            <TouchableOpacity onPress={syncOffline} style={styles.syncBtnHome}>
                                <Text style={styles.syncText}>🔄 Sync Now</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </SafeAreaView>
        );
    }
    if (!permission) return <View />;
    if (!permission.granted) {
        return (
            <View style={styles.container}>
                <Text style={{ textAlign: 'center' }}>We need your permission to show the camera</Text>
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
                    <View style={styles.topBar}>
                        <TouchableOpacity style={styles.backBtn} onPress={() => setShowCamera(false)}>
                            <Text style={styles.backBtnText}>← Back</Text>
                        </TouchableOpacity>
                    </View>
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
                            {loading ? <ActivityIndicator color='#fff' /> : <Text style={styles.btnText}>Mark Attendance</Text>}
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
    homeContainer: { flex: 1, backgroundColor: '#1a1a2e' },
    homeContent: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    homeTitle: { fontSize: 48, fontWeight: 'bold', color: '#fff', marginBottom: 10 },
    homeSubtitle: { fontSize: 20, color: '#aaa', marginBottom: 60 },
    markAttendanceBtn: { backgroundColor: '#28a745', paddingVertical: 20, paddingHorizontal: 60, borderRadius: 15, marginBottom: 40, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 },
    markAttendanceBtnText: { color: 'white', fontSize: 24, fontWeight: 'bold' },
    offlineSection: { alignItems: 'center', marginTop: 20 },
    offlineText: { color: '#fff', fontSize: 16, marginBottom: 10 },
    syncBtnHome: { backgroundColor: '#007bff', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 8 },
    container: { flex: 1, backgroundColor: '#000' },
    camera: { flex: 1 },
    topBar: { position: 'absolute', top: 40, left: 20, zIndex: 10 },
    backBtn: { backgroundColor: 'rgba(0,0,0,0.5)', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8 },
    backBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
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
