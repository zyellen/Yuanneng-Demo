package com.example.energycontrol;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class EnergyControlApplication {

    public static void main(String[] args) {
        SpringApplication.run(EnergyControlApplication.class, args);
    }
}
