import "reflect-metadata";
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
      photoUrl: req.file ? `/uploads/${req.file.filename}` : null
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
