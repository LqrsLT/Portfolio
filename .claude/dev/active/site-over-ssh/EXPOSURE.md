# How the ssh service gets a public address — undecided

**Status: open. Nothing here is built or bought. The service runs and is finished
locally; this is the one question between it and the public.**

Lars, 2026-08-02: "we will later decide how to do this".

## The ask

`ssh larstokkie.com` with nothing installed on the visitor's side. That exact string
is the demo, and it is the thing the current setup cannot do.

## What the Pi actually runs, checked 2026-08-02

Read off `kut-pi` over Tailscale, not assumed.

| | |
|---|---|
| host | `kut-pi`, aarch64, LAN `<lan-ip>` on wlan0, router `<router-lan-ip>` |
| public path | Cloudflare Tunnel, `cloudflare/cloudflared:latest`, `tunnel run` with a token |
| compose | `~/Projects/Docker/docker-compose.yml`, includes `./website/`, shared `tunnel_net` |
| published ports | **none** for the website. The containers are internal only |
| admin access | Tailscale, `<tailscale-ip>`. The Pi's own sshd listens on `0.0.0.0:22` |
| public IP | `<public-ip>`, routable, not CGNAT |
| `larstokkie.com` | live, Cloudflare-proxied A records, serving the pre-remake site |
| `larstokkie.nl` | NXDOMAIN, does not exist |

The Pi's compose is hardened well past the repo's dev one: `no-new-privileges`,
`read_only` on the backend, tmpfs for scratch, a `db_net` only the backend can reach,
and the database password from the environment. Whatever ships has to match that.

## Why the current setup cannot serve ssh

Three independent walls. Any one of them alone is fatal.

**The name does not point at the house.** `larstokkie.com` resolves to
`172.67.193.111` and `104.21.82.20`, both inside `172.64.0.0 - 172.71.255.255`,
CLOUDFLARENET. Verified by RDAP. The Pi's address appears nowhere in the answer.

**Cloudflare's edge does not listen on 22.** Measured, not assumed: port 443 accepts,
22 and 2222 do not answer.

**SSH cannot be routed by name on a shared IP, ever.** This is the real one. HTTPS
works on a shared address because the client announces the hostname twice, in the TLS
SNI and the `Host:` header. The SSH protocol carries no hostname at all: the client
opens TCP, both sides trade version banners, and the server never learns which name
was typed. On an anycast address shared by millions of sites there is no way to tell
which customer a connection meant. That is why Cloudflare Spectrum, their raw TCP
product, needs a dedicated IP per customer and puts ssh behind an enterprise contract.
No setting fixes this.

**And there is no door anyway.** `cloudflared` dials outward and holds the connection
open. The router forwards nothing inbound. Nothing on the network is listening for an
arriving ssh connection.

## The constraint that shapes every option

A tunnel hostname **must** stay proxied, because it resolves to a `cfargotunnel.com`
target that only means anything inside Cloudflare's network. Grey-cloud the root and
the website stops resolving.

So `larstokkie.com` can serve the tunnel or it can serve ssh. Not both.

## The three options

### 1. Subdomain plus a port forward. Free.

```
DNS     ssh.larstokkie.com  A  <public-ip>   (grey cloud, DNS-only)
router  WAN tcp/22  ->  <lan-ip>:2222
```

The subdomain is not the trick, grey-clouding is. A subdomain is simply a record that
can be set to DNS-only without touching the root the website needs.

Forwarding external 22 to internal 2222 keeps it clear of the Pi's own sshd, which
stays on 22 for Tailscale and the LAN.

- keeps the tunnel and the website's hidden origin
- costs nothing
- **publishes the home IP** on that one name
- needs DDNS if the ISP rotates the address
- **unverified: does the ISP allow inbound 22?** This could not be tested from here,
  because this machine shares the Pi's public IP and hairpin NAT makes the result
  meaningless. One check from a phone hotspot settles it
- the invitation is not the bare domain

### 2. A VPS as the front door. About 4 to 5 EUR a month.

The root record moves to a rented public IP. The VPS runs the ssh service and reverse
proxies web traffic back to the Pi over Tailscale.

- **the only option that gets the literal `ssh larstokkie.com`** while the website
  keeps a hidden origin
- no router configuration, no DDNS, no dependence on the ISP
- costs money and adds a second machine to keep patched

### 3. Drop the tunnel. Free, and the biggest give-up.

Grey-cloud the root, forward 22, 80 and 443 from the router.

- gets the exact command for nothing
- gives up the tunnel, its DDoS shield and the hidden origin
- needs DDNS, and TLS certificates now terminate on the Pi

## Recommendation

Option 1 if the bare domain is negotiable, option 2 if it is not. Option 3 trades away
more than the command is worth.

## What has to be answered before any of them

1. Does the bare domain matter, or is `term.larstokkie.com` good enough? This is the
   whole decision.
2. Is inbound 22 open on the ISP? Untested. Needed for options 1 and 3.
3. Is the home IP static? Decides whether DDNS is required.
4. What is the tunnel actually buying? If it is convenience rather than a hidden
   origin, option 3 gets much cheaper.
5. `larstokkie.nl` does not exist. The pitch line in `PLAN.md` should say `.com`,
   unless the `.nl` is owned and simply unpointed.

## Not blocking

The service itself is done and containerised. It runs locally on 2222 today. Only
step 6 of `PLAN.md`, publishing the invitation, waits on this.

Worth noting: `larstokkie.com` currently serves the **pre-remake** site, last modified
2026-02-18. The release in `active/release/` has not deployed. Whatever is decided
here lands next to a site that does not match it yet.
