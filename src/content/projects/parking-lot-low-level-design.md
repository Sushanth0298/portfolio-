---
title: "Parking Lot System — Low-Level Design"
description: "A multi-floor parking garage in Java: vehicle types, ticketing, compatible spots, and hourly fee calculation."
year: "2026"
category: "Capstone"
tech:
  - "Java"
  - "LLD"
tags:
  - "Low Level Design"
  - "Java"
  - "OOP"
highlights:
  - "Motorcycles, cars, and large vehicles with different spot compatibility and rates."
  - "Ticket issued at entry; fee rounded up to the next hour at exit."
  - "Entry rejected when no compatible spot is free."
order: 3
featured: true
---

## The problem

Design a multi-floor parking system. A motorcycle, a car, and a large vehicle should not compete
for the same spot. Entry should fail cleanly when nothing fits. The exit fee depends on vehicle type
and elapsed time, rounded up to the next hour.

## Design decisions

The capstone forces students to make choices that a CRUD app never asks of them:

- What is a `Spot`, and what does it mean for a vehicle to be *compatible* with it?
- Where does the ticketing policy live — in the vehicle, the floor, or a separate service?
- How do we keep the fee calculation testable while the parking logic changes?

```mermaid
classDiagram
  class ParkingLot {
    +List~Floor~ floors
    +Ticket entry(Vehicle v)
    +double exit(Ticket t)
  }
  class Floor {
    +List~Spot~ spots
    +Spot findCompatible(Vehicle v)
  }
  class Spot {
    +VehicleType type
    +boolean occupied
  }
  class Ticket {
    +String id
    +Instant enteredAt
    +Vehicle vehicle
  }
  ParkingLot "1" o-- "many" Floor
  Floor "1" o-- "many" Spot
  ParkingLot ..> Ticket : issues
```

## Teaching note

This project is deliberately small in scope and large in decisions. It gives students a concrete
way to talk about abstraction, composition, and the open/closed principle without hand-waving.
