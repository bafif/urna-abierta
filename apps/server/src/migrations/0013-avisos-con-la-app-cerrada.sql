-- Which devices asked to be woken by an urgent alert while the app is closed: the address their browser gave, at the
-- service of its maker. It goes with the device, and with the party turning this off.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  device_id uuid PRIMARY KEY REFERENCES devices (id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
