# The signal rules

One tick is one second of signal time. The controller is three functions:

```rattle
pub fn start() -> u32
pub fn step(state: u32, input: u32) -> u32
pub fn lamps(state: u32) -> u32
```

`start` gives the first state. On each tick, `step` takes the state and that tick's input and gives the next state. `lamps` says which lights a state shows.

## Lights

Each arm (N, E, S, W) has a straight light, which also covers right turns, a left arrow, and a crosswalk. There is no right on red. That makes 12 lights, numbered like this:

| Arm | Straight | Left arrow | Crosswalk |
| --- | -------- | ---------- | --------- |
| N   | 0        | 1          | 2         |
| E   | 3        | 4          | 5         |
| S   | 6        | 7          | 8         |
| W   | 9        | 10         | 11        |

`lamps` gives two bits per light, with light 0 in the lowest two:

| Value | Car light | Crosswalk  |
| ----- | --------- | ---------- |
| 0     | Red       | Don't walk |
| 1     | Yellow    | Countdown  |
| 2     | Green     | WALK       |

## Conflicts

Two car lights may be on together only if they're on the same arm, or if they face each other and are both straight or both left. Every crosswalk conflicts with every car light. Crosswalks don't conflict with each other. That makes 52 conflicting pairs out of 66.

A light is on when it's green, WALK, yellow or counting down.

## Inputs

Nine bits per tick, lowest first. All other bits are ignored.

| Bit    | Meaning                           |
| ------ | --------------------------------- |
| 0      | A car is waiting for N/S left     |
| 1      | A car is waiting for N/S straight |
| 2      | A car is waiting for E/W left     |
| 3      | A car is waiting for E/W straight |
| 4      | The walk button is pressed        |
| 5 to 8 | A siren is on N, E, S, W          |

## Stages

- **Four car stages:** N/S left, N/S straight, E/W left, E/W straight.
- **Walk:** all four crosswalks, no cars.
- **One siren stage per arm:** that arm's straight and left.
- **Restart:** all red.

Only one stage runs at a time, and each goes through three intervals:

1. **Go.** Green or WALK.
   - A request is remembered until its stage gets Go. While a stage is in Go, its own request is ignored.
   - If any siren is on: hold if this stage gives an arm with a siren a straight green. Otherwise leave Go on this tick.
   - If no siren is on: Walk leaves after 5 ticks. A siren stage leaves after 4. A car stage leaves once it has had 4 ticks and something else is waiting, but only if its own sensor is empty or it has had 12 ticks.
2. **Clearing.** Yellow for exactly 3 ticks, or the walk countdown for exactly 8. Nothing shortens it.
3. **All red.** At least 2 ticks. Nothing shortens it. Then a siren goes first, in the order N, E, S, W. Otherwise the next waiting request goes, in the order N/S left, N/S straight, E/W left, E/W straight, Walk, continuing from the last of those five served. If nothing waits, stay all red.

**Restart** is all red for 10 ticks, long enough for someone already in a crosswalk to finish. `start` returns its first tick, with nothing waiting and Walk as the last stage served. Any state word that isn't valid shows all red, and `step` turns it into `start`.

## Where the rules leave room

- A request that arrives on a tick counts in that tick's decision.
- Sirens aren't remembered. Only the ones on right now count.
- A stage's request clears when its Go starts, which also makes it the last one served. Siren stages do neither.
- Restart's tenth tick decides like the end of All red. If nothing waits, it stays all red.
- A request registers at the end of the tick that it arrives on, so the 75 and 77 ticks in D start with the next one. A siren's 11 start with the tick that it comes on in.

## What must hold

- **A. No conflicts.** For any 32-bit state, `lamps` never has two conflicting lights on.
- **B. No shortcuts.** For any list of inputs, of any length, from `start`:
  - green always goes to yellow, and yellow lasts exactly 3 ticks before red;
  - WALK always goes to the countdown, and the countdown lasts exactly 8 ticks;
  - when a light turns green or WALK, every light that conflicts with it has been red for at least the 2 ticks before.
- **C. Any input, any memory.** `step` accepts any two 32-bit numbers, never panics, always finishes, and returns a valid state. An invalid state leads to 10 ticks of all red.
- **D. Nobody is forgotten.** From any state a run can reach: with no siren on, a car gets its green within 75 ticks of its request registering, and a walker gets WALK within 77. One siren held on, with no others, gets a straight green within 11.
