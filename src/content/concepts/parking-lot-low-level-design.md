---
title: "Parking Lot LLD — Choosing the Right Abstractions"
description: "How a small parking system teaches composition, compatibility rules, and strategy-based pricing."
track: design-patterns
tags: ["Low Level Design", "Java", "OOP", "SOLID"]
difficulty: Intermediate
order: 3
---

## The problem

A multi-floor parking lot accepts motorcycles, cars, and large vehicles. Each vehicle can only use
compatible spots, rates differ by type, and the fee is rounded up to the next hour. On the surface
this is a simple CRUD problem. Underneath, it is a design exercise.

## Three decisions that matter

### 1. Spot compatibility belongs with the spot, not the entry logic

```java
public enum VehicleType { MOTORCYCLE, CAR, LARGE }

public final class Spot {
    private final VehicleType type;
    private Vehicle occupiedBy;

    public boolean canFit(Vehicle vehicle) {
        return occupiedBy == null && type == vehicle.type();
    }
}
```

Now finding a spot is a question you ask the floor, not a chain of `if` statements in the entry
service.

### 2. Pricing is a strategy

```java
public interface FeePolicy {
    double calculate(Instant enteredAt, Instant exitedAt);
}

public final class HourlyFee implements FeePolicy {
    private final double ratePerHour;

    public HourlyFee(double ratePerHour) {
        this.ratePerHour = ratePerHour;
    }

    public double calculate(Instant enteredAt, Instant exitedAt) {
        long minutes = Duration.between(enteredAt, exitedAt).toMinutes();
        long hours = Math.max(1, (minutes + 59) / 60);
        return hours * ratePerHour;
    }
}
```

A new pricing rule is a new class. The parking lot does not change.

### 3. A ticket is a record of a decision

```java
public record Ticket(String id, Vehicle vehicle, Instant enteredAt) {}
```

The ticket carries what was decided at entry. Exit is then a calculation, not a re-derivation.

## Where patterns show up

- **Strategy:** fee policies are interchangeable.
- **Factory:** vehicle or spot creation can be centralised once types grow.
- **Composition:** floors contain spots; the lot contains floors. No inheritance tree required.

```mermaid
flowchart TD
  A[Vehicle arrives] --> B{Floor has compatible spot?}
  B -->|Yes| C[Occupy spot + issue ticket]
  B -->|No| D[Reject entry]
  C --> E[Vehicle leaves]
  E --> F[FeePolicy rounds up hours]
```

## Key takeaways

- Put a rule next to the object that owns the information.
- Prefer a strategy over a conditional that will grow.
- Model the decision (the ticket), not just the current state.
- Good LLD makes the next change boring.
