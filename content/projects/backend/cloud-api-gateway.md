---
title: "Cloud API Gateway"
date: 2026-12-10
featured: true
status: "Produksi"
tech: ["Python", "Redis", "Docker", "PostgreSQL"]
repo: "https://github.com/tomsdroid/cloud-api-gateway"
demo: "https://gateway-demo.tomsdroid.dev"
excerpt: "Gateway microservice berkecepatan tinggi dengan rate-limiting Redis, circuit breaker otomatis, dan dashboard telemetri real-time."
---

## Tantangan & Solusi Arsitektur

Sebelumnya, setiap layanan internal menangani autentikasi JWT dan pembatasan trafik secara terpisah, menyebabkan duplikasi logika serta lonjakan latensi saat jam sibuk.

Dengan memusatkan routing di gateway berbasis Go dan penyimpanan token sliding-window di Redis, beban service downstream berkurang signifikan dan tim dapat memantau metrik secara terpusat.

## Fitur Utama yang Dibangun

- Rate limiting adaptif per-klien menggunakan Redis Lua script tanpa race condition.
- Circuit breaker otomatis dengan fallback response ketika upstream mengalami timeout.
- Ekspor metrik Prometheus dan log terstruktur untuk audit keamanan API.
