package com.example.energycontrol.alarm;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/alarms")
public class AlarmController {

    private final AlarmService alarmService;

    public AlarmController(AlarmService alarmService) {
        this.alarmService = alarmService;
    }

    @GetMapping
    public List<Alarm> findAll(@RequestParam(required = false) AlarmStatus status) {
        return alarmService.findAll(status);
    }

    @PostMapping("/{id}/acknowledge")
    public Alarm acknowledge(@PathVariable String id) {
        return alarmService.acknowledge(id);
    }

    @PostMapping("/{id}/close")
    public Alarm close(@PathVariable String id) {
        return alarmService.close(id);
    }

    @PostMapping("/{id}/assign")
    public Alarm assign(@PathVariable String id, @Valid @RequestBody AssignAlarmRequest request) {
        return alarmService.assign(id, request.assignee());
    }
}
