package com.example.energycontrol.device;

public record Device(
        String id,
        String code,
        String name,
        String type,
        DeviceStatus status,
        DevicePosition position,
        double temperature,
        double pressure,
        double voltage,
        double load,
        int dailyOutput,
        String lastMaintenance,
        boolean online
) {
}
