import React, { useState } from 'react';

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
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e.target.email.value, password: e.target.password.value })
    });
    const d = await res.json();
    if (d.token) { setToken(d.token); localStorage.setItem('token', d.token); }
    else alert("Login Failed");
  };

  const runPayroll = async () => {
    const res = await fetch(`${API}/payroll`, {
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
