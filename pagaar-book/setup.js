const fs = require('fs');
const path = require('path');
const { isModuleNamespaceObject } = require('util/types');

// We are already inside the 'pagaar-book' folder, so use current directory
const root = '.';

const files = {
  'docker-compose.yml': `version: '3.8'
services:
  postgres:
    image: postgres:alpine
    container_name: pagaar_db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
      POSTGRES_DB: pagaarbook
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
`,

  'backend/package.json': `{
  "name": "pagaar-backend",
  "version": "1.0.0",
  "scripts": {
    "start": "ts-node server.ts"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "pg": "^8.11.3",
    "typeorm": "^0.3.17",
    "reflect-metadata": "^0.1.13",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "multer": "^1.4.5-lts.1",
    "puppeteer": "^21.3.0",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "typescript": "^5.2.2",
    "ts-node": "^10.9.1",
    "@types/node": "^20.8.0",
    "@types/express": "^4.17.18",
    "@types/cors": "^2.8.14",
    "@types/bcryptjs": "^2.4.4",
    "@types/jsonwebtoken": "^9.0.3",
    "@types/multer": "^1.4.8"
  }
}
`,

  'backend/server.ts': `import "reflect-metadata";
import express from "express";
import cors from "cors";
import { DataSource, Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from "typeorm";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import multer from "multer";
import fs from "fs";

// --- ENTITIES ---
@Entity()
export class User {
  @PrimaryGeneratedColumn() id!: number;
  @Column() name!: string;
  @Column({ unique: true }) email!: string;
  @Column() password!: string;
  @Column() role!: 'admin' | 'employee';
  @Column("float", { default: 0 }) baseSalary!: number;
}

@Entity()
export class Attendance {
  @PrimaryGeneratedColumn() id!: number;
  @Column() userId!: number;
  @CreateDateColumn() timestamp!: Date;
  @Column() type!: 'CHECK_IN';
  @Column("float", { nullable: true }) lat!: number;
  @Column("float", { nullable: true }) lng!: number;
  @Column({ nullable: true }) photoUrl!: string;
}

@Entity()
export class Payslip {
  @PrimaryGeneratedColumn() id!: number;
  @Column() userId!: number;
  @ManyToOne(() => User) user!: User;
  @Column() month!: string;
  @Column("float") amount!: number;
  @Column() status!: 'GENERATED';
}

// --- DB CONFIG ---
const AppDataSource = new DataSource({
  type: "postgres",
  host: "localhost",
  port: 5432,
  username: "postgres",
  password: "password",
  database: "pagaarbook",
  synchronize: true,
  entities: [User, Attendance, Payslip],
});

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
const upload = multer({ dest: 'uploads/' });
const JWT_SECRET = "secret";

// --- ROUTES ---
app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await AppDataSource.getRepository(User).findOneBy({ email });
  if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: "Invalid" });
  res.json({ token: jwt.sign({ id: user.id }, JWT_SECRET), user });
});

app.post("/attendance", upload.single('photo'), async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);
    await AppDataSource.getRepository(Attendance).save({
      userId: decoded.id, type: 'CHECK_IN', ...req.body,
      photoUrl: req.file ? \`/uploads/\${req.file.filename}\` : null
    });
    res.json({ success: true });
  } catch (e) { res.status(401).send(); }
});

app.post("/payroll", async (req, res) => {
  const { month } = req.body;
  const users = await AppDataSource.getRepository(User).find({ where: { role: 'employee' } });
  const results = [];
  for (const u of users) {
    const count = await AppDataSource.getRepository(Attendance).count({ where: { userId: u.id } });
    const salary = Math.round((u.baseSalary / 30) * count);
    results.push(await AppDataSource.getRepository(Payslip).save({ userId: u.id, month, amount: salary, status: 'GENERATED' }));
  }
  res.json(results);
});

// --- INIT ---
AppDataSource.initialize().then(async () => {
  if (await AppDataSource.getRepository(User).count() === 0) {
    const pass = bcrypt.hashSync("123456", 10);
    await AppDataSource.getRepository(User).save([
      { name: "Admin", email: "admin@pagaar.com", password: pass, role: "admin", baseSalary: 0 },
      { name: "Raju", email: "raju@pagaar.com", password: pass, role: "employee", baseSalary: 15000 }
    ]);
    console.log("SEEDED DB");
  }
  if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
  app.listen(4000, () => console.log("Backend on 4000"));
});
`,

  'admin/src/App.tsx': `import React, { useState } from 'react';

// Simple Card Component for Layout
const Card = ({ children, title }: any) => (
  <div className="bg-white p-6 rounded-lg shadow-md mb-4">
    <h3 className="text-xl font-bold mb-4 border-b pb-2">{title}</h3>
    {children}
  </div>
);

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [payslips, setPayslips] = useState([]);
  const API = "http://localhost:4000";

  const login = async (e: any) => {
    e.preventDefault();
    const res = await fetch(\`\${API}/auth/login\`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e.target.email.value, password: e.target.password.value })
    });
    const d = await res.json();
    if (d.token) { setToken(d.token); localStorage.setItem('token', d.token); }
    else alert("Login Failed");
  };

  const runPayroll = async () => {
    const res = await fetch(\`\${API}/payroll\`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month: "2025-11" })
    });
    setPayslips(await res.json());
  };

  if (!token) return (
    <div className="min-h-screen flex justify-center items-center bg-blue-50">
      <form onSubmit={login} className="bg-white p-8 rounded shadow w-96">
        <h1 className="text-xl font-bold mb-4 text-blue-600">Admin Login</h1>
        <input name="email" placeholder="Email" defaultValue="admin@pagaar.com" className="w-full border p-2 mb-2"/>
        <input name="password" type="password" defaultValue="123456" className="w-full border p-2 mb-4"/>
        <button className="w-full bg-blue-600 text-white p-2 rounded">Login</button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between mb-6">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <button onClick={()=>{setToken(null);localStorage.clear()}} className="text-red-500">Logout</button>
        </div>
        <Card title="Payroll">
          <button onClick={runPayroll} className="bg-green-600 text-white px-4 py-2 rounded">Generate Payroll</button>
        </Card>
        {payslips.length > 0 && <Card title="Payslips">
          {payslips.map((p:any) => (
            <div key={p.id} className="border-b p-2 flex justify-between">
              <span>{p.name}</span>
              <span className="text-green-600 font-bold">₹{p.amount}</span>
            </div>
          ))}
        </Card>}
      </div>
    </div>
  );
}
`,

  'mobile/App.tsx': `import React, { useState, useEffect } from 'react';
import { Text, View, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Camera, CameraType } from 'expo-camera';
import * as Location from 'expo-location';

// UPDATE THIS IP TO YOUR LAPTOP'S IP (Run 'ipconfig' in terminal to find it)
const API = "http://192.168.1.X:4000"; 

export default function App() {
  const [token, setTok] = useState(null);
  const [perm, setPerm] = useState(false);
  const [cam, setCam] = useState(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    (async () => {
      const c = await Camera.requestCameraPermissionsAsync();
      const l = await Location.requestForegroundPermissionsAsync();
      setPerm(c.status === 'granted' && l.status === 'granted');
    })();
  }, []);

  const login = async () => {
    setLoad(true);
    try {
      const r = await fetch(\`\${API}/auth/login\`, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:'raju@pagaar.com', password:'123456'})
      });
      const d = await r.json();
      if(d.token) setTok(d.token);
      else Alert.alert("Fail");
    } catch(e){ Alert.alert("Error", "Check IP Address in code"); }
    setLoad(false);
  };

  const mark = async () => {
    if(!cam) return;
    setLoad(true);
    const p = await cam.takePictureAsync({quality:0.5});
    const l = await Location.getCurrentPositionAsync({});
    const f = new FormData();
    // @ts-ignore
    f.append('photo', {uri:p.uri, name:'s.jpg', type:'image/jpeg'});
    f.append('lat', String(l.coords.latitude));
    f.append('lng', String(l.coords.longitude));
    const r = await fetch(\`\${API}/attendance\`, {
        method:'POST', headers:{'Authorization': \`Bearer \${token}\`}, body:f
    });
    Alert.alert(r.ok?"Done":"Fail");
    setLoad(false);
  };

  if(!perm) return <Text style={{marginTop:50, textAlign:'center'}}>Need Permissions</Text>;
  if(!token) return (
    <View style={{flex:1, justifyContent:'center', alignItems:'center'}}>
      <Text style={{fontSize:24, marginBottom:20}}>Pagaar Book</Text>
      <TouchableOpacity onPress={login} style={{backgroundColor:'blue', padding:15}}>
        <Text style={{color:'white'}}>{load?"...":"Login as Raju"}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{flex:1}}>
      <Camera style={{flex:1}} type={CameraType.front} ref={setCam}>
        <View style={{flex:1, justifyContent:'flex-end', alignItems:'center', marginBottom:50}}>
          <TouchableOpacity onPress={mark} style={{width:70, height:70, borderRadius:35, backgroundColor:'red', justifyContent:'center', alignItems:'center'}}>
             <Text style={{color:'white'}}>MARK</Text>
          </TouchableOpacity>
        </View>
      </Camera>
    </View>
  );
}
`
};

// Create files
Object.entries(files).forEach(([filepath, content]) => {
  const fullPath = path.join(root, filepath);
  const dir = path.dirname(fullPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(fullPath, content);
  console.log('Created:', fullPath);
});

console.log('\\nSUCCESS! Code injected into Admin and Mobile folders.');

