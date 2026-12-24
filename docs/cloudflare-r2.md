# F12 · Private Cloudflare R2 setup

Use only synthetic images in the development bucket. Keep the bucket separate from any future live environment. The F07 pre-live-data gate still applies.

## 1. Create storage

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), select the clinic account and open R2 Object Storage. If required, [activate R2](https://developers.cloudflare.com/r2/get-started/) and review [usage charges](https://developers.cloudflare.com/r2/pricing/) before checkout.
2. Choose **Create bucket**. Use a development name such as `sv-dentals-prescriptions-dev`, Standard storage and automatic location. This integration uses the standard account endpoint. Jurisdiction-specific endpoints are not configured.
3. Keep public access disabled. Leave the public development URL and custom domains disconnected. No automatic deletion rules are required. See [Create buckets](https://developers.cloudflare.com/r2/buckets/create-buckets/).

## 2. Issue credentials

In R2 Overview, open **Manage API tokens**. Create an account token, choose **Object Read & Write**, and restrict it to the single development bucket. Copy the Account ID from the account overview and save the S3 Access Key ID and Secret Access Key when issued. See [R2 credentials](https://developers.cloudflare.com/r2/api/tokens/).

Add the four R2 variables in [.env.example](../.env.example) to the existing local `.env.local`. Fill in their values privately. Use the bare account ID and bucket name. Keep these settings server-only. Do not paste keys into a chat, code review, screenshot, shell command or Git. Keep the existing staff and MongoDB settings.

## 3. Allow browser uploads

In the bucket's **Settings → CORS Policy**, add the following policy for local development. Use the exact scheme, host and port configured in `STAFF_ORIGIN`, without a trailing slash. Localhost and 127.0.0.1 are different origins. For a hosted environment use its exact HTTPS origin and separate credentials.

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type", "If-None-Match"]
  }
]
```

CORS allows the browser request. The server grants write access with a three-minute [presigned URL](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) for a single opaque key, byte length, image type and write-once condition. Never share signed URLs. The app reads back the original on the server for validation. Browser GET access and public hosting are unnecessary. See [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) and [conditional operations](https://developers.cloudflare.com/r2/api/s3/api/).

## 4. Check the connection

Restart `npm run dev`. Sign in with a test account that can upload. Open [Capture prescription](http://localhost:3000/staff/uploads/new) and select [the synthetic test image](../scripts/fixtures/vision-synthetic-card.png). Confirm one page, submit, then check the reference appears exactly once in [Uploads](http://localhost:3000/staff/uploads). Confirm that the development bucket remains private. The test creates a retained synthetic original and database record. It does not invoke Vision.

If storage is unconfigured, check all four environment values and restart the server. For interrupted uploads, check CORS, the exact origin, bucket scope, access keys and network. Retry within the same tab. Do not resend a completed prescription. For phone tests use HTTPS and allow that exact origin. Browser and operating system camera support varies.

## Operational boundaries

- Direct uploads avoid routing a 10 MB image through the [Vercel function request body limit](https://vercel.com/docs/functions/limitations/). Cloudflare operations and storage can incur charges.
- An upload becomes visible only after all pages validate. An interrupted or rejected submission can leave private objects and transfer metadata. Keep these for reconciliation pending a reviewed retention policy. Do not configure a blanket delete rule.
- Write-once requests prevent application overwrites. Administrators with storage credentials still have bucket permissions. Rotate compromised credentials and keep access restricted.
- No offline persistence or cross-device recovery. Keep the tab open until confirmation. Closing the workspace can discard unsent files. Processing, matching, verification and original viewing belong to later features.
