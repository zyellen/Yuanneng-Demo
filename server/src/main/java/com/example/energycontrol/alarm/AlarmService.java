package com.example.energycontrol.alarm;

import com.example.energycontrol.common.BadRequestException;
import com.example.energycontrol.common.ResourceNotFoundException;
import com.example.energycontrol.realtime.SseEventService;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AlarmService {

    private final AlarmRepository alarmRepository;
    private final SseEventService sseEventService;

    public AlarmService(AlarmRepository alarmRepository, SseEventService sseEventService) {
        this.alarmRepository = alarmRepository;
        this.sseEventService = sseEventService;
    }

    public List<Alarm> findAll(AlarmStatus status) {
        return alarmRepository.findAll(status);
    }

    @Transactional
    public Alarm acknowledge(String id) {
        Alarm alarm = requireAlarm(id);
        if (alarm.status() != AlarmStatus.pending) {
            throw new BadRequestException("只有待处理报警可以确认");
        }
        return publish(alarmRepository.updateStatus(id, AlarmStatus.acknowledged));
    }

    @Transactional
    public Alarm close(String id) {
        Alarm alarm = requireAlarm(id);
        if (alarm.status() != AlarmStatus.acknowledged) {
            throw new BadRequestException("只有已确认报警可以关闭");
        }
        return publish(alarmRepository.updateStatus(id, AlarmStatus.closed));
    }

    @Transactional
    public Alarm assign(String id, String assignee) {
        Alarm alarm = requireAlarm(id);
        if (alarm.status() == AlarmStatus.closed) {
            throw new BadRequestException("已关闭报警不能指派");
        }
        return publish(alarmRepository.assign(id, assignee));
    }

    private Alarm requireAlarm(String id) {
        return alarmRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("报警不存在: " + id));
    }

    private Alarm publish(Alarm alarm) {
        sseEventService.publishAlarm(alarm);
        return alarm;
    }
}
