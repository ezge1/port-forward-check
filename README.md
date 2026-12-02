# port-forward-check

TCP reachability probe for local forwards. It connects to `host:port`, waits for the TCP handshake, and reports round-trip time; `--csv` emits a single record for spreadsheets.

```sh
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2
```

Sample output: `ok localhost:5432 rtt=0.42ms`
