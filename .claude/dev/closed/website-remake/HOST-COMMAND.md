# host command - live stats off the Pi

Started 2026-07-31. Branch `feat/world-map` (the terminal work is already there).

The terminal's other weakness, after the mirror commands: nothing on the site proves
it runs on hardware Lars owns. `neofetch` hardcodes "raspberry pi, docker" as a
joke. This makes it true, and puts the C++ backend on show for the first time since
it is the only thing that can read the machine.

## Shape

`GET /api/host` returns:

```json
{
  "model": "Raspberry Pi 5 Model B Rev 1.0",
  "kernel": "6.6.31+rpt-rpi-v8",
  "uptimeSeconds": 1567890.12,
  "load": [0.14, 0.09, 0.08],
  "cpuCelsius": 47.2
}
```

`model` and `cpuCelsius` are null when the machine does not publish them, which is
the normal case on a dev laptop. Everything else always exists on Linux.

## Decisions

- **New file pair `src/host/host.hpp/cpp`, namespace `HOST`.** The database is not
  involved, so this does not belong in `queries.cpp`. Its own error enum,
  `HOST_ERRORS`, per the error rules.
- **No try/catch.** `ifstream` does not throw by default, so failures are read back
  off the stream state and turned into `std::unexpected`. The pqxx boundary stays
  the only place with a catch.
- **`to_response` gets a sibling.** The existing one is typed to `DB_ERRORS`. Both
  now share a `json_response(status, body)` helper instead of one growing a second
  error vocabulary.
- **Sources:** `/proc/uptime`, `/proc/loadavg`, `/sys/class/thermal/thermal_zone0/temp`
  (millidegrees, hence the divide), `/proc/device-tree/model` for the Pi's own name,
  and `uname()` for the kernel. All readable from inside the container, all report
  the host, not the container.
- **Disclosure:** this publishes a kernel version and a board model. That is
  fingerprinting material in a general sense, but the threat model is a static
  portfolio with no accounts, and the whole point of the command is that the numbers
  are real. Accepted deliberately, noted here so it is not a surprise later.
- **`neofetch` becomes live.** It keeps the logo and the stack lines and gains the
  real uptime, load and temperature, which is what makes the joke land. `host` is
  the plain listing for anyone who just wants the numbers.

## Done 2026-07-31

Built as planned. Two extras decided while building:

- **`help` stops hiding anything.** Lars asked why `ls` was not listed, then said to
  show them all. The `hidden` flag is gone from `Command` entirely and `ORDER` lists
  all fifteen: content commands first, then the unix forms and `neofetch`.
- **`neofetch` degrades instead of failing.** If `/api/host` is unreachable, for
  instance a frontend newer than the Pi's backend, it catches, rethrows aborts only,
  and prints the old hardcoded "raspberry pi, docker" line. `host` itself stays
  strict and lets the terminal print the failure.

Checked against the live container: kernel and load and CPU temperature all real,
`model` null on this x86 dev box as expected. The Pi is the machine that will fill
in the board name.

## Tasks

1. `backend/src/host/host.cpp` + `.hpp`, `HOST::stats()` returning
   `std::expected<nlohmann::json, HOST_ERRORS>`. Add the file to `CMakeLists.txt`.
2. Route `/api/host` in `main.cpp`, error mapped to a neutral 500 like the rest.
3. Frontend: `Host` type, `fetchHost` in the client, `fetchHost` on `CommandApi`.
4. `host` command in the registry, `neofetch` reads the same data.
5. Tests: search-style unit tests for the formatting helpers, registry tests through
   `runInput` with a stubbed `fetchHost`, including the failure path.
6. Verify with `docker compose build website-backend` and the frontend suite.
