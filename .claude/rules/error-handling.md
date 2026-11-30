# Error handling — HARD RULES

## Backend (C++)

### E1. `std::expected` everywhere

Every fallible function returns `std::expected<T, E>`.

- `T` is the success type. Use `void` if there is no value.
- `E` is the component's error enum or error struct.

```cpp
std::expected<std::string, DB_ERRORS> fetch_about();
std::expected<void, DB_ERRORS> insert_project(const Project& p);
```

### E2. Error type shape

- **Simple:** `enum class XXX_ERRORS { ... }` with SCREAMING_SNAKE values.
- **Rich context needed:** a small struct with an enum `Type` plus a context string
  and a `to_string()`.

The error enum lives inside the class or namespace it belongs to — no global error
enums.

### E3. Propagation

```cpp
auto rows = query_projects();
if (!rows)
{
    return std::unexpected(rows.error());
}
```

Or with C++23 monadic ops:
```cpp
return query_projects()
    .and_then([](auto rows) { return to_json(rows); });
```

### E4. Exceptions stop at the library boundary

libpqxx throws. That is the one place `try`/`catch` is allowed: wrap the pqxx call,
convert to `std::expected` immediately, and nothing above the database layer sees an
exception.

```cpp
try
{
    pqxx::work tx{conn};
    auto result = tx.exec_params("SELECT ...", id);
    tx.commit();
    return to_projects(result);
}
catch (const pqxx::sql_error& e)
{
    return std::unexpected(DB_ERRORS::QUERY_FAILED);
}
```

### E5. Forbidden patterns

- `optional<vector<T>>` — vector already conveys emptiness. Pick one signal.
- Returning `{}` or an empty string to mean "error" — use `std::unexpected`.
- Returning bool + out-param — use `expected<T, E>`.
- `try`/`catch` anywhere except the pqxx boundary (E4).
- Swallowing errors silently — at minimum log them. Preferably propagate.

### E6. Route handlers are the wall

Errors stop propagating in the Crow route handler: map the error to an HTTP status
(`404`, `500`, ...) with a neutral body. Never leak internals (SQL text, exception
messages, file paths) into a response. Log the detail server-side, return the status.

## Frontend (JS/React)

### E7. Every fetch handles failure

No bare `fetch(...).then(setState)`. Check `response.ok`, catch network errors, and
give the UI an explicit error state (message or fallback), not a silent empty page.

### E8. No empty catch

`catch {}` and `catch (e) {}` are forbidden. Handle it, surface it, or don't catch it.

### E9. Async effects don't leak

Async work inside `useEffect` handles unmount (abort or a cancelled flag) so a slow
response can't set state on a dead component.
