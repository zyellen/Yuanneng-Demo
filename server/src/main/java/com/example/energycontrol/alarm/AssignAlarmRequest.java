package com.example.energycontrol.alarm;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record AssignAlarmRequest(
        @NotNull(message = "assignee 不能为空")
        @Pattern(regexp = "张工|李工", message = "assignee 只能是张工或李工")
        String assignee
) {
}
