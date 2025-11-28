import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, Text, View, TouchableOpacity, Alert, Image, 
  ActivityIndicator, SafeAreaView, ScrollView, TextInput, 
  Modal, Dimensions, StatusBar, FlatList 
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons'; 

// --- CONFIGURATION ---
const SERVER_IP = "192.168.1.36"; 
const API_URL = `http://${SERVER_IP}:3000/attendance`;
const USERS_KEY = 'users_data';
const RECORDS_KEY = 'attendance_history';
const OFFLINE_KEY = 'offline_queue';
const MOCK_RECOGNITION_DELAY = 1500; // 1.5 seconds scan time

const { width } = Dimensions.get('window');

export default function App() {
  // --- PERMISSIONS & REFS ---
  const [camPermission, requestCamPermission] = useCameraPermissions();
  const [locPermission, requestLocPermission] = Location.useForegroundPermissions();
  const cameraRef = useRef(null);

  // --- APP STATE ---
  const [showCamera, setShowCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState('attendance'); // 'attendance' | 'registration'
  const [attendanceType, setAttendanceType] = useState('IN'); // 'IN' | 'OUT'
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [facing, setFacing] = useState('front');

  // --- DATA STATE ---
  const [users, setUsers] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [offlineCount, setOfflineCount] = useState(0);

  // --- MODALS & FORMS ---
  const [showManageUsers, setShowManageUsers] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedStaffReport, setSelectedStaffReport] = useState(null);
  
  // New User Form
  const [newName, setNewName] = useState('');
  const [newJob, setNewJob] = useState('');
  const [newSalary, setNewSalary] = useState('');
  const [newPhoto, setNewPhoto] = useState(null);

  // --- INITIALIZATION ---
  useEffect(() => {
    loadData();
    // Request permissions on load
    (async () => {
        await requestCamPermission();
        await requestLocPermission();
    })();
  }, []);

  const loadData = async () => {
    try {
      const u = await AsyncStorage.getItem(USERS_KEY);
      const r = await AsyncStorage.getItem(RECORDS_KEY);
      const q = await AsyncStorage.getItem(OFFLINE_KEY);
      
      if (u) setUsers(JSON.parse(u));
      if (r) setAttendanceRecords(JSON.parse(r));
      if (q) setOfflineCount(JSON.parse(q).length);
    } catch (e) {
      console.error("Load Error:", e);
    }
  };

  // --- CORE FUNCTIONS ---

  // 1. Start Recognition Flow
  const startAttendanceScan = async (type) => {
    if (users.length === 0) {
      Alert.alert("No Staff", "Please register staff members first.");
      return;
    }
    if (!camPermission?.granted) {
      const perm = await requestCamPermission();
      if (!perm.granted) {
        Alert.alert("Permission", "Camera permission is required");
        return;
      }
    }
    setAttendanceType(type); // Set IN or OUT
    setCameraMode('attendance');
    setPhoto(null);
    setShowCamera(true);
  };

  // 2. Start Registration Flow
  const startRegistration = async () => {
    if (!camPermission?.granted) {
      const perm = await requestCamPermission();
      if (!perm.granted) {
        Alert.alert("Permission", "Camera permission is required");
        return;
      }
    }
    setCameraMode('registration');
    setPhoto(null);
    setShowManageUsers(false); // Hide modal temporarily
    setShowCamera(true);
  };

  // 3. Take Picture Logic
  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photoData = await cameraRef.current.takePictureAsync({ 
          quality: 0.5,
          skipProcessing: true 
        });
        
        if (cameraMode === 'registration') {
          setNewPhoto(photoData.uri);
          setShowCamera(false);
          setShowManageUsers(true);
        } else {
          setPhoto(photoData.uri);
          processAttendance(photoData.uri);
        }
      } catch (e) {
        Alert.alert("Error", "Failed to capture image");
      }
    }
  };

  // 4. Process Attendance (Simulation + Upload)
  const processAttendance = async (capturedUri) => {
    setLoading(true);
    setLoadingText('Scanning Face...');

    try {
      // Step A: Simulate Face Recognition (Mock AI)
      const matchedUser = await mockFaceRecognition();
      
      if (!matchedUser) throw new Error("Face not recognized");
      
      setLoadingText(`Verifying: ${matchedUser.name}`);

      // Step B: Get Location (if allowed)
      let location = { coords: { latitude: 0, longitude: 0 } };
      if (locPermission?.granted) {
        try {
          location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
        } catch (e) { console.log("Loc Error", e); }
      }

      // Step C: Create Record
      const record = {
        recordId: Date.now().toString(),
        userId: matchedUser.id,
        userName: matchedUser.name,
        occupation: matchedUser.occupation,
        dailySalary: matchedUser.dailySalary,
        timestamp: new Date().toISOString(),
        type: attendanceType, // 'IN' or 'OUT'
        lat: location.coords.latitude,
        lng: location.coords.longitude,
        photoUri: capturedUri,
        synced: false
      };

      // Step D: Try Uploading
      await uploadData(record);
      
      // Success (Online)
      const updatedHistory = [...attendanceRecords, { ...record, synced: true }];
      setAttendanceRecords(updatedHistory);
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(updatedHistory));

      Alert.alert(
          attendanceType === 'IN' ? "Check In Success" : "Check Out Success", 
          `Marked for ${matchedUser.name}`
      );
      closeCamera();

    } catch (error) {
      console.log("Process Error:", error);
      
      // Offline Fallback Logic
      if (users.length > 0) {
        const offlineMatch = users[0]; // Assuming first user for demo logic
        
        const offlineRecord = {
          recordId: Date.now().toString(),
          userId: offlineMatch.id, // Fallback ID
          userName: `${offlineMatch.name} (Offline)`,
          occupation: offlineMatch.occupation,
          dailySalary: offlineMatch.dailySalary,
          timestamp: new Date().toISOString(),
          type: attendanceType,
          lat: 0,
          lng: 0,
          photoUri: capturedUri,
          synced: false
        };

        await saveOffline(offlineRecord);
        
        // Update UI immediately
        const updatedHistory = [...attendanceRecords, offlineRecord];
        setAttendanceRecords(updatedHistory);
        await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(updatedHistory));

        Alert.alert("Offline", "Network failed. Saved to offline queue.");
        closeCamera();
      } else {
        Alert.alert("Failed", "Could not recognize user.");
        setPhoto(null); // Allow retake
      }
    } finally {
      setLoading(false);
      updateOfflineCount();
    }
  };

  // --- MOCK API FUNCTIONS ---

  const mockFaceRecognition = () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        // RANDOMLY MATCH A USER FROM THE LIST
        if (users.length > 0) {
          const randomUser = users[Math.floor(Math.random() * users.length)];
          resolve(randomUser);
        } else {
          resolve(null);
        }
      }, MOCK_RECOGNITION_DELAY);
    });
  };

  const uploadData = async (data) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (Math.random() > 0.1) {
            console.log("Uploaded:", data);
            resolve(true);
        } else {
            reject(new Error("Simulated Network Error"));
        }
      }, 1000);
    });
  };

  // --- OFFLINE QUEUE MANAGEMENT ---

  const saveOffline = async (record) => {
    const currentQueue = JSON.parse(await AsyncStorage.getItem(OFFLINE_KEY) || '[]');
    const newQueue = [...currentQueue, record];
    await AsyncStorage.setItem(OFFLINE_KEY, JSON.stringify(newQueue));
  };

  const syncOffline = async () => {
    const queue = JSON.parse(await AsyncStorage.getItem(OFFLINE_KEY) || '[]');
    if (queue.length === 0) return Alert.alert("Info", "Nothing to sync");

    setLoading(true);
    let uploadedCount = 0;
    const failedQueue = [];

    for (const item of queue) {
      try {
        await uploadData(item);
        uploadedCount++;
      } catch (e) {
        failedQueue.push(item);
      }
    }

    if (uploadedCount > 0) {
        const updatedHistory = attendanceRecords.map(r => 
            queue.some(q => q.recordId === r.recordId && !failedQueue.includes(q)) 
            ? { ...r, synced: true, userName: r.userName.replace(' (Offline)', '') } 
            : r
        );
        setAttendanceRecords(updatedHistory);
        await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(updatedHistory));
    }

    await AsyncStorage.setItem(OFFLINE_KEY, JSON.stringify(failedQueue));
    setOfflineCount(failedQueue.length);
    setLoading(false);
    
    Alert.alert("Sync Report", `${uploadedCount} uploaded. ${failedQueue.length} failed.`);
  };

  // --- USER MANAGEMENT ---

  const registerUser = async () => {
    if (!newName || !newJob || !newSalary || !newPhoto) {
      Alert.alert("Missing Info", "Please fill all fields and take a photo");
      return;
    }

    const newUser = {
      id: Date.now().toString(),
      name: newName,
      occupation: newJob,
      dailySalary: parseFloat(newSalary),
      photoUri: newPhoto,
      createdAt: new Date().toISOString()
    };

    const updatedUsers = [...users, newUser];
    setUsers(updatedUsers);
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));
    // Try to push the user to the backend; if it fails, we'll keep the local copy
    (async () => {
      try {
        const res = await fetch(`http://${SERVER_IP}:3000/users`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newUser.id,
            name: newUser.name,
            occupation: newUser.occupation,
            dailySalary: newUser.dailySalary,
            createdAt: newUser.createdAt
          })
        });

        if (!res.ok) throw new Error('Server rejected');
        // optional: update local users from server response if needed
      } catch (e) {
        console.warn('Failed to sync new user to server:', e);
      } finally {
        Alert.alert('Success', 'Staff registered!');
        setNewName(''); setNewJob(''); setNewSalary(''); setNewPhoto(null);
      }
    })();
  };

  // Fetch users from backend and replace local list (safe fallback to local if request fails)
  const fetchUsersFromServer = async () => {
    try {
      const res = await fetch(`http://${SERVER_IP}:3000/users`);
      if (!res.ok) throw new Error('Fetch failed');
      const serverUsers = await res.json();
      if (Array.isArray(serverUsers)) {
        setUsers(serverUsers);
        await AsyncStorage.setItem(USERS_KEY, JSON.stringify(serverUsers));
        Alert.alert('Success', 'Users synced from server');
      } else {
        throw new Error('Invalid data');
      }
    } catch (e) {
      console.warn('Could not fetch users from server:', e);
      Alert.alert('Error', 'Could not fetch users from server');
    }
  };

  const deleteUser = async (id) => {
    const updated = users.filter(u => u.id !== id);
    setUsers(updated);
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(updated));
  };

  // --- REPORT GENERATION HELPERS ---
  const openStaffReport = (user) => {
    setSelectedStaffReport(user);
    setShowManageUsers(false);
    setShowReportModal(true);
  };

  const getCalendarData = (userId) => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const days = [];
    
    // Get unique dates worked
    const userRecords = attendanceRecords.filter(r => r.userId === userId);
    const workedDates = userRecords.map(r => new Date(r.timestamp).getDate());

    for (let i = 1; i <= daysInMonth; i++) {
        days.push({
            day: i,
            present: workedDates.includes(i)
        });
    }
    return { days, userRecords };
  };

  const calculateTotalSalary = (userRecords, dailySalary) => {
      const uniqueDays = new Set(userRecords.map(r => new Date(r.timestamp).toDateString())).size;
      return uniqueDays * dailySalary;
  };

  // --- UI HELPERS ---
  const closeCamera = () => {
    setShowCamera(false);
    setPhoto(null);
    if (cameraMode === 'registration') setShowManageUsers(true);
  };

  // --- COMPONENT: CALENDAR GRID ---
  const CalendarGrid = ({ userId, dailySalary }) => {
     const { days, userRecords } = getCalendarData(userId);
     const totalSalary = calculateTotalSalary(userRecords, dailySalary);
     
     return (
         <View style={styles.calendarContainer}>
             <View style={styles.salaryCard}>
                 <Text style={styles.salaryLabel}>Total Salary (This Month)</Text>
                 <Text style={styles.salaryValue}>₹{totalSalary.toLocaleString()}</Text>
                 <Text style={styles.salarySub}>{new Set(userRecords.map(r => new Date(r.timestamp).toDateString())).size} Days Present</Text>
             </View>

             <Text style={styles.calTitle}>Attendance Calendar ({new Date().toLocaleString('default', { month: 'long' })})</Text>
             <View style={styles.daysGrid}>
                 {days.map((d) => (
                     <View key={d.day} style={[styles.dayBox, d.present && styles.dayPresent]}>
                         <Text style={[styles.dayText, d.present && styles.dayTextPresent]}>{d.day}</Text>
                     </View>
                 ))}
             </View>
         </View>
     );
  };

  // --- RENDER ---

  if (showCamera) {
    return (
      <View style={styles.cameraContainer}>
        <StatusBar hidden />
        <CameraView style={styles.camera} facing={facing} ref={cameraRef}>
          <SafeAreaView style={styles.cameraUi}>
            
            {/* Header */}
            <View style={styles.camHeader}>
              <TouchableOpacity onPress={closeCamera} style={styles.iconBtn}>
                <Ionicons name="close" size={28} color="white" />
              </TouchableOpacity>
              <Text style={styles.camTitle}>
                {cameraMode === 'registration' ? 'Register Face' : `Scanning (${attendanceType})`}
              </Text>
              <View style={{width: 40}} /> 
            </View>

            {/* Content Area */}
            <View style={styles.camContent}>
              {cameraMode === 'attendance' && !photo && (
                <View style={[styles.scanFrame, { borderColor: attendanceType === 'IN' ? '#34C759' : '#FF3B30' }]}>
                   <View style={[styles.scanLine, { backgroundColor: attendanceType === 'IN' ? '#34C759' : '#FF3B30' }]} />
                </View>
              )}
              {loading && (
                 <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color="#007AFF" />
                    <Text style={styles.loadingText}>{loadingText}</Text>
                 </View>
              )}
            </View>

            {/* Footer */}
            <View style={styles.camFooter}>
              {photo ? (
                <View style={styles.previewControls}>
                   <Text style={{color:'white', marginBottom: 20}}>Processing...</Text>
                </View>
              ) : (
                <TouchableOpacity onPress={takePicture} style={styles.captureBtn}>
                   <View style={styles.innerCaptureBtn} />
                </TouchableOpacity>
              )}
            </View>

          </SafeAreaView>
        </CameraView>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.appTitle}>Pagaar Book</Text>
          <Text style={styles.appSubtitle}>Smart Attendance</Text>
        </View>
        <TouchableOpacity style={styles.settingsBtn} onPress={() => setShowManageUsers(true)}>
          <Ionicons name="people-outline" size={24} color="#333" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* CHECK IN / OUT BUTTONS */}
        <View style={styles.actionRow}>
            <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: '#34C759' }]} 
                onPress={() => startAttendanceScan('IN')}
            >
                <Ionicons name="enter-outline" size={32} color="white" />
                <Text style={styles.actionBtnText}>Check In</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: '#FF3B30' }]} 
                onPress={() => startAttendanceScan('OUT')}
            >
                <Ionicons name="exit-outline" size={32} color="white" />
                <Text style={styles.actionBtnText}>Check Out</Text>
            </TouchableOpacity>
        </View>

        {/* OFFLINE BAR */}
        {offlineCount > 0 && (
          <View style={styles.offlineBar}>
            <View style={{flexDirection:'row', alignItems:'center'}}>
              <Ionicons name="cloud-offline" size={20} color="#EA580C" />
              <Text style={styles.offlineText}>{offlineCount} Records Pending</Text>
            </View>
            <TouchableOpacity style={styles.syncBtn} onPress={syncOffline} disabled={loading}>
              {loading ? <ActivityIndicator color="white" size="small"/> : <Text style={styles.syncBtnText}>Sync</Text>}
            </TouchableOpacity>
          </View>
        )}

        {/* RECENT RECORDS */}
        <View style={styles.sectionHeader}>
           <Text style={styles.sectionTitle}>Today's Activity</Text>
        </View>

        {attendanceRecords.slice().reverse().slice(0, 10).map((item) => (
          <View key={item.recordId} style={styles.recordCard}>
             <View style={styles.recordLeft}>
                <Image source={{uri: item.photoUri}} style={styles.avatarSmall} />
                <View>
                   <Text style={styles.recordName}>{item.userName}</Text>
                   <Text style={styles.recordLocation}>
                     <Ionicons name="location-sharp" size={10} color="#999" /> 
                     {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                   </Text>
                </View>
             </View>
             <View style={styles.recordRight}>
               <View style={[styles.typeBadge, { backgroundColor: item.type === 'IN' ? '#E8F5E9' : '#FFEBEE' }]}>
                   <Text style={{ color: item.type === 'IN' ? '#2E7D32' : '#C62828', fontSize: 10, fontWeight: 'bold' }}>
                       {item.type || 'IN'}
                   </Text>
               </View>
               <Text style={styles.recordTime}>
                  {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
               </Text>
             </View>
          </View>
        ))}

        {attendanceRecords.length === 0 && (
          <Text style={styles.emptyText}>No attendance records yet.</Text>
        )}

      </ScrollView>

      {/* --- MODAL: MANAGE USERS --- */}
      <Modal visible={showManageUsers} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
             <Text style={styles.modalTitle}>Staff Directory</Text>
             <TouchableOpacity onPress={() => setShowManageUsers(false)}>
               <Ionicons name="close" size={28} color="#333" />
             </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            
            {/* ADD USER FORM */}
            <View style={styles.formCard}>
               <Text style={styles.formTitle}>Register New Staff</Text>
               <View style={{alignItems:'center', marginBottom: 15}}>
                 <TouchableOpacity onPress={startRegistration} style={styles.photoUploadBtn}>
                    {newPhoto ? <Image source={{uri: newPhoto}} style={styles.uploadedPhoto} /> : (
                      <>
                        <Ionicons name="camera" size={30} color="#ccc" />
                        <Text style={styles.photoBtnText}>Photo</Text>
                      </>
                    )}
                 </TouchableOpacity>
               </View>

               <TextInput style={styles.input} placeholder="Full Name" value={newName} onChangeText={setNewName} />
               <TextInput style={styles.input} placeholder="Job Title" value={newJob} onChangeText={setNewJob} />
               <TextInput style={styles.input} placeholder="Daily Salary (₹)" value={newSalary} onChangeText={setNewSalary} keyboardType="numeric" />

               <TouchableOpacity style={styles.saveBtn} onPress={registerUser}>
                 <Text style={styles.saveBtnText}>Save Staff</Text>
               </TouchableOpacity>
               <TouchableOpacity style={[styles.saveBtn, {backgroundColor:'#007AFF', marginTop:8}]} onPress={fetchUsersFromServer}>
                 <Text style={styles.saveBtnText}>Fetch Users From Server</Text>
               </TouchableOpacity>
            </View>

            {/* EXISTING LIST */}
            <Text style={styles.listTitle}>All Staff ({users.length})</Text>
            {users.map((u) => (
              <TouchableOpacity key={u.id} style={styles.userItem} onPress={() => openStaffReport(u)}>
                 <View style={{flexDirection:'row', alignItems:'center'}}>
                   <Image source={{uri: u.photoUri}} style={styles.avatarSmall} />
                   <View style={{marginLeft: 10}}>
                      <Text style={styles.userName}>{u.name}</Text>
                      <Text style={styles.userJob}>{u.occupation} • ₹{u.dailySalary}/day</Text>
                   </View>
                 </View>
                 <Ionicons name="chevron-forward" size={20} color="#ccc" />
              </TouchableOpacity>
            ))}

          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* --- MODAL: STAFF REPORT --- */}
      <Modal visible={showReportModal} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
            {selectedStaffReport && (
                <>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Staff Report</Text>
                    <TouchableOpacity onPress={() => setShowReportModal(false)}>
                        <Ionicons name="close" size={28} color="#333" />
                    </TouchableOpacity>
                </View>
                <ScrollView contentContainerStyle={styles.modalContent}>
                    
                    {/* PROFILE HEADER */}
                    <View style={{alignItems:'center', marginBottom: 20}}>
                        <Image source={{uri: selectedStaffReport.photoUri}} style={styles.avatarLarge} />
                        <Text style={styles.reportName}>{selectedStaffReport.name}</Text>
                        <Text style={styles.reportJob}>{selectedStaffReport.occupation}</Text>
                    </View>

                    {/* CALENDAR & SALARY */}
                    <CalendarGrid userId={selectedStaffReport.id} dailySalary={selectedStaffReport.dailySalary} />

                    {/* DETAILED HISTORY LIST */}
                    <Text style={styles.calTitle}>Detailed History</Text>
                    {attendanceRecords
                        .filter(r => r.userId === selectedStaffReport.id)
                        .slice().reverse()
                        .map((item, index) => (
                            <View key={index} style={styles.historyItem}>
                                <View>
                                    <Text style={styles.historyDate}>{new Date(item.timestamp).toDateString()}</Text>
                                    <Text style={styles.historyLoc}>
                                        <Ionicons name="location-outline" size={12} color="#666" /> 
                                        {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
                                    </Text>
                                </View>
                                <View style={{alignItems:'flex-end'}}>
                                    <Text style={[styles.historyType, {color: item.type === 'IN' ? '#34C759' : '#FF3B30'}]}>
                                        {item.type || 'IN'}
                                    </Text>
                                    <Text style={styles.historyTime}>
                                        {new Date(item.timestamp).toLocaleTimeString()}
                                    </Text>
                                </View>
                            </View>
                    ))}

                    <TouchableOpacity 
                        style={styles.deleteUserBtn} 
                        onPress={() => {
                            Alert.alert("Delete", "Are you sure?", [
                                {text:'Cancel'},
                                {text:'Delete', style:'destructive', onPress:() => {
                                    deleteUser(selectedStaffReport.id);
                                    setShowReportModal(false);
                                }}
                            ]);
                        }}
                    >
                        <Text style={{color:'white', fontWeight:'bold'}}>Delete Staff Member</Text>
                    </TouchableOpacity>

                </ScrollView>
                </>
            )}
        </SafeAreaView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  header: { 
    flexDirection: 'row', justifyContent:'space-between', alignItems:'center',
    padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E5EA'
  },
  appTitle: { fontSize: 22, fontWeight: '800', color: '#007AFF' },
  appSubtitle: { fontSize: 13, color: '#8E8E93' },
  
  scrollContent: { padding: 20 },
  
  // ACTION BUTTONS
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  actionBtn: {
      width: '48%', padding: 20, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
      shadowColor: '#000', shadowOffset:{width:0, height:2}, shadowOpacity:0.1, elevation:3
  },
  actionBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16, marginTop: 8 },

  offlineBar: {
    backgroundColor: '#FFF4E5', padding: 15, borderRadius: 12, marginBottom: 20,
    flexDirection: 'row', justifyContent:'space-between', alignItems:'center',
    borderWidth: 1, borderColor: '#FFD8A8'
  },
  offlineText: { color: '#C2410C', fontWeight: '600', marginLeft: 8 },
  syncBtn: { backgroundColor: '#EA580C', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 8 },
  syncBtnText: { color: 'white', fontWeight: 'bold', fontSize: 12 },

  sectionHeader: { marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1C1E' },

  recordCard: {
    backgroundColor: 'white', padding: 15, borderRadius: 12, marginBottom: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2
  },
  recordLeft: { flexDirection: 'row', alignItems: 'center' },
  recordName: { fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  recordLocation: { fontSize: 11, color: '#8E8E93', marginTop: 2 },
  recordTime: { fontSize: 12, color: '#1C1C1E', fontWeight: '500' },
  typeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-end', marginBottom: 4 },
  avatarSmall: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E5E5EA', marginRight: 12 },
  emptyText: { textAlign: 'center', color: '#8E8E93', marginTop: 20 },

  // CAMERA
  cameraContainer: { flex: 1, backgroundColor: 'black' },
  camera: { flex: 1 },
  cameraUi: { flex: 1, justifyContent: 'space-between' },
  camHeader: { padding: 20, flexDirection: 'row', justifyContent:'space-between', alignItems:'center' },
  camTitle: { color: 'white', fontSize: 18, fontWeight: '600' },
  camContent: { flex: 1, justifyContent:'center', alignItems:'center' },
  scanFrame: { width: 250, height: 250, borderWidth: 4, borderRadius: 20, overflow:'hidden', justifyContent:'center' },
  scanLine: { width: '100%', height: 2 },
  loadingOverlay: { 
    position: 'absolute', backgroundColor:'rgba(0,0,0,0.7)', padding: 20, borderRadius: 15,
    alignItems:'center' 
  },
  loadingText: { color: 'white', marginTop: 10, fontWeight: '600' },
  camFooter: { padding: 40, alignItems: 'center' },
  captureBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent:'center', alignItems:'center' },
  innerCaptureBtn: { width: 65, height: 65, borderRadius: 32.5, backgroundColor: 'white' },

  // MODAL
  modalContainer: { flex: 1, backgroundColor: '#F2F2F7' },
  modalHeader: { padding: 20, flexDirection: 'row', justifyContent:'space-between', alignItems:'center', backgroundColor:'white' },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  modalContent: { padding: 20 },
  formCard: { backgroundColor: 'white', padding: 20, borderRadius: 15, marginBottom: 25 },
  formTitle: { fontSize: 16, fontWeight: '700', marginBottom: 15, color: '#1C1C1E' },
  input: { 
    backgroundColor: '#F2F2F7', padding: 12, borderRadius: 10, marginBottom: 12, fontSize: 16 
  },
  saveBtn: { backgroundColor: '#34C759', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  photoUploadBtn: { 
    width: 100, height: 100, borderRadius: 50, backgroundColor: '#F2F2F7', 
    justifyContent:'center', alignItems:'center', overflow:'hidden', borderStyle:'dashed', borderWidth: 1, borderColor:'#ccc'
  },
  uploadedPhoto: { width: '100%', height: '100%' },
  photoBtnText: { fontSize: 12, color: '#8E8E93', marginTop: 5 },

  listTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10, marginLeft: 5, color: '#666' },
  userItem: { 
    flexDirection: 'row', justifyContent:'space-between', alignItems:'center',
    backgroundColor: 'white', padding: 15, borderRadius: 12, marginBottom: 10
  },
  userName: { fontSize: 16, fontWeight: '600' },
  userJob: { fontSize: 12, color: '#8E8E93' },

  // REPORT STYLES
  avatarLarge: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#E5E5EA', marginBottom: 10 },
  reportName: { fontSize: 22, fontWeight: 'bold' },
  reportJob: { fontSize: 16, color: '#666' },
  calendarContainer: { backgroundColor: 'white', borderRadius: 15, padding: 15, marginBottom: 20 },
  salaryCard: { backgroundColor: '#F0F9FF', padding: 15, borderRadius: 10, alignItems: 'center', marginBottom: 20 },
  salaryLabel: { fontSize: 12, color: '#007AFF', fontWeight: '600', textTransform:'uppercase' },
  salaryValue: { fontSize: 28, fontWeight: '800', color: '#007AFF', marginVertical: 5 },
  salarySub: { fontSize: 12, color: '#555' },
  calTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10, color: '#333' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  dayBox: { 
      width: (width - 80) / 7, height: 35, justifyContent: 'center', alignItems: 'center', 
      borderRadius: 5, backgroundColor: '#F2F2F7' 
  },
  dayPresent: { backgroundColor: '#34C759' },
  dayText: { fontSize: 12, color: '#333' },
  dayTextPresent: { color: 'white', fontWeight: 'bold' },
  
  historyItem: { 
      flexDirection: 'row', justifyContent:'space-between', paddingVertical: 12, 
      borderBottomWidth: 1, borderBottomColor: '#eee' 
  },
  historyDate: { fontSize: 14, fontWeight: '600', color: '#333' },
  historyLoc: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  historyType: { fontSize: 12, fontWeight: 'bold' },
  historyTime: { fontSize: 12, color: '#666' },
  
  deleteUserBtn: {
      backgroundColor: '#FF3B30', padding: 15, borderRadius: 10, 
      alignItems: 'center', marginTop: 20, marginBottom: 40
  }
});
