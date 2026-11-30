# How the ssh service gets a public address — undecided

**Status: open. Nothing here is built or bought. The service is finished and runs
locally; this is the one question between it and the public.**

Lars, 2026-08-02: "we will later decide how to do this".

## The ask

`ssh larstokkie.com` with nothing installed on the visitor's side. That exact string
is the demo, and it is the thing the current setup cannot do.

## The hard constraint, from Lars

> i am not a fan of having my ip public on my website, thats why i use tunnels

This is a requirement, not a preference, and it removes a whole family of answers.
Anything that points a public DNS record at `<public-ip>` is out, however cheap or
convenient. Everything below respects it.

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
CLOUDFLARENET. Verified by RDAP.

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
open. The router forwards nothing inbound.

## The constraint that shapes every option

A tunnel hostname **must** stay proxied, because it resolves to a `cfargotunnel.com`
target that only means anything inside Cloudflare's network. Grey-cloud the root and
the website stops resolving.

So `larstokkie.com` can serve the tunnel or it can serve ssh. Not both. Every option
below is a different way of living with that.

## What ssh needs, stated plainly

A **stable public IPv4 that is not the house**, with **port 22 open**, running a
process that can reach the site's API.

Free tiers hand out free *compute* readily. A stable public IPv4 with an arbitrary
port open is the scarce part, and that is exactly what this needs.

## Option A: a free cloud VM as the front door

Put the ssh service on a machine that already has a public address. The home IP never
appears in DNS, which satisfies the constraint.

```
ssh.larstokkie.com  A -> <vm ip>       (grey cloud, DNS-only)
larstokkie.com        -> tunnel, untouched

on the VM: portfolio-ssh on :22, joined to the tailnet
           reaches the Pi's API at <tailscale-ip> over tailscale
```

**Tailscale is what makes this clean.** The Pi is already on the tailnet, so the VM
reaches the backend over `100.x` with **no inbound port on the Pi, no router change,
no DDNS, and no home IP anywhere in public DNS.**

### Oracle Cloud Always Free, and what is wrong with it

The only always-free tier with a usable public IPv4 for raw TCP.

- **Idle reclamation.** Oracle reclaims Always Free compute that sits idle, roughly
  under 20% CPU, network and memory across a week. An ssh service nobody has connected
  to yet is precisely that. The usual dodge is upgrading to Pay As You Go, which
  exempts the account from reclamation while Always Free resources stay free, but that
  puts a chargeable card on file.
- **Capacity roulette.** The good ARM Ampere instances are frequently "Out of host
  capacity" in popular regions, sometimes for weeks. The AMD micro is easy to get and
  small (1/8 OCPU, 1GB), which is still plenty for this.
- **No SLA, and account termination happens.** Free means no guarantees, and accounts
  have disappeared with little recourse.
- **Card required** at signup, and the home region is locked once chosen.
- **A second machine to maintain**, publicly reachable with port 22 open. Slightly
  ironic for a box whose job is exposing ssh.

### Why not the others

| | verdict |
|---|---|
| **Google Cloud** e2-micro | compute is always-free, but external IPv4 became billable in early 2024, about 3 USD a month. Free compute, paid address |
| **AWS / Azure** | 12-month trials, not permanent. AWS also bills public IPv4 now |
| **Fly.io** | does raw TCP and custom domains, but raw TCP needs a dedicated IPv4 at about 2 USD a month, and the old free allowance is gone for new orgs |
| **Railway / Render / Heroku** | HTTP-oriented. TCP proxying is paid and usually a random port |
| **ngrok** | free gives a random TCP port per restart. A reserved address with a custom domain is paid, and a random port defeats the pitch |
| **Serveo / localhost.run** | HTTP-focused, unreliable uptime, cannot own port 22 on a custom domain |
| **DigitalOcean / Vultr credits** | 100-200 USD for 30-60 days, then it is a paid VPS |
| **Tailscale Funnel** | HTTPS only, ports 443/8443/10000. Will not carry raw ssh |
| **Cloudflare Spectrum** | needs a dedicated IP, ssh is enterprise tier |

**These terms move constantly and this was written against a May 2026 knowledge
cutoff. Check current pricing before committing to any of them.** "Free" also always
means a card on file.

## Option B: a paid VPS, about 4 to 5 EUR a month

Identical shape to option A, on a machine with an SLA. Hetzner is the usual cheap
European pick.

The gap between free and paid here is roughly a coffee a month, and it buys: no
reclamation policy, no capacity roulette, no risk of the account evaporating. If this
endpoint goes on a CV where a recruiter might actually try it, "reliably up" is worth
more than "free".

## Option C: port forwarding

**Ruled out by the constraint above.** It would be the cheapest and simplest answer,
and it publishes the home IP, which is the one thing that is not on the table.
Recorded so nobody re-proposes it in three months.

## Bare domain versus keeping the website safe

This is the real trade, and it is not about money.

One hostname has one set of records. So if `larstokkie.com` itself points at the front
door, that machine is also serving or proxying the **website**, which puts a free VM
with no SLA in the critical path of the whole site. Oracle has a bad week and the
portfolio is down, not just the ssh demo.

| | `ssh larstokkie.com` | `ssh ssh.larstokkie.com` |
|---|---|---|
| the pitch | exactly right | one word longer |
| website | served through the VM | stays on the tunnel, untouched |
| if the VM dies | **the site goes down** | only the demo goes down |
| home IP | hidden | hidden |

The subdomain is the safer engineering answer and the weaker demo. Nothing makes both
true at once.

## Recommendation

**Option A on a subdomain**, unless the bare domain matters more than isolating the
website from a free machine. It is free, keeps the tunnel doing its job, exposes no
home IP, and its worst failure mode costs a demo rather than the site.

If the bare domain does matter, use option B rather than option A for it. Putting the
website behind a no-SLA free VM to win one word is a bad trade.

## Open questions

1. **Is there already a machine with a public IP?** A VPS for another project, a
   university box, a seedbox. Anything already paid for hosts this at zero marginal
   cost and beats every option above. Asked 2026-08-02, unanswered.
2. **Does the bare domain matter enough to put the website behind the front door?**
   This is the whole decision.
3. `larstokkie.nl` does not exist. The pitch line in `PLAN.md` now says `.com`, unless
   the `.nl` is owned and simply unpointed.

## Corrections to earlier advice in this folder

- An earlier draft framed the bare domain as costing money. That was wrong: a
  free-tier VM reaches it too. The genuine trade is the critical-path one above.
- An earlier draft recommended a grey-clouded subdomain pointing at the house as the
  free option. That violates the stated constraint and should not have been the lead
  recommendation.
- The ring's gap in the logo is at the bottom right. An earlier note said upper right.

## Not blocking

The service is done and containerised. It runs locally on 2222 today, and moving it to
any of these hosts is a compose file and a DNS record. Only step 6 of `PLAN.md`,
publishing the invitation, waits on this.

`larstokkie.com` currently serves the **pre-remake** site, last modified 2026-02-18.
The release in `active/release/` has not deployed. Whatever is decided here lands next
to a site that does not match it yet.
