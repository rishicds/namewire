# @domainkit/target-server

Points a domain at a raw server, such as a VPS, an EC2 instance or a Droplet. The project is the server's public IP
address. An IPv4 address gets an A record and an IPv6 address gets an AAAA record. No account or token is needed.

```sh
domainkit connect app.shop.com --target server --ip 203.0.113.10
```

## Detection

A `Dockerfile` with no Vercel, Netlify or Fly config gives confidence 0.3. The CLI then asks for the IP.

## Validation

Private and reserved addresses are rejected with a fix: `10/8`, `172.16/12`, `192.168/16`, `127/8`, `169.254/16`,
`100.64/10`, IPv6 loopback, link-local and unique-local. Nobody on the internet can reach those addresses.

## warnIfNotStatic

domainkit **cannot reliably tell whether an IP is static**. Many cloud servers get a new public IP when they stop
and start, and then the domain points at nothing. Use a reserved IP (an Elastic IP on AWS, a Reserved IP on
DigitalOcean) before you connect. The CLI shows this warning every time.

## HTTPS

The certificate lives on the server, so domainkit can't issue it. `httpsSnippet(domain)` returns two copy-paste options:

- **Caddy:** a 3-line Caddyfile that gets HTTPS automatically.
- **certbot:** `sudo certbot --nginx -d <domain>`.
