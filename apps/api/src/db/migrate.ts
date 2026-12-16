import { migrationDbConfig } from "@/config/env";

const action = process.argv[2] || "up";
const cfg = migrationDbConfig;

const getDsn = (): string => {
  const raw = process.env.DATABASE_URL || process.env.MIGRATION_DATABASE_URL || process.env.GOOSE_DBSTRING;
  const tlsParam = cfg.isSslRequired
    ? (process.env.DB_SSL_REJECT_UNAUTHORIZED === "false" || process.env.DB_SSL_REJECT_UNAUTHORIZED === "0"
      ? "&tls=skip-verify"
      : "&tls=true")
    : "";
  if (raw) {
    if (!raw.startsWith("mysql://")) return raw;
    const u = new URL(raw);
    const hasSsl = u.searchParams.has("sslmode") || u.searchParams.has("ssl-mode") || u.searchParams.has("tls");
    const extraTls = !hasSsl ? tlsParam : (u.searchParams.get("sslmode") === "disable" ? "" : "&tls=true");
    return `${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}@tcp(${u.hostname}:${u.port || 3306})${u.pathname}?parseTime=true${extraTls}`;
  }
  return `${cfg.user}:${cfg.password}@tcp(${cfg.host}:${cfg.port})/${cfg.database}?parseTime=true${tlsParam}`;
};

const res = Bun.spawnSync(
  ["goose", "-dir", "migrations", action, ...process.argv.slice(3)],
  {
    stdio: ["inherit", "inherit", "inherit"],
    env: { ...process.env, GOOSE_DRIVER: "mysql", GOOSE_DBSTRING: getDsn() },
  }
);

process.exit(res.exitCode);
