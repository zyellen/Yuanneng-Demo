package com.example.energycontrol.realtime;

import com.example.energycontrol.alarm.Alarm;
import com.example.energycontrol.alarm.AlarmLevel;
import com.example.energycontrol.alarm.AlarmRepository;
import com.example.energycontrol.alarm.AlarmStatus;
import com.example.energycontrol.device.Device;
import com.example.energycontrol.device.DeviceRepository;
import com.example.energycontrol.device.DeviceStatus;
import com.example.energycontrol.device.Telemetry;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "app.realtime.enabled", havingValue = "true", matchIfMissing = true)
public class RealtimeSimulationService {

    private static final ZoneId APPLICATION_ZONE = ZoneId.of("Asia/Shanghai");

    private final DeviceRepository deviceRepository;
    private final AlarmRepository alarmRepository;
    private final SseEventService sseEventService;
    private final int alarmEveryTicks;
    private final int maxAlarms;
    private final AtomicLong tickCounter = new AtomicLong();

    public RealtimeSimulationService(
            DeviceRepository deviceRepository,
            AlarmRepository alarmRepository,
            SseEventService sseEventService,
            @Value("${app.realtime.alarm-every-ticks:25}") int alarmEveryTicks,
            @Value("${app.realtime.max-alarms:12}") int maxAlarms
    ) {
        if (alarmEveryTicks < 1) {
            throw new IllegalArgumentException("app.realtime.alarm-every-ticks must be at least 1");
        }
        if (maxAlarms < 1) {
            throw new IllegalArgumentException("app.realtime.max-alarms must be at least 1");
        }
        this.deviceRepository = deviceRepository;
        this.alarmRepository = alarmRepository;
        this.sseEventService = sseEventService;
        this.alarmEveryTicks = alarmEveryTicks;
        this.maxAlarms = maxAlarms;
    }

    @Scheduled(fixedDelayString = "${app.realtime.interval-ms:1200}")
    @Transactional
    public void simulate() {
        List<Device> onlineDevices = deviceRepository.findOnline();
        OffsetDateTime timestamp = OffsetDateTime.now(APPLICATION_ZONE);
        for (Device device : onlineDevices) {
            Telemetry telemetry = nextTelemetry(device, timestamp);
            deviceRepository.saveTelemetry(telemetry);
            sseEventService.publishTelemetry(telemetry);
        }

        long tick = tickCounter.incrementAndGet();
        if (tick % alarmEveryTicks == 0 && !onlineDevices.isEmpty()) {
            Alarm alarm = createAlarm(onlineDevices, timestamp, tick);
            if (alarmRepository.count() >= maxAlarms) {
                alarmRepository.deleteOldest();
            }
            alarmRepository.insert(alarm);
            sseEventService.publishAlarm(alarm);
        }
    }

    private Telemetry nextTelemetry(Device device, OffsetDateTime timestamp) {
        TelemetryBounds bounds = boundsFor(device.status());
        double temperature = fluctuate(device.temperature(), bounds.minimumTemperature(), bounds.maximumTemperature(), 2.2, 1);
        double pressure = fluctuate(device.pressure(), bounds.minimumPressure(), bounds.maximumPressure(), 0.06, 2);
        double voltage = fluctuate(device.voltage(), bounds.minimumVoltage(), bounds.maximumVoltage(), 3.2, 1);
        double load = fluctuate(device.load(), bounds.minimumLoad(), bounds.maximumLoad(), 7, 0);
        return new Telemetry(device.id(), timestamp, temperature, pressure, voltage, load);
    }

    private Alarm createAlarm(List<Device> devices, OffsetDateTime timestamp, long tick) {
        long alarmSequence = tick / alarmEveryTicks;
        Device device = devices.get((int) (alarmSequence % devices.size()));
        boolean warning = device.status() == DeviceStatus.warning
                || device.status() == DeviceStatus.fault
                || alarmSequence % 2 == 0;
        AlarmLevel level = warning ? AlarmLevel.warning : AlarmLevel.info;
        String suffix = String.format(Locale.ROOT, "%d-%04d", timestamp.toInstant().toEpochMilli(), tick % 10000);
        return new Alarm(
                "alarm-simulated-" + suffix,
                level,
                device.id(),
                warning ? "设备参数波动" : "设备巡检提示",
                warning ? "模拟采集发现参数接近预警边界。" : "模拟采集完成一轮设备状态巡检。",
                timestamp,
                AlarmStatus.pending,
                null
        );
    }

    private TelemetryBounds boundsFor(DeviceStatus status) {
        return switch (status) {
            case running -> new TelemetryBounds(32, 54, 0.48, 0.68, 378, 394, 42, 82);
            case warning -> new TelemetryBounds(57, 68, 0.65, 0.82, 368, 388, 78, 94);
            case fault -> new TelemetryBounds(68, 82, 0.18, 0.42, 342, 370, 0, 12);
            case offline -> new TelemetryBounds(24, 29, 0, 0.04, 0, 3, 0, 0);
        };
    }

    private double fluctuate(double current, double minimum, double maximum, double step, int digits) {
        double next = current + ThreadLocalRandom.current().nextDouble(-step / 2, step / 2);
        double bounded = Math.min(maximum, Math.max(minimum, next));
        double factor = Math.pow(10, digits);
        return Math.round(bounded * factor) / factor;
    }

    private record TelemetryBounds(
            double minimumTemperature,
            double maximumTemperature,
            double minimumPressure,
            double maximumPressure,
            double minimumVoltage,
            double maximumVoltage,
            double minimumLoad,
            double maximumLoad
    ) {
    }
}
