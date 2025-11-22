import { useState, useEffect } from 'react';

function App() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetch('http://localhost:3000/attendance')
      .then(res => res.json())
      .then(data => setLogs(data));
  }, []);

  return (
    <div style={{ padding: 20, fontFamily: 'sans-serif' }}>
      <h1>Admin Dashboard</h1>
      <table border='1' cellPadding='10' style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Time</th>
            <th>Location</th>
            <th>Photo</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => (
            <tr key={log.id}>
              <td>{log.id}</td>
              <td>{log.name}</td>
              <td>{new Date(log.timestamp).toLocaleString()}</td>
              <td>{log.lat?.toFixed(4)}, {log.lng?.toFixed(4)}</td>
              <td>
                {log.photoPath && (
                  <img src={`http://localhost:3000/${log.photoPath}`} width='100' style={{borderRadius: 8}} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;