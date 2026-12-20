# @rishicds/namewire-provider-aws

AWS Route 53 DNS for [namewire](https://github.com/rishicds/namewire). Finds your public hosted zone, reads its
record sets and writes every change in a plan as one `ChangeResourceRecordSets` batch, which Route 53 applies
all-or-nothing. After writing, namewire waits until Route 53 reports the change `INSYNC` on all its
nameservers (up to two minutes), then reads the zone back and checks that it matches what was written.

Requests are signed with AWS Signature Version 4 (region `us-east-1`, service `route53`) using Web Crypto.
The AWS SDK isn't needed.

## Set it up

1. **Get credentials.** In the [IAM console](https://console.aws.amazon.com/iam/home#/users), create a user
   for namewire (for example `namewire-dns`) with no console access. If you use IAM Identity Center (SSO) or
   assume a role, you can use those temporary credentials instead; see step 4.
2. **Attach a least-privilege inline policy.** On the user, choose **Add permissions → Create inline policy →
   JSON** and paste the policy below. Replace `Z0123456789EXAMPLE` with your hosted zone ID, which is shown in
   [Route 53 → Hosted zones](https://console.aws.amazon.com/route53/v2/hostedzones). Add one ARN per zone if
   namewire should manage several.

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "FindHostedZones",
         "Effect": "Allow",
         "Action": ["route53:ListHostedZones", "route53:ListHostedZonesByName"],
         "Resource": "*"
       },
       {
         "Sid": "ReadAndEditThisZone",
         "Effect": "Allow",
         "Action": [
           "route53:GetHostedZone",
           "route53:ListResourceRecordSets",
           "route53:ChangeResourceRecordSets"
         ],
         "Resource": "arn:aws:route53:::hostedzone/Z0123456789EXAMPLE"
       },
       {
         "Sid": "WaitForChanges",
         "Effect": "Allow",
         "Action": "route53:GetChange",
         "Resource": "arn:aws:route53:::change/*"
       }
     ]
   }
   ```

   AWS doesn't support resource-level permissions for the two list actions, so they need `"Resource": "*"`.
   They only show zone names and IDs, not records. `GetHostedZone` reads the zone's nameservers.
3. **Create an access key.** On the user, open **Security credentials → Create access key → Application
   running outside AWS**. Copy the **access key ID** and the **secret access key**. AWS shows the secret only
   once.
4. **Give the key to namewire.** Run `namewire login aws` and paste both values, or set the standard AWS
   variables:

   ```bash
   export AWS_ACCESS_KEY_ID=AKIA...
   export AWS_SECRET_ACCESS_KEY=...
   export AWS_SESSION_TOKEN=...   # only for temporary SSO or role credentials
   ```

   With SSO, `aws sso login` followed by `eval "$(aws configure export-credentials --format env)"` sets all
   three. Temporary credentials expire, so set them again when namewire reports that they have expired.
5. **Check it.** Run `namewire doctor`. AWS Route 53 should be listed as OK with your hosted zones counted.

## Nameservers: records only work if the registrar points at Route 53

A hosted zone answers DNS queries only after your domain's registrar delegates to it. In
[Route 53 → Hosted zones](https://console.aws.amazon.com/route53/v2/hostedzones), open the zone and copy the
four names from its **NS** record (for example `ns-2048.awsdns-64.com`). At your registrar, set the domain's
nameservers to exactly those four. Until then, namewire writes the records, but visitors don't see them and
`namewire status` can't confirm that the site is live. If you registered the domain with Route 53, AWS
usually does this when it creates the zone. Check **Registered domains → your domain → Name servers** to make
sure.

If the account has two public hosted zones with the same name (common after deleting and re-creating one),
namewire stops and lists both IDs. Keep the zone whose NS set matches the registrar's, and delete the other.

## Good to know

- **Record sets, not records.** Route 53 groups all values that share a name and type (for example two `A`
  addresses for `app.rishipaul.com`). To change one value, namewire deletes that exact set and recreates it in
  the same atomic batch with the other values unchanged. Sets the plan doesn't name are never in the batch.
  The whole set has one TTL, so adding a value with a new TTL changes it for the existing values too.
- **Alias records are read-only.** Route 53 alias records (to CloudFront, S3, load balancers) and records with
  a routing policy (weighted, latency, failover, geolocation, health-checked) appear in plans so namewire
  knows the name is in use. namewire never changes them. If a plan would need to replace one, it stops
  before anything is written and asks you to change that record in the Route 53 console.
- **The root of the domain.** Route 53 can't put a CNAME at the root, and its alias records only point at AWS
  resources. To connect the root to Vercel, Netlify or similar, use the A record the platform gives you, or
  connect `www` and redirect the root to it.
- **No validate-only API.** Route 53 can't rehearse a write. While planning, namewire reads the zone and
  builds the exact batch it would send, so an alias conflict or a changed zone is reported before you
  approve. Route 53 itself only checks the batch when it's applied.
- **Credentials from the environment.** If your shell already has `AWS_ACCESS_KEY_ID` set for other AWS work,
  namewire uses that key instead of the one saved by `namewire login aws`. `~/.aws/credentials` profiles
  aren't read. To use a profile, export it with `aws configure export-credentials --profile <name> --format env`.
- **Limits.** Route 53 allows about five API requests per second per account. namewire retries throttled
  requests with backoff. TTLs can be as low as 0 seconds; namewire uses 300 when a plan doesn't set one.
- Record types namewire doesn't model (SOA, PTR, NAPTR, HTTPS, SVCB, TLSA…) are left untouched.

## Tests

`npx vitest run packages/providers/aws` runs the unit tests (including official SigV4 test vectors) with a
fake `fetch`. To run the live contract against a throwaway hosted zone, set `NAMEWIRE_LIVE_AWS_ACCESS_KEY_ID`,
`NAMEWIRE_LIVE_AWS_SECRET_ACCESS_KEY`, `NAMEWIRE_LIVE_AWS_ZONE` and, for temporary credentials,
`NAMEWIRE_LIVE_AWS_SESSION_TOKEN`.
