package com.ziggiz.backend.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

@Controller
public class HomeController {
    @GetMapping({"/reservation", "/signin", "/admin"})
    public String page() {
        return "forward:/index.html";
    }

    @GetMapping("/api/health")
    @ResponseBody
    public String health() {
        return "ok";
    }
}
