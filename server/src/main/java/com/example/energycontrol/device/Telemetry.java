package com.example.energycontrol.device;

import java.time.OffsetDateTime;

public record Telemetry(
        String deviceId,
        OffsetDateTime timestamp,
        double temperature,
        double pressure,
        double voltage,
        double load
) {
}
