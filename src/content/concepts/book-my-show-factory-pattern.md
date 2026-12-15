---
title: "Book My Show — Factory Design Pattern"
description: "Why a booking platform needs to create different show items without knowing their concrete classes, and how a factory keeps that decision in one place."
track: design-patterns
tags: ["Factory", "Java", "OOD", "Case Study"]
difficulty: Beginner
order: 1
---

## The problem

Think about a ticket platform like Book My Show. A user can book a **movie**, a **play**, or a
**live event**. To the customer these are all "things with a show time and a seat", but behind the
scenes each one has different fields, pricing rules, and availability logic.

If the checkout code creates them directly:

```java
ShowItem item;
if (type.equals("movie")) {
    item = new Movie(id);
} else if (type.equals("play")) {
    item = new Play(id);
} else if (type.equals("event")) {
    item = new Event(id);
}
```

every new category forces us to find and edit this block. Worse, the checkout code now knows about
`Movie`, `Play`, and `Event` — exactly the knowledge we wanted to keep out of it.

## The idea

A **factory** moves object creation into one dedicated place. The caller asks for a *kind* and gets
back something that satisfies a common interface. The caller never sees the concrete class.

```mermaid
classDiagram
  class ShowItem {
    <<interface>>
    +double basePrice()
    +String displayName()
  }
  class Movie
  class Play
  class Event
  class ShowItemFactory {
    +ShowItem create(String type, String id)
  }
  ShowItem <|.. Movie
  ShowItem <|.. Play
  ShowItem <|.. Event
  ShowItemFactory ..> ShowItem : creates
```

## The Java version

```java
public interface ShowItem {
    double basePrice();
    String displayName();
}

public final class Movie implements ShowItem {
    private final String id;
    public Movie(String id) { this.id = id; }
    public double basePrice() { return 350.0; }
    public String displayName() { return "Movie " + id; }
}

public final class Play implements ShowItem {
    private final String id;
    public Play(String id) { this.id = id; }
    public double basePrice() { return 750.0; }
    public String displayName() { return "Play " + id; }
}

public final class Event implements ShowItem {
    private final String id;
    public Event(String id) { this.id = id; }
    public double basePrice() { return 1200.0; }
    public String displayName() { return "Event " + id; }
}

public final class ShowItemFactory {
    private ShowItemFactory() {}

    public static ShowItem create(String type, String id) {
        return switch (type.toLowerCase()) {
            case "movie" -> new Movie(id);
            case "play"  -> new Play(id);
            case "event" -> new Event(id);
            default -> throw new IllegalArgumentException("Unknown show type: " + type);
        };
    }
}
```

Checkout now looks like this:

```java
ShowItem item = ShowItemFactory.create(request.type(), request.id());
double total = item.basePrice() * request.seats();
```

> **Terminology note:** what you see above is often called a *Simple Factory*. The formal
> **Factory Method** pattern pushes creation into a subclass or factory interface. Both solve the
> same problem at different scales — start simple, then promote to Factory Method when the family
> of objects grows.

## When to use it

- You have a family of related types behind one interface.
- The caller should not depend on concrete classes.
- Creation has a rule — type strings, config, tenant, environment — that you want in one place.

## When not to use it

If there is only one implementation, a factory is ceremony. Add one when the second type arrives.

## Key takeaways

- A factory centralises *which* object to create, not *how* to use it.
- It keeps conditional creation out of business logic.
- It makes adding a new show type a local change.
- Simple Factory is often enough; Factory Method is the scalable version.
