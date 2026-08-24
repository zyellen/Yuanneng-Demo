CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('running', 'warning', 'offline', 'fault')),
    position_x REAL NOT NULL,
    position_y REAL NOT NULL,
    position_z REAL NOT NULL,
    rotation_y REAL NOT NULL,
    temperature REAL NOT NULL,
    pressure REAL NOT NULL,
    voltage REAL NOT NULL,
    load REAL NOT NULL,
    daily_output INTEGER NOT NULL,
    last_maintenance TEXT NOT NULL,
    online INTEGER NOT NULL CHECK (online IN (0, 1))
);

CREATE TABLE IF NOT EXISTS telemetry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    temperature REAL NOT NULL,
    pressure REAL NOT NULL,
    voltage REAL NOT NULL,
    load REAL NOT NULL,
    FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE INDEX IF NOT EXISTS idx_telemetry_device_time
    ON telemetry(device_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS alarms (
    id TEXT PRIMARY KEY,
    level TEXT NOT NULL CHECK (level IN ('critical', 'warning', 'info')),
    device_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'acknowledged', 'closed')),
    assignee TEXT,
    FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE INDEX IF NOT EXISTS idx_alarms_occurred_at
    ON alarms(occurred_at DESC);
