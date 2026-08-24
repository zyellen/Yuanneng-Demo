package com.example.energycontrol;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Path;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ApiIntegrationTest {

    private static final Path TEST_DATABASE = Path.of(
            System.getProperty("java.io.tmpdir"),
            "energy-control-test-" + System.nanoTime() + ".db"
    );

    @Autowired
    private MockMvc mockMvc;

    @DynamicPropertySource
    static void configureTestDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:sqlite:" + TEST_DATABASE);
        registry.add("app.realtime.enabled", () -> "false");
    }

    @Test
    @Order(1)
    void healthReturnsUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")));
    }

    @Test
    @Order(2)
    void deviceQueriesReturnDataAndNotFound() throws Exception {
        mockMvc.perform(get("/api/devices"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(6))))
                .andExpect(jsonPath("$[0].position.x").exists())
                .andExpect(jsonPath("$[0].pressure").isNumber())
                .andExpect(jsonPath("$[0].online").isBoolean());

        mockMvc.perform(get("/api/devices/cnc-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is("cnc-01")))
                .andExpect(jsonPath("$.code", is("CNC-B07")));

        mockMvc.perform(get("/api/devices/unknown-device"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)))
                .andExpect(jsonPath("$.path", is("/api/devices/unknown-device")));
    }

    @Test
    @Order(3)
    void telemetryValidatesLimitAndReturnsAscendingHistory() throws Exception {
        mockMvc.perform(get("/api/devices/cnc-01/telemetry").param("limit", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].deviceId", is("cnc-01")));

        mockMvc.perform(get("/api/devices/cnc-01/telemetry").param("limit", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/devices/cnc-01/telemetry").param("limit", "121"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/devices/unknown-device/telemetry"))
                .andExpect(status().isNotFound());
    }

    @Test
    @Order(4)
    void alarmAcknowledgeThenCloseFollowsStateMachine() throws Exception {
        mockMvc.perform(post("/api/alarms/alarm-assembly-fault/acknowledge"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("acknowledged")));

        mockMvc.perform(post("/api/alarms/alarm-assembly-fault/close"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("closed")));

        mockMvc.perform(post("/api/alarms/alarm-assembly-fault/close"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("只有已确认报警可以关闭")));
    }

    @Test
    @Order(5)
    void invalidAssigneeReturnsBadRequest() throws Exception {
        mockMvc.perform(post("/api/alarms/alarm-cnc-temperature/assign")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assignee\":\"王工\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.message", is("assignee 只能是张工或李工")));
    }

    @Test
    @Order(6)
    void alarmsCanBeFilteredByStatus() throws Exception {
        mockMvc.perform(get("/api/alarms").param("status", "closed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(2))))
                .andExpect(jsonPath("$[*].status", everyItem(is("closed"))));

        mockMvc.perform(get("/api/alarms").param("status", "invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
    }
}
