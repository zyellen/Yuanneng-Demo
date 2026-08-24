package com.example.energycontrol.device;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class DeviceRepository {

    private static final RowMapper<Device> DEVICE_ROW_MAPPER = DeviceRepository::mapDevice;
    private static final RowMapper<Telemetry> TELEMETRY_ROW_MAPPER = DeviceRepository::mapTelemetry;

    private final JdbcTemplate jdbcTemplate;

    public DeviceRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Device> findAll() {
        return jdbcTemplate.query("SELECT * FROM devices ORDER BY code", DEVICE_ROW_MAPPER);
    }

    public List<Device> findOnline() {
        return jdbcTemplate.query("SELECT * FROM devices WHERE online = 1 ORDER BY code", DEVICE_ROW_MAPPER);
    }

    public Optional<Device> findById(String id) {
        return jdbcTemplate.query("SELECT * FROM devices WHERE id = ?", DEVICE_ROW_MAPPER, id).stream().findFirst();
    }

    public List<Telemetry> findTelemetry(String deviceId, int limit) {
        return jdbcTemplate.query("""
                SELECT device_id, timestamp, temperature, pressure, voltage, load
                FROM (
                    SELECT device_id, timestamp, temperature, pressure, voltage, load
                    FROM telemetry
                    WHERE device_id = ?
                    ORDER BY timestamp DESC, id DESC
                    LIMIT ?
                ) recent
                ORDER BY timestamp ASC
                """, TELEMETRY_ROW_MAPPER, deviceId, limit);
    }

    @Transactional
    public void saveTelemetry(Telemetry telemetry) {
        jdbcTemplate.update("""
                UPDATE devices
                SET temperature = ?, pressure = ?, voltage = ?, load = ?
                WHERE id = ?
                """, telemetry.temperature(), telemetry.pressure(), telemetry.voltage(), telemetry.load(), telemetry.deviceId());

        jdbcTemplate.update("""
                INSERT INTO telemetry(device_id, timestamp, temperature, pressure, voltage, load)
                VALUES (?, ?, ?, ?, ?, ?)
                """, telemetry.deviceId(), telemetry.timestamp().toString(), telemetry.temperature(), telemetry.pressure(),
                telemetry.voltage(), telemetry.load());

        jdbcTemplate.update("""
                DELETE FROM telemetry
                WHERE device_id = ? AND id NOT IN (
                    SELECT id FROM telemetry WHERE device_id = ? ORDER BY timestamp DESC, id DESC LIMIT 120
                )
                """, telemetry.deviceId(), telemetry.deviceId());
    }

    private static Device mapDevice(ResultSet resultSet, int rowNumber) throws SQLException {
        return new Device(
                resultSet.getString("id"),
                resultSet.getString("code"),
                resultSet.getString("name"),
                resultSet.getString("type"),
                DeviceStatus.valueOf(resultSet.getString("status")),
                new DevicePosition(
                        resultSet.getDouble("position_x"),
                        resultSet.getDouble("position_y"),
                        resultSet.getDouble("position_z"),
                        resultSet.getDouble("rotation_y")
                ),
                resultSet.getDouble("temperature"),
                resultSet.getDouble("pressure"),
                resultSet.getDouble("voltage"),
                resultSet.getDouble("load"),
                resultSet.getInt("daily_output"),
                resultSet.getString("last_maintenance"),
                resultSet.getBoolean("online")
        );
    }

    private static Telemetry mapTelemetry(ResultSet resultSet, int rowNumber) throws SQLException {
        return new Telemetry(
                resultSet.getString("device_id"),
                OffsetDateTime.parse(resultSet.getString("timestamp")),
                resultSet.getDouble("temperature"),
                resultSet.getDouble("pressure"),
                resultSet.getDouble("voltage"),
                resultSet.getDouble("load")
        );
    }
}
