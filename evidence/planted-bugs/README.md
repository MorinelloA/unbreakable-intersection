# The planted bugs

What Rattle said about each of 12 bugs, planted one at a time in a copy of the project. `npm run prove:bugs` does all of it again, and fails if a bug gets through.

[untouched/untouched.txt](untouched/untouched.txt) is the same build with no bug, from the same run. It passes.

## In the controller

Each bug was built three ways:

- **`code.txt`:** the bug is in the code alone. Rattle refuses it, because the code no longer does what its contract says.
- **`both.txt`:** the function in `specs/Signal.antt` has the bug too, so the code matches it again. Now the proof of a rule breaks.
- **`refuted.txt`:** a proof that the rule is false of the bugged controller, for the inputs below. This build has to pass. It means that no proof of the rule can exist, however clever.

| Bug | Rule | Refused in the code at | What goes wrong |
| --- | --- | --- | --- |
| [A siren shortens the yellow](siren-shortens-yellow/) | B | `is_over` | A car on N/S left gets its green, and then a siren comes. N's left arrow is yellow for one tick |
| [A siren shortens the countdown](siren-shortens-countdown/) | B | `is_over` | A siren comes during WALK, stops, and comes again. N's crosswalk counts down for four ticks |
| [A siren ends WALK with no countdown](siren-skips-countdown/) | B | `step` | A siren comes during WALK. N's crosswalk goes from WALK to red |
| [All red lasts 1 tick](all-red-lasts-1/) | B | `all_red_ticks` | N's straight light turns green when S's left arrow has been red for only one tick |
| [Restart lasts 9](restart-lasts-9/) | C | `all_red_ticks` | A car that comes on the ninth tick gets its green on the tenth |
| [E/W straight also lights during N/S straight](cross-traffic/) | A | `lights` | N and E have a straight green at once |
| [The twin's bug](twin/) | B | `step` | A siren on N stops, and three ticks later one comes on E. N's straight light goes from green to red |
| [A green has no limit while cars keep coming](green-has-no-limit/) | D | `is_go_over` | Someone presses the walk button as a car comes on N/S left. Cars keep coming there, and WALK never does |

For the first seven, the inputs are the shortest that break the rule. They are in `bugs/NAME/Refuted.antt`, the latest first.

## In `signal`

- **`code.txt`:** the bug is in the code alone, and Rattle refuses it.
- **`refuted.txt`:** a proof that a program breaks `signal`'s contract if it does what this one does. This build has to pass.
- **`run.txt`:** what the program with the bug does with that input. It's just that.

| Bug | Input | What it does | What it should do |
| --- | --- | --- | --- |
| [It prints the lights from before the tick](signal-prints-stale-lights/) | Nine lines with no request, then one with a car on N/S left | Prints twelve R's, 11 times | Show a green left arrow on N and S in the last line |
| [It skips a malformed line](signal-skips-malformed-lines/) | A line with just a `2` | Exits with 0 | Exit with 2 |
| [It exits with 0 after half a line](signal-hides-a-cut-off-line/) | A `1` and nothing else | Exits with 0 | Exit with 2 |
| [It prints nothing until something comes in](signal-starts-late/) | Nothing for 2 seconds | Prints nothing | Print the lights at the start |

The last one is like the twin: tests that compare whole files would pass it, since what it prints is right, only late.
