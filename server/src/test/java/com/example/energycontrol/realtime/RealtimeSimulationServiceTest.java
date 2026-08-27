package com.example.energycontrol.realtime;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class RealtimeSimulationServiceTest {

    @Test
    void rejectsNonPositiveRealtimeConfiguration() {
        assertThatThrownBy(() -> new RealtimeSimulationService(
                null,
                null,
                null,
                0,
                12
        ))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("app.realtime.alarm-every-ticks must be at least 1");

        assertThatThrownBy(() -> new RealtimeSimulationService(
                null,
                null,
                null,
                25,
                0
        ))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("app.realtime.max-alarms must be at least 1");
    }
}
