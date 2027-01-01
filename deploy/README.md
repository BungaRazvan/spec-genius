# Deploying to AWS

Everything runs in London (`eu-west-2`).

- **Frontend:** files in S3.
- **API:** one EC2 server running Docker: nginx (the proxy), Django, Celery and
  Redis.
- **Database:** Aurora Serverless v2 Postgres, which pauses when idle.
- **CloudFront:** HTTPS, and sends each path to S3 or to nginx.
- **CloudFormation:** `cloudformation.yml` describes all of the above, and AWS
  creates it from that file.

No Lambda: live editing needs a long-running websocket server, and file tests can
run longer than Lambda allows.

## How a deployment works

`deploy/deploy.sh` builds the images and the frontend, then tells the server to
run `server/release.sh`:

1. Read the settings and secrets.
2. Run database migrations.
3. Start the new version ("green") beside the live one ("blue").
4. When it is healthy, point nginx at it. If it never is, the old one stays live.
5. Stop the old one, keeping it for `deploy/deploy.sh --rollback`.

The next deployment goes the other way round. Open editors reconnect by
themselves when the old copy stops. The worker is replaced last, after the file
test it is running, if that takes under ten minutes.

Because both versions share the database, **a migration must not break the
version before it**: add a column in one deployment, and remove the old one in a
later deployment. Rollback does not undo migrations.

## What is billed while nobody uses it

Only the database's **compute** stops. These are billed all the time: the server,
its disk, its public IPv4 address, the database's storage and backups, and the
secret. S3, CloudFront and ECR charge for what is stored and used.

The database pauses after five minutes without a connection. The next request
then waits about 15 seconds, or 30 or more after a day asleep. An editor left open
in a browser tab keeps it awake, and the daily clean-up wakes it once.

## Try payments on your machine

Put a Stripe **test** secret key in `.env` as `STRIPE_SECRET_KEY`, then:

    venv/bin/python manage.py setup_stripe        # copy what it prints into .env
    stripe listen --forward-to localhost:7000/api/billing/webhook/

`stripe listen` (the Stripe CLI) prints a signing secret; put it in
`STRIPE_WEBHOOK_SECRET` and restart Django. Pay with card `4242 4242 4242 4242`.

## Try the images locally

    docker compose up --build      # http://localhost:8080

Confirmation emails print in `docker compose logs app`.

## Before the first deployment

1. Install and configure the AWS CLI, with `eu-west-2` as its region. Set a
   budget alert in the Billing console.
2. **Email.** Verify your domain in SES (London), ask for production access (a new account
   can only send to verified addresses), and create SMTP credentials. Without
   working email nobody can confirm an account.
3. **Stripe.** With your live secret key in `.env`, run
   `venv/bin/python manage.py setup_stripe --live` (`--personal` and `--team` set
   the monthly prices in pence). Keep the three values it prints for the stack's
   parameters, then put your test key back.
4. **Secrets.** Create the one secret that holds them all. This generates the
   random values and keeps them out of your shell history:

       umask 077
       python3 - > secret.json <<'PY'
       import json, secrets
       random = lambda: secrets.token_hex(32)
       print(json.dumps({
           "SECRET_KEY": random(),
           "FIELD_ENCRYPTION_KEY": random(),
           "DB_PASSWORD": random(),
           "ORIGIN_SECRET": random(),
           "EMAIL_HOST_USER": "",
           "EMAIL_HOST_PASSWORD": "",
           "STRIPE_SECRET_KEY": "",
           "STRIPE_WEBHOOK_SECRET": "",
       }, indent=2))
       PY
       # Fill in the email and Stripe values, then:
       aws secretsmanager create-secret --name spec-genius/prod \
         --secret-string file://secret.json
       rm secret.json

   Never change `FIELD_ENCRYPTION_KEY` afterwards: stored AI provider keys would
   become unreadable. Do not turn on automatic rotation for this secret.
5. Find the values the template asks for:

       aws ec2 describe-vpcs --filters Name=is-default,Values=true
       aws ec2 describe-subnets --filters Name=vpc-id,Values=VPC_ID
       aws ec2 describe-managed-prefix-lists --filters \
         Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing
       aws ssm get-parameter --query Parameter.Value --output text \
         --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64

## First deployment

In the CloudFormation console, in London, choose *Create stack*, upload
`deploy/cloudformation.yml`, name it `spec-genius`, fill in the parameters and
tick the IAM acknowledgement. Creating it takes a while, mostly the database and
CloudFront. Then commit your work and run:

    deploy/deploy.sh

Afterwards:

- In Stripe, add a webhook to `https://YOUR_HOST/api/billing/webhook/` for
  `checkout.session.completed`, `customer.subscription.created`,
  `customer.subscription.updated` and `customer.subscription.deleted`. Put its
  signing secret in the secret's `STRIPE_WEBHOOK_SECRET`, then deploy again.
- Create a staff account: connect with Session Manager (EC2 console, *Connect*),
  then run `cd /opt/spec-genius`, and for the live colour (`cat live`):

      sudo docker exec -it spec-genius-app-blue-1 python manage.py createsuperuser
- Check that a file over 5 MB can be tested. This proves the containers can reach
  S3 with the instance's role, and that the worker is running.

## Later deployments

Commit, then `deploy/deploy.sh`. After changing the secret or a stack parameter,
deploy again so the server reads it.

## Looking after it

- **Logs:** CloudWatch, log group `/spec-genius`, kept for 14 days.
- **Server updates:** connect and run `sudo dnf upgrade --releasever=latest`.
- **Replacing the server** (a new `ImageId`, say) causes an outage until you run
  `deploy/deploy.sh` again. Queued file tests are lost with it.
- **Memory:** `t3a.small` has 2 GB plus swap. If deployments or large file tests
  struggle, change `InstanceType` to `t3a.medium`; the server restarts.
- **One server** means the site is down if it fails.

## Notes

- Traffic from CloudFront to the server is plain HTTP over AWS's network. The
  server only accepts connections from CloudFront, with the secret header.
- nginx is the only container with a public port.
- Each deployment writes the secret's keys into `/opt/spec-genius/app.env`, which
  only root can read. Changing `DB_PASSWORD` or `ORIGIN_SECRET` needs a stack
  update too. `DB_PASSWORD` must be safe inside a URL; the command above makes one.
- The database starts empty; nothing is copied from the local SQLite file.
- Check current prices with the AWS pricing calculator.
- Stack updates do not publish anything; `deploy.sh` does. Run it after creating
  the stack, or the site has no frontend.
- The stack's `SentryDsn` is used by both backend and frontend. `POSTHOG_KEY` in
  your shell is built into the frontend by `deploy.sh`.
