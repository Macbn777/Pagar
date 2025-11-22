const fs = require('fs');
const path = require('path');

const projectRoot = path.join(process.cwd(), 'pagaar-book');

// --- File Templates ---

const backendPackageJson = {
    "name": "pagaar-book-backend",
    "version": "1.0.0",
    "main": "server.js",
    "scripts": {
        "start": "node server.js",
        "dev": "nodemon server.js"
    },
    "dependencies": {
        "express": "^4.18.2",
        "cors": "^2.8.5",
        "sqlite3": "^5.1.6"
    },
    "devDependencies": {
        "nodemon": "^3.0.1"
    }
};

const backendServerJs = [
    "const express = require('express');",
    "const cors = require('cors');",
    "const db = require('./database');",
    "",
    "const app = express();",
    "const PORT = 3000;",
    "",
    "app.use(cors());",
    "app.use(express.json());",
    "",
    "// Test route",
    "app.get('/', (req, res) => {",
    "  res.send('Pagaar Book Backend is Running!');",
    "});",
    "",
    "// API: Get all employees",
    "app.get('/api/employees', (req, res) => {",
    "  const sql = 'SELECT * FROM employees';",
    "  db.all(sql, [], (err, rows) => {",
    "    if (err) {",
    "      return res.status(400).json({ 'error': err.message });",
    "    }",
    "    res.json({",
    "      'message': 'success',",
    "      'data': rows",
    "    });",
    "  });",
    "});",
    "",
    "// API: Add new employee",
    "app.post('/api/employees', (req, res) => {",
    "  const { name, role, salary } = req.body;",
    "  const sql = 'INSERT INTO employees (name, role, salary) VALUES (?,?,?)';",
    "  const params = [name, role, salary];",
    "  db.run(sql, params, function (err, result) {",
    "    if (err) {",
    "      return res.status(400).json({ 'error': err.message });",
    "    }",
    "    res.json({",
    "      'message': 'success',",
    "      'data': { id: this.lastID, name, role, salary }",
    "    });",
    "  });",
    "});",
    "",
    "app.listen(PORT, () => {",
    "  console.log(`Server running on http://localhost:${PORT}`);",
    "});"
].join('\\n');

const backendDatabaseJs = [
    "const sqlite3 = require('sqlite3').verbose();",
    "",
    "const DBSOURCE = 'db.sqlite';",
    "",
    "let db = new sqlite3.Database(DBSOURCE, (err) => {",
    "  if (err) {",
    "    console.error(err.message);",
    "    throw err;",
    "  } else {",
    "    console.log('Connected to the SQLite database.');",
    "    db.run(`CREATE TABLE employees (",
    "            id INTEGER PRIMARY KEY AUTOINCREMENT,",
    "            name text, ",
    "            role text, ",
    "            salary integer",
    "            )`,",
    "      (err) => {",
    "        if (err) {",
    "          // Table already created",
    "        } else {",
    "          // Table just created, creating some rows",
    "          const insert = 'INSERT INTO employees (name, role, salary) VALUES (?,?,?)';",
    "          db.run(insert, ['Aakash', 'Developer', 50000]);",
    "          db.run(insert, ['Ravi', 'Designer', 45000]);",
    "        }",
    "      });",
    "  }",
    "});",
    "",
    "module.exports = db;"
].join('\\n');

const adminIndexHtml = [
    "<!DOCTYPE html>",
    "<html lang='en'>",
    "<head>",
    "    <meta charset='UTF-8'>",
    "    <meta name='viewport' content='width=device-width, initial-scale=1.0'>",
    "    <title>Pagaar Book Admin</title>",
    "    <link rel='stylesheet' href='style.css'>",
    "</head>",
    "<body>",
    "    <div class='container'>",
    "        <h1>Pagaar Book Admin</h1>",
    "        ",
    "        <div class='card'>",
    "            <h2>Add Employee</h2>",
    "            <form id='addEmployeeForm'>",
    "                <input type='text' id='name' placeholder='Name' required>",
    "                <input type='text' id='role' placeholder='Role' required>",
    "                <input type='number' id='salary' placeholder='Salary' required>",
    "                <button type='submit'>Add Employee</button>",
    "            </form>",
    "        </div>",
    "",
    "        <div class='card'>",
    "            <h2>Employee List</h2>",
    "            <ul id='employeeList'>",
    "                <!-- Employees will appear here -->",
    "            </ul>",
    "        </div>",
    "    </div>",
    "    <script src='script.js'></script>",
    "</body>",
    "</html>"
].join('\\n');

const adminStyleCss = [
    "body { font-family: sans-serif; background-color: #f4f4f9; padding: 20px; }",
    ".container { max-width: 600px; margin: 0 auto; }",
    ".card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.1); margin-bottom: 20px; }",
    "input { display: block; width: 100%; margin-bottom: 10px; padding: 8px; box-sizing: border-box; }",
    "button { background-color: #28a745; color: white; border: none; padding: 10px 20px; cursor: pointer; width: 100%; }",
    "button:hover { background-color: #218838; }",
    "ul { list-style: none; padding: 0; }",
    "li { background: #eee; margin-bottom: 5px; padding: 10px; border-radius: 4px; display: flex; justify-content: space-between; }"
].join('\\n');

const adminScriptJs = [
    "const API_URL = 'http://localhost:3000/api/employees';",
    "",
    "async function fetchEmployees() {",
    "    const response = await fetch(API_URL);",
    "    const result = await response.json();",
    "    const list = document.getElementById('employeeList');",
    "    list.innerHTML = '';",
    "    result.data.forEach(emp => {",
    "        const li = document.createElement('li');",
    "        li.textContent = `${emp.name} - ${emp.role} (₹${emp.salary})`;",
    "        list.appendChild(li);",
    "    });",
    "}",
    "",
    "document.getElementById('addEmployeeForm').addEventListener('submit', async (e) => {",
    "    e.preventDefault();",
    "    const name = document.getElementById('name').value;",
    "    const role = document.getElementById('role').value;",
    "    const salary = document.getElementById('salary').value;",
    "",
    "    await fetch(API_URL, {",
    "        method: 'POST',",
    "        headers: { 'Content-Type': 'application/json' },",
    "        body: JSON.stringify({ name, role, salary })",
    "    });",
    "",
    "    document.getElementById('addEmployeeForm').reset();",
    "    fetchEmployees();",
    "});",
    "",
    "fetchEmployees();"
].join('\\n');

const mobilePackageJson = {
    "name": "pagaar-book-mobile",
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
        "react-native": "0.72.6"
    },
    "devDependencies": {
        "@babel/core": "^7.20.0"
    },
    "private": true
};

const mobileAppJson = {
    "expo": {
        "name": "pagaar-book-mobile",
        "slug": "pagaar-book-mobile",
        "version": "1.0.0",
        "orientation": "portrait",
        "icon": "./assets/icon.png",
        "userInterfaceStyle": "light",
        "splash": {
            "image": "./assets/splash.png",
            "resizeMode": "contain",
            "backgroundColor": "#ffffff"
        },
        "assetBundlePatterns": [
            "**/*"
        ],
        "ios": {
            "supportsTablet": true
        },
        "android": {
            "adaptiveIcon": {
                "foregroundImage": "./assets/adaptive-icon.png",
                "backgroundColor": "#ffffff"
            }
        },
        "web": {
            "favicon": "./assets/favicon.png"
        }
    }
};

const mobileAppJs = [
    "import { StatusBar } from 'expo-status-bar';",
    "import { useEffect, useState } from 'react';",
    "import { StyleSheet, Text, View, FlatList, SafeAreaView } from 'react-native';",
    "",
    "// IMPORTANT: Replace 'localhost' with your computer's IP address if running on a real phone!",
    "// Example: const API_URL = 'http://192.168.1.5:3000/api/employees';",
    "const API_URL = 'http://localhost:3000/api/employees';",
    "",
    "export default function App() {",
    "  const [employees, setEmployees] = useState([]);",
    "",
    "  useEffect(() => {",
    "    fetchEmployees();",
    "  }, []);",
    "",
    "  const fetchEmployees = async () => {",
    "    try {",
    "      const response = await fetch(API_URL);",
    "      const json = await response.json();",
    "      setEmployees(json.data);",
    "    } catch (error) {",
    "      console.error('Error fetching data:', error);",
    "    }",
    "  };",
    "",
    "  return (",
    "    <SafeAreaView style={styles.container}>",
    "      <Text style={styles.header}>Pagaar Book Mobile</Text>",
    "      <FlatList",
    "        data={employees}",
    "        keyExtractor={(item) => item.id.toString()}",
    "        renderItem={({ item }) => (",
    "          <View style={styles.card}>",
    "            <Text style={styles.name}>{item.name}</Text>",
    "            <Text style={styles.role}>{item.role}</Text>",
    "            <Text style={styles.salary}>₹{item.salary}</Text>",
    "          </View>",
    "        )}",
    "      />",
    "      <StatusBar style='auto' />",
    "    </SafeAreaView>",
    "  );",
    "}",
    "",
    "const styles = StyleSheet.create({",
    "  container: {",
    "    flex: 1,",
    "    backgroundColor: '#f0f2f5',",
    "    paddingTop: 50,",
    "    paddingHorizontal: 20,",
    "  },",
    "  header: {",
    "    fontSize: 24,",
    "    fontWeight: 'bold',",
    "    marginBottom: 20,",
    "    textAlign: 'center',",
    "  },",
    "  card: {",
    "    backgroundColor: '#fff',",
    "    padding: 15,",
    "    borderRadius: 10,",
    "    marginBottom: 10,",
    "    shadowColor: '#000',",
    "    shadowOffset: { width: 0, height: 1 },",
    "    shadowOpacity: 0.2,",
    "    shadowRadius: 1.41,",
    "    elevation: 2,",
    "  },",
    "  name: {",
    "    fontSize: 18,",
    "    fontWeight: 'bold',",
    "  },",
    "  role: {",
    "    fontSize: 14,",
    "    color: '#666',",
    "  },",
    "  salary: {",
    "    fontSize: 16,",
    "    color: '#28a745',",
    "    marginTop: 5,",
    "  },",
    "});"
].join('\\n');

// --- Helper Functions ---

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

// --- Main Execution ---

try {
    console.log("Starting Magic Setup for Pagaar Book...");

    // 1. Create Root
    createDir(projectRoot);

    // 2. Create Backend
    const backendDir = path.join(projectRoot, 'backend');
    createDir(backendDir);
    createFile(path.join(backendDir, 'package.json'), JSON.stringify(backendPackageJson, null, 2));
    createFile(path.join(backendDir, 'server.js'), backendServerJs);
    createFile(path.join(backendDir, 'database.js'), backendDatabaseJs);

    // 3. Create Admin
    const adminDir = path.join(projectRoot, 'admin');
    createDir(adminDir);
    createFile(path.join(adminDir, 'index.html'), adminIndexHtml);
    createFile(path.join(adminDir, 'style.css'), adminStyleCss);
    createFile(path.join(adminDir, 'script.js'), adminScriptJs);

    // 4. Create Mobile
    const mobileDir = path.join(projectRoot, 'mobile');
    createDir(mobileDir);
    createFile(path.join(mobileDir, 'package.json'), JSON.stringify(mobilePackageJson, null, 2));
    createFile(path.join(mobileDir, 'app.json'), JSON.stringify(mobileAppJson, null, 2));
    createFile(path.join(mobileDir, 'App.js'), mobileAppJs);

    console.log("\\n✅ Setup Complete!");
    console.log("Follow the instructions to start your app.");

} catch (error) {
    console.error("\\n❌ Error during setup:");
    console.error(error);
    fs.writeFileSync('error.log', error.toString() + "\\n" + (error.stack || ''));
}
