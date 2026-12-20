# @rishicds/namewire-provider-spaceship

Spaceship DNS for [namewire](https://github.com/rishicds/namewire). Reads records and writes changes with
two calls at most: one `DELETE` for records going away, one `PUT` for records being added or re-timed.

## Create the key

1. Open the [Spaceship API Manager](https://www.spaceship.com/application/api-manager/) and click
   **New API key**.
2. Tick exactly these scopes: **dnsrecords:read**, **dnsrecords:write** and **domains:read**.
3. Copy the key and the secret.
4. Run `namewire login spaceship`, or set `SPACESHIP_API_KEY` and `SPACESHIP_API_SECRET`.

## Good to know

- namewire never sends `force: true`. That flag turns off Spaceship's conflict checker and can silently
  replace records; with it off, a clash comes back as a `VALIDATION` error you can read.
- TTLs must be between 60 and 3600 seconds. Values outside that range are clamped.
- Spaceship records have no IDs. Changing a record's value deletes the old one and adds the new one;
  changing only its TTL updates it in place.
- Spaceship supports `ALIAS` at the root but not a CNAME there.
- Records Spaceship adds for its own products (group `product`, `mxe`, `personalNs`) likely can't be deleted
  through the API (it only deletes "custom" records).
