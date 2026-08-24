package com.example.energycontrol.realtime;

import com.example.energycontrol.alarm.Alarm;
import com.example.energycontrol.device.Telemetry;
import java.io.IOException;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Service
public class SseEventService {

    private static final long SSE_TIMEOUT_MILLIS = 30 * 60 * 1000L;

    private final CopyOnWriteArrayList<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MILLIS);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> removeAndComplete(emitter));
        emitter.onError(error -> emitters.remove(emitter));
        try {
            emitter.send(SseEmitter.event().name("connected").data(new ConnectionEvent("connected")));
        } catch (IOException | IllegalStateException exception) {
            removeAndComplete(emitter);
        }
        return emitter;
    }

    public void publishTelemetry(Telemetry telemetry) {
        publish("telemetry", telemetry);
    }

    public void publishAlarm(Alarm alarm) {
        publish("alarm", alarm);
    }

    private <T> void publish(String eventName, T payload) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(payload));
            } catch (IOException | IllegalStateException exception) {
                removeAndComplete(emitter);
            }
        }
    }

    private void removeAndComplete(SseEmitter emitter) {
        emitters.remove(emitter);
        try {
            emitter.complete();
        } catch (IllegalStateException ignored) {
            // Completion races with disconnect callbacks; removal is already complete.
        }
    }

    private record ConnectionEvent(String status) {
    }
}
