---
title: "How Computers Connect — Understanding Networks"
description: "A first-principles tour of layers, latency, addressing, and routing — the ideas behind every request that leaves your machine."
track: system-design
tags: ["Networks", "OSI", "TCP/IP", "Latency", "System Design"]
difficulty: Beginner
order: 2
---

## The problem

When an API call hangs, it is tempting to blame the code. But the request has crossed operating
system buffers, network interfaces, switches, routers, and possibly another continent. Without a
mental model of that journey, debugging is guesswork.

## Layers: the first useful abstraction

The OSI model splits the problem so each layer solves one thing:

| Layer | Question it answers | Things you meet |
| --- | --- | --- |
| Application | What is the app saying? | HTTP, DNS, SMTP |
| Transport | End-to-end or best effort? | TCP, UDP |
| Network | Where does the packet go? | IPv4, IPv6, ICMP |
| Data link | How do neighbours talk? | Ethernet, Wi-Fi, MAC |
| Physical | How do bits travel? | Cables, radio, fibre |

The **end-to-end principle** is the idea that intelligence mostly lives at the edges, while the
network core stays simple and forwards packets.

```mermaid
flowchart LR
  A[Your app] --> B[TCP socket]
  B --> C[IP packet]
  C --> D[Ethernet frame]
  D --> E[(Network)]
  E --> D2[Frame] --> C2[Packet] --> B2[TCP] --> S[Server app]
```

## Performance: bandwidth is not speed

Two numbers matter more than "internet speed":

- **Bandwidth** — how much data the path can carry per second.
- **Latency** — how long one bit takes to arrive.

Their product, the **bandwidth-delay product**, tells you how much data can be "in flight" before
the sender must wait. This is why a high-bandwidth but high-latency link can still feel slow, and
why protocols like TCP congestion control exist.

## A concrete case: chat service between three cities

Suppose a chat service runs across Mumbai, Pune, and Chennai. You can model the network as a graph:
cities are nodes, links carry latency. **BFS** answers "fewest hops". **Dijkstra's algorithm**
answers "lowest total latency". A UPI-like payment service cares about the second one; a broadcast
notification might care about the first.

```mermaid
graph LR
  M[Mumbai] -->|12 ms| P[Pune]
  M -->|45 ms| C[Chennai]
  P -->|20 ms| C
  C -->|S1| Service[(Primary)]
  P -->|S2| Service
```

## What happens after the packet arrives

A request to a modern site usually passes through DNS resolution, a CDN edge, a load balancer, and
private servers behind NAT before it reaches application code. Each hop adds latency and each hop is
a place where something can fail — which is why tools such as `ping`, `traceroute`, `dig`, `curl`,
and Wireshark are part of a backend engineer's toolkit.

## Key takeaways

- Layers are a thinking tool: name the layer before you debug it.
- Bandwidth and latency are different; the bandwidth-delay product connects them.
- Graph algorithms turn "which path?" into a solvable question.
- Most production incidents are network decisions you have not made explicit yet.
