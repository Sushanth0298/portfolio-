---
title: "Advanced Computer Networks — B.Tech Sem VI"
description: "A theory + lab course that takes students from the OSI model to routing, subnetting, DNS, CDNs, and system design case studies."
year: "2026"
category: "Course & Lab"
tech:
  - "Java"
  - "Python"
  - "Socket programming"
  - "Wireshark"
  - "GNS3 / Packet Tracer"
tags:
  - "Computer Networks"
  - "System Design"
  - "TCP/IP"
  - "Routing"
highlights:
  - "45 contact hours across five units, with 8 hands-on lab experiments."
  - "Case studies include a Mumbai–Pune–Chennai latency budget and a payment service with two-ISP failover."
  - "Capstone: trace a request through DNS, CDN, load balancer, NAT, and HTTPS."
order: 1
featured: true
---

## Why this course exists

Networking is usually taught as a list of layers and acronyms. This course starts from a question
students already feel: **why did that request take so long, and where did it go?**

Every unit pairs a networking idea with a system design decision, so the abstraction has somewhere
to land.

## The five units

| Unit | Focus | Weightage |
| --- | --- | --- |
| 1 | Network fundamentals, OSI layers, performance, graph algorithms | 20% |
| 2 | Socket programming, TCP vs UDP, HTTP/1.1 → HTTP/3 | 20% |
| 3 | IPv4, subnetting, VLSM, CIDR, IPv6 | 15% |
| 4 | Forwarding, distance-vector, link-state, BGP | 25% |
| 5 | NAT, DHCP, DNS, load balancing, CDNs, troubleshooting | 20% |

## Case studies students work through

### A latency budget for a chat or UPI-like service

Given paths across Mumbai, Pune, and Chennai, students estimate latency using bandwidth and the
bandwidth-delay product, then model the network as a graph. **BFS** finds the fewest hops;
**Dijkstra's algorithm** finds the lowest-latency path. The point is to see that "shortest" depends
on what you are optimising for.

```mermaid
graph LR
  M[Mumbai] -->|12 ms| P[Pune]
  M -->|40 ms| C[Chennai]
  P -->|18 ms| C
  C -->|9 ms| S[(Service)]
  P -->|15 ms| S
```

### A highly available payment service

Two data centres, redundant links, and multi-homing to two ISPs. Students compare distance-vector
and link-state behaviour, then justify route failover choices using OSPF and BGP concepts.

### The journey of a request

A streaming or e-commerce request is traced end to end: DNS resolution and caching, CDN edge,
load balancer, private servers behind NAT, and HTTPS. The unit closes with a "site not loading"
drill using `ping`, `traceroute`, `dig`, `curl`, `netstat`, and Wireshark.

## Lab experiments

Students pick any five from a list that includes a TCP echo client/server, a multi-client chat
server with threads, BFS and Dijkstra on a network graph, a subnetting/VLSM plan, routing
simulation in GNS3 or Packet Tracer, NAT and DHCP configuration, DNS/HTTP analysis with `dig` and
`curl`, and packet capture with Wireshark.

## What students should be able to do

- Explain layering, performance metrics, and the end-to-end principle.
- Build a client-server application with sockets and choose TCP or UDP deliberately.
- Design an IPv4/IPv6 addressing plan using subnetting, VLSM, and CIDR.
- Analyse RIP, OSPF, and BGP, and design resilient paths.
- Troubleshoot a real connectivity problem with the right tool.
