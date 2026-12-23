export const SNIPPETS = [
  ['JavaScript', 'javascript', (s: string) => `Math.floor(Date.now() / 1000)          // now\nnew Date(${s} * 1000).toISOString()   // to a date\nDate.parse('2026-01-31T12:00:00Z') / 1000   // to a timestamp`],
  ['Python', 'python', (s: string) => `import time\nfrom datetime import datetime, timezone\n\nint(time.time())                                  # now\ndatetime.fromtimestamp(${s}, tz=timezone.utc)   # to a date\nint(datetime(2026, 1, 31, 12, tzinfo=timezone.utc).timestamp())   # to a timestamp`],
  ['PHP', 'php', (s: string) => `time();                              // now\ngmdate('Y-m-d H:i:s', ${s});   // to a date\nstrtotime('2026-01-31 12:00:00 UTC'); // to a timestamp`],
  ['Bash', 'bash', (s: string) => `date +%s                       # now\ndate -u -d @${s}         # to a date (on a Mac: date -u -r ${s})\ndate -d '2026-01-31 12:00 UTC' +%s   # to a timestamp`],
  ['PostgreSQL', 'sql', (s: string) => `SELECT extract(epoch FROM now())::bigint;   -- now\nSELECT to_timestamp(${s});            -- to a date\nSELECT extract(epoch FROM timestamptz '2026-01-31 12:00Z')::bigint;`],
  ['MySQL', 'sql', (s: string) => `SELECT UNIX_TIMESTAMP();             -- now\nSELECT FROM_UNIXTIME(${s});    -- to a date\nSELECT UNIX_TIMESTAMP('2026-01-31 12:00:00');`],
  ['Java', 'java', (s: string) => `Instant.now().getEpochSecond();            // now\nInstant.ofEpochSecond(${s}L);       // to a date\nInstant.parse("2026-01-31T12:00:00Z").getEpochSecond();`],
  ['C#', 'csharp', (s: string) => `DateTimeOffset.UtcNow.ToUnixTimeSeconds();          // now\nDateTimeOffset.FromUnixTimeSeconds(${s});     // to a date\nDateTimeOffset.Parse("2026-01-31T12:00:00Z").ToUnixTimeSeconds();`],
  ['Go', 'go', (s: string) => `time.Now().Unix()                 // now\ntime.Unix(${s}, 0).UTC()   // to a date\ntime.Date(2026, 1, 31, 12, 0, 0, 0, time.UTC).Unix()`],
  ['Ruby', 'ruby', (s: string) => `Time.now.to_i          # now\nTime.at(${s}).utc   # to a date\nTime.utc(2026, 1, 31, 12).to_i`],
  ['Google Sheets', 'plaintext', () => `=A1/86400+DATE(1970,1,1)      (to a date)\n=(A1-DATE(1970,1,1))*86400    (to a timestamp)`],
] as const;
