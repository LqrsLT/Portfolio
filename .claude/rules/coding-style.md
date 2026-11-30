# Coding style — HARD RULES

These are non-negotiable. Violating them is grounds for a review rejection.
Backend rules are R-numbered, frontend rules live in `frontend.md` (F-numbered).

## Backend (C++, `backend/`)

### R1. Naming

- Classes: PascalCase
- Namespaces: UPPERCASE
- Error enums: UPPERCASE name (`DB_ERRORS`) + SCREAMING_SNAKE values (`NO_DATA`)
- Private members: `_snake_case`
- Methods & functions: `snake_case`
- Local variables: `snake_case`

### R2. File layout

- Headers in `.hpp`, implementations in `.cpp`. Never `#include` a `.cpp` file.
- `#pragma once` at top of every header — no include guards.
- One responsibility per file pair (`database.hpp/cpp`, not a grab-bag `utils.cpp`).

### R3. Brace style

Allman braces. Always. Even for one-line bodies — write the braces.

```cpp
// YES
if (x)
{
    do_it();
}

// NO
if (x) do_it();
if (x)
    do_it();
```

`.clang-format` enforces this — the post-edit hook runs it automatically.

### R4. Headers

- Public headers expose ONLY what callers need. No private structs leaking out.
- No transitive includes from public headers — include what you use directly.
- Don't `using namespace` in a header. Ever.

### R5. No raw `new` / `delete`

- Use stack allocation, `std::unique_ptr`, or static lifetime.
- C handles from libraries get RAII-wrapped in a class destructor if stored as a member.

### R6. No magic numbers

- Ports, timeouts, buffer sizes, pool sizes → `constexpr` or environment variable.
- Status code literals (200, 404) get named constants when checked in more than one place.

### R7. `auto` policy

- Use `auto` for iterator types, `std::expected` results, lambda return types.
- Avoid `auto` for primitive return values where the type is non-obvious to a reader.

### R8. Const-correctness

- Methods that don't mutate → `const`.
- Pass-by-`const &` for non-trivial types unless you need a copy.

### R9. No commented-out code

If it's not running, delete it. Git has the history.

### R10. No CI-only formatting commits

The post-edit hook runs `clang-format` (backend) and `prettier` (frontend)
automatically — don't fight it, and don't ship separate "format" commits for code
you just wrote.

### R11. Comment style

- Keep comments short. One line where you can.
- Plain English. Say what the code does, not how clever it is.
- No em dashes in comments. Use a comma, a period, or a new line.
- No rule or milestone codes in comments. Never write `R5`, `S5`, `F3` or `rule 3`.
  Say the reason in plain English. The rules live in `.claude/rules/`, not in the code.
- Skip the comment if the code already says it. Comment the why, not the what.
- Write like a person, not a generated summary.

```cpp
// YES
// retry once, the pool drops idle connections
auto conn = get_connection();

// NO
// This function attempts to get a connection from the pool — note that the pool
// can drop idle connections, so we retry to be safe.
auto conn = get_connection();
```

## Frontend

See `frontend.md` for the F-rules (components, Tailwind, accessibility). R9, R10 and
R11 apply to frontend code too.
