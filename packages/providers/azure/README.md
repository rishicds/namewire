# @rishicds/namewire-provider-azure

Azure DNS for [namewire](https://github.com/rishicds/namewire). Finds your zone in the subscription, reads its
record sets, and changes exactly the record sets a plan names through the Azure Resource Manager REST API
(`api-version=2018-05-01`). No Azure SDK: it signs in as a service principal with the client-credentials flow.

## Set it up

You need the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli), signed in with `az login`
as someone who can create app registrations and assign roles.

1. **Create a service principal.**

   ```bash
   az ad sp create-for-rbac --name namewire
   ```

   Copy the output now; the password is shown once. `appId` is your client ID, `password` your client
   secret, `tenant` your tenant ID. This command assigns no role by default.

2. **Give it the "DNS Zone Contributor" role** on the DNS zone (narrowest), or on the zone's resource group:

   ```bash
   # One zone
   az role assignment create --assignee <appId> --role "DNS Zone Contributor" \
     --scope "/subscriptions/<subscription-id>/resourceGroups/<resource-group>/providers/Microsoft.Network/dnszones/rishipaul.com"

   # Or every zone in a resource group
   az role assignment create --assignee <appId> --role "DNS Zone Contributor" \
     --scope "/subscriptions/<subscription-id>/resourceGroups/<resource-group>"
   ```

   Role assignments can take a few minutes to apply.

3. **Find your subscription ID.**

   ```bash
   az account show --query id --output tsv
   ```

4. **Log in.** Run `namewire login azure`, or set the environment variables:

   | Variable                | Value                                              |
   | ----------------------- | -------------------------------------------------- |
   | `AZURE_TENANT_ID`       | `tenant` from step 1                               |
   | `AZURE_CLIENT_ID`       | `appId` from step 1                                |
   | `AZURE_CLIENT_SECRET`   | `password` from step 1                             |
   | `AZURE_SUBSCRIPTION_ID` | from step 3                                        |
   | `AZURE_RESOURCE_GROUP`  | optional: only if two resource groups hold zones with the same name |
   | `AZURE_ACCESS_TOKEN`    | optional: a token from `az account get-access-token --query accessToken -o tsv`, used instead of the secret |

5. **Check it.** Run `namewire doctor`. It lists the zones the service principal can see.

### Point your registrar at Azure

Records in Azure DNS only take effect once the domain's registrar uses the zone's Azure nameservers
(`ns1-0x.azure-dns.com` and friends, shown in the portal and by `namewire doctor`). Azure DNS is not a
registrar, so namewire can't change nameservers for you: set them at the company you bought the domain from.

## How writes work

- Azure groups records into **record sets** (one name + one type). For each set a plan touches, namewire reads
  it, merges the plan's changes into it, and writes the whole set back with `PUT`. Values the plan didn't name
  stay as they are. A set is removed with `DELETE` only when its last value goes.
- Every write carries the set's ETag (`If-Match`), and new sets carry `If-None-Match: *`. If someone edits the
  set in between, Azure refuses the write and namewire stops with `STALE_PLAN` instead of overwriting.
- After writing, namewire reads each set again and checks it holds exactly what was planned.
- Record sets the plan doesn't name are never read for writing or touched.

## Good to know

- **Alias record sets** (A, AAAA or CNAME sets that follow an Azure resource such as a public IP or Front Door)
  show up as `ALIAS` in plans and are never changed. A plan that would change one is refused while planning.
- **No apex CNAME.** Azure only flattens the apex for Azure resources (alias records), so connecting the bare
  domain to a platform needs A/AAAA records; point `www` with a CNAME.
- **TTL belongs to the set.** namewire sets it when it creates a set, or when the plan owns every value in it.
  It leaves the TTL alone on sets that also hold values it didn't create.
- TXT values over 255 characters are split into 255-character strings, as the REST API requires.
- Limits: 20 records per record set, 10,000 record sets per zone, TXT values up to 4,096 characters per set.
- SOA, PTR and other types namewire doesn't model are left untouched.
- Throttled requests (HTTP 429) are retried, honouring `Retry-After`.
