---
title: "Enterprise Fleet Management Backend"
description: "Java/MongoDB backend for Safetrax and Safebus: routing, billing, rosters, and real-time GPS events for 10,000+ users."
year: "2023"
category: "Production"
tech:
  - "Java"
  - "MongoDB"
  - "REST APIs"
  - "Google Maps"
  - "Linux"
tags:
  - "Backend"
  - "Real-time"
  - "System Design"
highlights:
  - "Codec 8 binary protocol decoding for GPS and SOS event streams."
  - "Automated packet pipeline: 30% higher throughput, no manual processing."
  - "Live route visualisation and production log/performance handling."
order: 7
featured: false
---

## Context

At MTAP Technologies I worked on the backend behind Safetrax and Safebus, an enterprise fleet
platform used by more than 10,000 people.

## What I owned

Routing logic, a billing engine, roster creation, and the real-time GPS pipeline. The GPS devices
spoke a binary protocol (Codec 8); decoding it reliably was the difference between a map that
lagged and one that was useful.

## What it taught me

Production systems are mostly about the unglamorous parts: logs, deployments, throughput, and what
happens when a stream never stops.
