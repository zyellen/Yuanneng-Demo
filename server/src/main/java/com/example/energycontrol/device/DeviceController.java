package com.example.energycontrol.device;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/devices")
public class DeviceController {

    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping
    public List<Device> findAll() {
        return deviceService.findAll();
    }

    @GetMapping("/{id}")
    public Device findById(@PathVariable String id) {
        return deviceService.findById(id);
    }

    @GetMapping("/{id}/telemetry")
    public List<Telemetry> findTelemetry(
            @PathVariable String id,
            @RequestParam(defaultValue = "30")
            @Min(value = 1, message = "limit 必须大于等于 1")
            @Max(value = 120, message = "limit 必须小于等于 120") int limit
    ) {
        return deviceService.findTelemetry(id, limit);
    }
}
