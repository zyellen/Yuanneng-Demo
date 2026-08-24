INSERT OR IGNORE INTO devices VALUES
('robot-arm-01','RB-A01','一号六轴机械臂','机械臂','running',-4.4,0,-1.8,0.35,46.8,0.58,386.8,72,1280,'2026-08-12 09:30',1),
('cnc-01','CNC-B07','精密加工中心','数控机床','warning',0,0,-2.4,0,61.2,0.76,376.4,88,426,'2026-08-03 14:20',1),
('inspection-01','VI-C03','AI 视觉检测台','视觉检测台','running',4.1,0,-2.1,-0.15,38.5,0.58,386.8,54,1164,'2026-08-15 11:05',1),
('conveyor-01','CV-D12','主线传送带','传送带','running',-2.4,0,2.3,0,35.6,0.58,386.8,66,1342,'2026-08-10 16:40',1),
('assembly-01','AS-E05','柔性装配工位','装配工位','fault',2.3,0,2.2,0,73.4,0.30,356.2,0,608,'2026-07-28 08:15',1),
('buffer-01','BF-F02','物料缓存站','物料缓存站','offline',5.2,0,2.5,0,26.1,0.02,0,0,0,'2026-08-01 10:00',0);

INSERT INTO telemetry(device_id,timestamp,temperature,pressure,voltage,load)
SELECT seed.device_id, seed.timestamp, seed.temperature, seed.pressure, seed.voltage, seed.load
FROM (
    SELECT 'robot-arm-01' device_id,'2026-08-24T09:59:57+08:00' timestamp,46.2 temperature,0.57 pressure,386.1 voltage,70 load
    UNION ALL SELECT 'robot-arm-01','2026-08-24T09:59:58+08:00',46.5,0.58,386.5,71
    UNION ALL SELECT 'robot-arm-01','2026-08-24T09:59:59+08:00',46.8,0.58,386.8,72
    UNION ALL SELECT 'cnc-01','2026-08-24T09:59:57+08:00',60.7,0.74,377.2,86
    UNION ALL SELECT 'cnc-01','2026-08-24T09:59:58+08:00',61.0,0.75,376.8,87
    UNION ALL SELECT 'cnc-01','2026-08-24T09:59:59+08:00',61.2,0.76,376.4,88
    UNION ALL SELECT 'inspection-01','2026-08-24T09:59:57+08:00',38.1,0.57,387.2,52
    UNION ALL SELECT 'inspection-01','2026-08-24T09:59:58+08:00',38.3,0.58,387.0,53
    UNION ALL SELECT 'inspection-01','2026-08-24T09:59:59+08:00',38.5,0.58,386.8,54
    UNION ALL SELECT 'conveyor-01','2026-08-24T09:59:57+08:00',35.1,0.56,386.2,64
    UNION ALL SELECT 'conveyor-01','2026-08-24T09:59:58+08:00',35.4,0.57,386.5,65
    UNION ALL SELECT 'conveyor-01','2026-08-24T09:59:59+08:00',35.6,0.58,386.8,66
    UNION ALL SELECT 'assembly-01','2026-08-24T09:59:57+08:00',72.8,0.31,356.8,2
    UNION ALL SELECT 'assembly-01','2026-08-24T09:59:58+08:00',73.1,0.30,356.5,1
    UNION ALL SELECT 'assembly-01','2026-08-24T09:59:59+08:00',73.4,0.30,356.2,0
    UNION ALL SELECT 'buffer-01','2026-08-24T09:59:57+08:00',26.1,0.02,0,0
    UNION ALL SELECT 'buffer-01','2026-08-24T09:59:58+08:00',26.1,0.02,0,0
    UNION ALL SELECT 'buffer-01','2026-08-24T09:59:59+08:00',26.1,0.02,0,0
) seed
WHERE NOT EXISTS (SELECT 1 FROM telemetry);

INSERT OR IGNORE INTO alarms VALUES
('alarm-cnc-temperature','warning','cnc-01','CNC 主轴超温预警','主轴温度持续高于 60°C，建议检查冷却液循环。','2026-08-18T00:12:36+08:00','pending','张工'),
('alarm-assembly-fault','critical','assembly-01','装配工位执行器故障','扭矩执行器反馈中断，工位已停止生产。','2026-08-17T23:48:09+08:00','pending',NULL),
('alarm-cnc-pressure','warning','cnc-01','液压压力波动','最近 10 分钟压力波动超过建议范围。','2026-08-17T23:35:22+08:00','acknowledged','李工'),
('alarm-buffer-offline','info','buffer-01','缓存站离线','设备处于计划停机窗口，实时数据暂停。','2026-08-17T22:10:00+08:00','acknowledged','张工'),
('alarm-inspection-camera','info','inspection-01','视觉相机标定完成','相机标定参数已更新，检测任务恢复正常。','2026-08-17T20:26:41+08:00','closed','李工'),
('alarm-conveyor-load','warning','conveyor-01','传送带负载偏高','短时负载达到 82%，已自动降低输送速度。','2026-08-17T18:42:15+08:00','closed','张工');
