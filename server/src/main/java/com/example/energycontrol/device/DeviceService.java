package com.example.energycontrol.device;

import com.example.energycontrol.common.ResourceNotFoundException;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class DeviceService {

    private final DeviceRepository deviceRepository;

    public DeviceService(DeviceRepository deviceRepository) {
        this.deviceRepository = deviceRepository;
    }

    public List<Device> findAll() {
        return deviceRepository.findAll();
    }

    public Device findById(String id) {
        return deviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("设备不存在: " + id));
    }

    public List<Telemetry> findTelemetry(String id, int limit) {
        findById(id);
        return deviceRepository.findTelemetry(id, limit);
    }
}
