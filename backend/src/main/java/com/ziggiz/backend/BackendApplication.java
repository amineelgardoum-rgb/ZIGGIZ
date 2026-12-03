package com.ziggiz.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.resilience.annotation.EnableResilientMethods;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@EnableResilientMethods
public class BackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(BackendApplication.class, args);
	}

}
