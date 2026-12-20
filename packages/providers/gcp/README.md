# @rishicds/namewire-provider-gcp

Google Cloud DNS for [namewire](https://github.com/rishicds/namewire). Finds your public managed zone,
reads its record sets, and writes every change in a plan as one atomic Cloud DNS change
(`POST …/managedZones/{zone}/changes`). After writing, it waits for the change to finish and reads it back to
check. It uses no Google SDK. A service-account key is signed into an access token with Web Crypto.

## Set it up

1. **Turn on the Cloud DNS API** in the project that holds your zone. Open
   [console.cloud.google.com/apis/library/dns.googleapis.com](https://console.cloud.google.com/apis/library/dns.googleapis.com)
   and click **Enable**, or run:

   ```bash
   gcloud services enable dns.googleapis.com --project YOUR_PROJECT
   ```

2. **Create a service account.** Go to
   [IAM & Admin → Service accounts](https://console.cloud.google.com/iam-admin/serviceaccounts) and choose
   **Create service account**. Name it something like `namewire`.

3. **Give it DNS Editor** (`roles/dns.editor`) on the project. This is the narrowest built-in role that can
   edit records. DNS Administrator (`roles/dns.admin`) also works, but it adds IAM-policy rights namewire
   doesn't need. To limit access further, create a custom role with these permissions:
   - `dns.managedZones.list`
   - `dns.resourceRecordSets.list`
   - `dns.resourceRecordSets.create`
   - `dns.resourceRecordSets.update`
   - `dns.resourceRecordSets.delete`
   - `dns.changes.create`
   - `dns.changes.get`

   ```bash
   gcloud projects add-iam-policy-binding YOUR_PROJECT \
     --member serviceAccount:namewire@YOUR_PROJECT.iam.gserviceaccount.com --role roles/dns.editor
   ```

4. **Create a JSON key.** Open the service account, go to **Keys**, then choose **Add key → Create new key →
   JSON**. Keep the downloaded file somewhere safe.

5. **Connect it.** Run `namewire login gcp` and enter the key file's path, or set
   `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json`. The project ID is taken from the key. To use a
   different project, set `GOOGLE_CLOUD_PROJECT`.

6. **Check it.** Run `namewire doctor`. Google Cloud DNS should be listed with your zones.

**Your registrar must point at Cloud DNS.** Records in a Cloud DNS zone only take effect while the domain's
registrar lists that zone's nameservers (`ns-cloud-…googledomains.com`). If the registrar still uses its own
nameservers, namewire's changes are saved but the internet never sees them.

## Credentials

| Field         | Env var                          | Notes                                                                                   |
| ------------- | -------------------------------- | --------------------------------------------------------------------------------------- |
| `key`         | `GOOGLE_APPLICATION_CREDENTIALS` | Path to the JSON key file, or the JSON itself. Recommended.                             |
| `project`     | `GOOGLE_CLOUD_PROJECT`           | Optional. Defaults to `project_id` in the key.                                          |
| `accessToken` | `GOOGLE_OAUTH_ACCESS_TOKEN`      | Optional. Used only when no key is given, for example from `gcloud auth print-access-token`. Expires after an hour. |

When you log in with a path, namewire stores the path, not the key. If you move the file, log in again.

## Good to know

- **Record sets.** Cloud DNS groups values by name and type, and each group has one TTL. When namewire adds
  or removes one value, it rewrites that group and writes the other values back unchanged. If other values
  stay in the group, the group keeps its TTL. Groups the plan doesn't name are never sent.
- **Exact deletes.** Each delete must match the live group exactly. namewire reads the live group just before
  it writes. If someone changes the group in the meantime, the change is refused (`STALE_PLAN`) and nothing
  is written.
- **No CNAME at the apex.** Cloud DNS has an ALIAS type, but it is in Preview, works only in public zones,
  and doesn't work with DNSSEC. namewire doesn't use it. To use the apex, point it with A/AAAA records.
- **Routing policies** (geo, weighted, failover) are listed so plans can see them, but namewire never edits
  them. If a plan needs to change one, it fails and asks you to change it in the console.
- **Public zones only.** Private zones can't be seen from the internet, so they are skipped. If a project has
  two public zones for the same domain, namewire stops and asks you to remove one.
- **Writes are sent once.** namewire doesn't retry a write, because a retried change could be applied
  twice. Reads are retried with backoff.
- **TXT values** are quoted and split into 255-character strings.
- **Turn on the API.** If the Cloud DNS API is off for the project, the error (`API_ACCESS_DISABLED`) includes
  the link that turns it on.
