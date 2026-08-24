package com.example.energycontrol.alarm;

import java.time.OffsetDateTime;

public record Alarm(
        String id,
        AlarmLevel level,
        String deviceId,
        String title,
        String description,
        OffsetDateTime occurredAt,
        AlarmStatus status,
        String assignee
) {
}
