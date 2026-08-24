package com.example.energycontrol.alarm;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class AlarmRepository {

    private static final RowMapper<Alarm> ROW_MAPPER = AlarmRepository::mapAlarm;

    private final JdbcTemplate jdbcTemplate;

    public AlarmRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Alarm> findAll(AlarmStatus status) {
        if (status == null) {
            return jdbcTemplate.query("SELECT * FROM alarms ORDER BY occurred_at DESC", ROW_MAPPER);
        }
        return jdbcTemplate.query(
                "SELECT * FROM alarms WHERE status = ? ORDER BY occurred_at DESC",
                ROW_MAPPER,
                status.name()
        );
    }

    public Optional<Alarm> findById(String id) {
        return jdbcTemplate.query("SELECT * FROM alarms WHERE id = ?", ROW_MAPPER, id).stream().findFirst();
    }

    public Alarm updateStatus(String id, AlarmStatus status) {
        jdbcTemplate.update("UPDATE alarms SET status = ? WHERE id = ?", status.name(), id);
        return findById(id).orElseThrow();
    }

    public Alarm assign(String id, String assignee) {
        jdbcTemplate.update("UPDATE alarms SET assignee = ? WHERE id = ?", assignee, id);
        return findById(id).orElseThrow();
    }

    public void insert(Alarm alarm) {
        jdbcTemplate.update("""
                INSERT INTO alarms(id, level, device_id, title, description, occurred_at, status, assignee)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, alarm.id(), alarm.level().name(), alarm.deviceId(), alarm.title(), alarm.description(),
                alarm.occurredAt().toString(), alarm.status().name(), alarm.assignee());
    }

    public int count() {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM alarms", Integer.class);
        return count == null ? 0 : count;
    }

    public void deleteOldest() {
        jdbcTemplate.update("""
                DELETE FROM alarms
                WHERE id = (SELECT id FROM alarms ORDER BY occurred_at ASC LIMIT 1)
                """);
    }

    private static Alarm mapAlarm(ResultSet resultSet, int rowNumber) throws SQLException {
        return new Alarm(
                resultSet.getString("id"),
                AlarmLevel.valueOf(resultSet.getString("level")),
                resultSet.getString("device_id"),
                resultSet.getString("title"),
                resultSet.getString("description"),
                OffsetDateTime.parse(resultSet.getString("occurred_at")),
                AlarmStatus.valueOf(resultSet.getString("status")),
                resultSet.getString("assignee")
        );
    }
}
